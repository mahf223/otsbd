import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { openDatabase } from './server/db.ts';
import { AppError } from './server/errors.ts';
import { createPhase2Router } from './server/phase2-routes.ts';
import { createPhase3Router } from './server/phase3-routes.ts';
import { createPhase4Router } from './server/phase4-routes.ts';
import { runOverdueAutoBackup } from './server/phase5-backup.ts';
import { createPhase5Router } from './server/phase5-routes.ts';
import { createAuthorizationMiddleware } from './server/phase6-middleware.ts';
import { createPhase6Router } from './server/phase6-routes.ts';
import {
  APP_RELEASE,
  getDesktopDiagnostics,
  verifyUpdateManifest,
} from './server/phase7-release.ts';
import {
  buildDesktopZipBuffer,
  buildServerPosixSh,
  buildServerWindowsBat,
  buildServerWindowsCmdSetup,
  resolveSafeRequestOrigin,
} from './server/desktop-downloads.ts';
import { z } from 'zod';
import {
  completeSetupWizard,
  createLocalBackup,
  getAuditLogs,
  getBusinessProfile,
  getDashboardSummary,
  getDocumentSequences,
  listBackups,
  runIntegrityCheck,
  updateBusinessProfile,
  updateDocumentSequence,
} from './server/services.ts';
import {
  createBackupSchema,
  quickPreferenceSchema,
  safeFileNameSchema,
  setupWizardSchema,
  updateBusinessProfileSchema,
  updateSequenceSchema,
} from './server/validation.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function bootstrap() {
  const ctx = openDatabase();
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '4mb' }));

  // Local security & offline headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (isProduction) {
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'"
      );
    }
    next();
  });

  // Centralized Phase 6 backend authentication & RBAC enforcement
  app.use('/api', createAuthorizationMiddleware(ctx));

  // Health & offline status
  app.get('/api/system/health', (_req, res) => {
    res.json({
      ok: true,
      data: {
        app: APP_RELEASE.app,
        edition: APP_RELEASE.edition,
        version: APP_RELEASE.version,
        phase: APP_RELEASE.phase,
        schema_version: APP_RELEASE.schema_version,
        offline_mode: true,
        database: 'SQLite',
        timestamp: new Date().toISOString(),
      },
    });
  });

  // Public non-sensitive release metadata
  app.get('/api/system/version', (_req, res) => {
    res.json({ ok: true, data: APP_RELEASE });
  });

  // Public desktop app launcher downloads (no sensitive business data exposed)
  app.get('/api/download/launcher.bat', (req, res) => {
    const origin = resolveSafeRequestOrigin(req);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment; filename="OTS-Business-Desk-Desktop.bat"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(buildServerWindowsBat(origin));
  });

  app.get('/api/download/launcher.cmd', (req, res) => {
    const origin = resolveSafeRequestOrigin(req);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment; filename="OTS-Business-Desk-Desktop-Setup.cmd"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(buildServerWindowsCmdSetup(origin));
  });

  app.get('/api/download/launcher.sh', (req, res) => {
    const origin = resolveSafeRequestOrigin(req);
    res.setHeader('Content-Type', 'text/x-shellscript; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="OTS-Business-Desk-Desktop.sh"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(buildServerPosixSh(origin));
  });

  app.get('/api/download/desktop-app', (req, res) => {
    const origin = resolveSafeRequestOrigin(req);
    const zipBuffer = buildDesktopZipBuffer(origin);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="OTS-Business-Desk-Desktop-Pack.zip"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(zipBuffer);
  });

  // Protected local diagnostics (no secrets/credentials/PII)
  app.get('/api/system/diagnostics', (_req, res) => {
    res.json({ ok: true, data: getDesktopDiagnostics(ctx) });
  });

  // Protected offline update manifest & checksum verifier
  const verifyUpdateSchema = z.object({
    app_identifier: z.string().min(1).max(160),
    version: z.string().min(1).max(40),
    min_schema_version: z.number().int().min(1).optional(),
    target_schema_version: z.number().int().min(1),
    sha256: z.string().min(1).max(128),
    expected_sha256: z.string().max(128).optional(),
    release_date: z.string().max(40).optional(),
    notes: z.string().max(1000).optional(),
  });

  app.post('/api/system/verify-update', (req, res, next) => {
    try {
      const parsed = verifyUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError({
          code: 'VALIDATION_ERROR',
          statusCode: 400,
          message_bn: 'আপডেট ম্যানিফেস্ট তথ্য সঠিক নয়।',
          message_en: 'Invalid update manifest payload.',
          details: parsed.error.flatten().fieldErrors,
        });
      }
      const schemaRow = ctx.db
        .prepare('SELECT COALESCE(MAX(version), 0) AS v FROM schema_migrations')
        .get() as { v: number };
      const result = verifyUpdateManifest(
        parsed.data,
        APP_RELEASE.version,
        Number(schemaRow.v || APP_RELEASE.schema_version)
      );
      res.json({ ok: true, data: result });
    } catch (err) {
      next(err);
    }
  });

  // Bootstrap state (profile + dashboard summary)
  app.get('/api/bootstrap', (_req, res) => {
    const summary = getDashboardSummary(ctx);
    res.json({ ok: true, data: summary });
  });

  // Business Profile
  app.get('/api/profile', (_req, res) => {
    res.json({ ok: true, data: getBusinessProfile(ctx.db) });
  });

  app.post('/api/setup/complete', (req, res, next) => {
    try {
      const parsed = setupWizardSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError({
          code: 'VALIDATION_ERROR',
          statusCode: 400,
          message_bn: 'প্রদত্ত তথ্য সঠিক নয়। অনুগ্রহ করে লাল চিহ্নিত ঘরগুলো পরীক্ষা করুন।',
          message_en: 'Invalid setup details. Please check the highlighted fields.',
          details: parsed.error.flatten().fieldErrors,
        });
      }
      const profile = completeSetupWizard(ctx.db, parsed.data);
      res.status(200).json({ ok: true, data: profile });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/profile', (req, res, next) => {
    try {
      const parsed = updateBusinessProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError({
          code: 'VALIDATION_ERROR',
          statusCode: 400,
          message_bn: 'হালনাগাদ তথ্য সঠিক নয়।',
          message_en: 'Invalid profile update payload.',
          details: parsed.error.flatten().fieldErrors,
        });
      }
      const profile = updateBusinessProfile(ctx.db, parsed.data, true);
      res.json({ ok: true, data: profile });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/preferences', (req, res, next) => {
    try {
      const parsed = quickPreferenceSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError({
          code: 'VALIDATION_ERROR',
          statusCode: 400,
          message_bn: 'পছন্দসমূহ সংরক্ষণ করা যায়নি।',
          message_en: 'Invalid preference values.',
          details: parsed.error.flatten().fieldErrors,
        });
      }
      const profile = updateBusinessProfile(ctx.db, parsed.data, false);
      res.json({ ok: true, data: profile });
    } catch (err) {
      next(err);
    }
  });

  // Document Sequences
  app.get('/api/sequences', (_req, res) => {
    res.json({ ok: true, data: getDocumentSequences(ctx.db) });
  });

  app.put('/api/sequences', (req, res, next) => {
    try {
      const parsed = updateSequenceSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError({
          code: 'VALIDATION_ERROR',
          statusCode: 400,
          message_bn: 'নম্বর সিরিজের ফরম্যাট সঠিক নয়।',
          message_en: 'Invalid document sequence format.',
          details: parsed.error.flatten().fieldErrors,
        });
      }
      const updated = updateDocumentSequence(ctx.db, parsed.data);
      res.json({ ok: true, data: updated });
    } catch (err) {
      next(err);
    }
  });

  // Database Integrity & Diagnostics
  app.get('/api/system/integrity', (_req, res) => {
    res.json({ ok: true, data: runIntegrityCheck(ctx) });
  });

  // Audit Logs
  app.get('/api/audit-logs', (req, res) => {
    const limitParam = typeof req.query.limit === 'string' ? Number.parseInt(req.query.limit, 10) : 50;
    const limit = Number.isFinite(limitParam) ? limitParam : 50;
    res.json({ ok: true, data: getAuditLogs(ctx.db, limit) });
  });

  // Local Backups
  app.get('/api/backups', (_req, res) => {
    res.json({ ok: true, data: listBackups(ctx) });
  });

  app.post('/api/backups', async (req, res, next) => {
    try {
      const parsed = createBackupSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        throw new AppError({
          code: 'VALIDATION_ERROR',
          statusCode: 400,
          message_bn: 'ব্যাকআপের বিবরণ সঠিক নয়।',
          message_en: 'Invalid backup note.',
        });
      }
      const record = await createLocalBackup(ctx, parsed.data.note);
      res.status(201).json({ ok: true, data: record });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/backups/:fileName/download', (req, res, next) => {
    try {
      const parsed = safeFileNameSchema.safeParse(req.params.fileName);
      if (!parsed.success) {
        throw new AppError({
          code: 'INVALID_FILENAME',
          statusCode: 400,
          message_bn: 'অবৈধ ফাইল নাম।',
          message_en: 'Invalid backup file name.',
        });
      }
      const resolved = path.resolve(ctx.backupsDir, parsed.data);
      if (!resolved.startsWith(ctx.backupsDir + path.sep) || !fs.existsSync(resolved)) {
        throw new AppError({
          code: 'BACKUP_NOT_FOUND',
          statusCode: 404,
          message_bn: 'ব্যাকআপ ফাইলটি ডিস্কে পাওয়া যায়নি।',
          message_en: 'Backup file not found on disk.',
        });
      }
      res.download(resolved, parsed.data);
    } catch (err) {
      next(err);
    }
  });

  // Phase 2: Products, Variants, Categories, Units, Customers, Suppliers & CSV
  app.use('/api', createPhase2Router(ctx));

  // Phase 3: Sales, POS, Billing Settings, Payments & Invoices
  app.use('/api', createPhase3Router(ctx));

  // Phase 4: Inventory, Stock Ledger, Adjustments, Purchases, Returns, Exchanges, Cash Book & Profit
  app.use('/api', createPhase4Router(ctx));

  // Phase 5: Reports Center, Analytics, XLSX/CSV Export & Versioned Backup/Restore
  app.use('/api', createPhase5Router(ctx));

  // Phase 6: Local Auth, RBAC, User Management, Audit Logs & System Settings
  app.use('/api', createPhase6Router(ctx));

  // API 404 handler
  app.use('/api', (_req, res) => {
    res.status(404).json({
      ok: false,
      error: {
        code: 'NOT_FOUND',
        message_bn: 'অনুরোধকৃত ঠিকানাটি পাওয়া যায়নি।',
        message_en: 'API endpoint not found.',
      },
    });
  });

  // Structured Error Handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json(err.toJSON());
      return;
    }
    const message = err instanceof Error ? err.message : 'Internal error';
    console.error('[OTS Server Error]', message);
    res.status(500).json({
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message_bn: 'অভ্যন্তরীণ সমস্যা হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।',
        message_en: 'An internal server error occurred.',
      },
    });
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`OTS Business Desk v${APP_RELEASE.version} local server running on http://localhost:${PORT}`);
    console.log(`SQLite database ready at ${ctx.dbPath}`);
    runOverdueAutoBackup(ctx)
      .then((res) => {
        if (res.triggered && res.file_name) {
          console.log(`[OTS Auto Backup] Created overdue backup: ${res.file_name}`);
        } else if (res.triggered && res.error) {
          console.error(`[OTS Auto Backup] Failed: ${res.error}`);
        }
      })
      .catch(() => {});
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[OTS Server] Received ${signal}, shutting down cleanly...`);
    server.close(() => {
      try {
        ctx.db.close();
      } catch {
        // Ignore if already closed
      }
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('Failed to start OTS Business Desk:', err);
  process.exit(1);
});
