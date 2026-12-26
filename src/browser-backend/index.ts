import './shims/buffer-global';
import { z } from 'zod';
import { hydrateVirtualFs, getVirtualFileBytes } from './shims/fs';
import { initSqlEngine, flushAllBrowserDatabases } from './shims/sqlite';
import { Router } from './shims/express';
import { openDatabase } from '../../server/db.ts';
import { AppError } from '../../server/errors.ts';
import { createPhase2Router } from '../../server/phase2-routes.ts';
import { createPhase3Router } from '../../server/phase3-routes.ts';
import { createPhase4Router } from '../../server/phase4-routes.ts';
import { createPhase5Router } from '../../server/phase5-routes.ts';
import { createAuthorizationMiddleware } from '../../server/phase6-middleware.ts';
import { createPhase6Router } from '../../server/phase6-routes.ts';
import {
  APP_RELEASE,
  getDesktopDiagnostics,
  verifyUpdateManifest,
} from '../../server/phase7-release.ts';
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
} from '../../server/services.ts';
import {
  createBackupSchema,
  quickPreferenceSchema,
  safeFileNameSchema,
  setupWizardSchema,
  updateBusinessProfileSchema,
  updateSequenceSchema,
} from '../../server/validation.ts';

// Bundle SQL migrations into the browser build via Vite raw imports
import mig001 from '../../migrations/001_initial_foundation.sql?raw';
import mig002 from '../../migrations/002_phase2_catalog_parties.sql?raw';
import mig003 from '../../migrations/003_phase3_sales_pos_billing.sql?raw';
import mig004 from '../../migrations/004_phase4_inventory_accounts_returns.sql?raw';
import mig005 from '../../migrations/005_phase5_reports_backup.sql?raw';
import mig006 from '../../migrations/006_phase6_auth_rbac_settings.sql?raw';
import path from './shims/path';

const MIGRATIONS_MAP: Record<string, string> = {
  '001_initial_foundation.sql': mig001,
  '002_phase2_catalog_parties.sql': mig002,
  '003_phase3_sales_pos_billing.sql': mig003,
  '004_phase4_inventory_accounts_returns.sql': mig004,
  '005_phase5_reports_backup.sql': mig005,
  '006_phase6_auth_rbac_settings.sql': mig006,
};

let appRouterPromise: Promise<ReturnType<typeof Router>> | null = null;

async function bootBrowserBackend(): Promise<ReturnType<typeof Router>> {
  await hydrateVirtualFs(MIGRATIONS_MAP);
  await initSqlEngine();

  const ctx = openDatabase({
    dbPath: '/data/ots_business_desk.sqlite',
    backupsDir: '/data/backups',
    imagesDir: '/data/product_images',
    migrationsDir: '/migrations',
  });

  const app = Router();

  // Centralized Phase 6 backend authentication & RBAC enforcement
  app.use('/api', createAuthorizationMiddleware(ctx) as unknown);

  // Health & version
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
        runtime: 'browser-sqlite-wasm',
        database: 'SQLite (IndexedDB)',
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.get('/api/system/version', (_req, res) => {
    res.json({ ok: true, data: APP_RELEASE });
  });

  app.get('/api/system/diagnostics', (_req, res) => {
    res.json({ ok: true, data: getDesktopDiagnostics(ctx) });
  });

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
      res.json({
        ok: true,
        data: verifyUpdateManifest(
          parsed.data,
          APP_RELEASE.version,
          Number(schemaRow.v || APP_RELEASE.schema_version)
        ),
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/bootstrap', (_req, res) => {
    res.json({ ok: true, data: getDashboardSummary(ctx) });
  });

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
      res.status(200).json({ ok: true, data: completeSetupWizard(ctx.db, parsed.data) });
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
      res.json({ ok: true, data: updateBusinessProfile(ctx.db, parsed.data, true) });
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
      res.json({ ok: true, data: updateBusinessProfile(ctx.db, parsed.data, false) });
    } catch (err) {
      next(err);
    }
  });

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
      res.json({ ok: true, data: updateDocumentSequence(ctx.db, parsed.data) });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/system/integrity', (_req, res) => {
    res.json({ ok: true, data: runIntegrityCheck(ctx) });
  });

  app.get('/api/audit-logs', (req, res) => {
    const limitParam = typeof req.query.limit === 'string' ? Number.parseInt(req.query.limit, 10) : 50;
    const limit = Number.isFinite(limitParam) ? limitParam : 50;
    res.json({ ok: true, data: getAuditLogs(ctx.db, limit) });
  });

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
      if (!resolved.startsWith(ctx.backupsDir + path.sep) || !getVirtualFileBytes(resolved)) {
        throw new AppError({
          code: 'BACKUP_NOT_FOUND',
          statusCode: 404,
          message_bn: 'ব্যাকআপ ফাইলটি পাওয়া যায়নি।',
          message_en: 'Backup file not found.',
        });
      }
      res.download(resolved, parsed.data);
    } catch (err) {
      next(err);
    }
  });

  app.use('/api', createPhase2Router(ctx) as unknown);
  app.use('/api', createPhase3Router(ctx) as unknown);
  app.use('/api', createPhase4Router(ctx) as unknown);
  app.use('/api', createPhase5Router(ctx) as unknown);
  app.use('/api', createPhase6Router(ctx) as unknown);

  // Structured Error Handler
  app.use((err: unknown, _req: unknown, res: { status: (c: number) => { json: (p: unknown) => void } }, _next: unknown) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json(err.toJSON());
      return;
    }
    const message = err instanceof Error ? err.message : 'Internal error';
    res.status(500).json({
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message_bn: 'অভ্যন্তরীণ সমস্যা হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।',
        message_en: message,
      },
    });
  });

  // Flush pending IndexedDB writes before tab close
  if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', () => {
      flushAllBrowserDatabases();
    });
    window.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flushAllBrowserDatabases();
      }
    });
  }

  return app;
}

export function ensureBrowserBackend(): Promise<ReturnType<typeof Router>> {
  if (!appRouterPromise) {
    appRouterPromise = bootBrowserBackend();
  }
  return appRouterPromise;
}

export async function dispatchBrowserApi(url: string, init?: RequestInit): Promise<Response> {
  const router = await ensureBrowserBackend();
  return router.handleFetch(url, init);
}

export async function readBrowserAssetDataUrl(apiPath: string): Promise<string | null> {
  await ensureBrowserBackend();
  const headers: Record<string, string> = {};
  try {
    const tokenMod = await import('../lib/auth-token');
    const token = tokenMod.getSessionToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // Ignore if token unavailable
  }
  const res = await dispatchBrowserApi(apiPath, { method: 'GET', headers });
  if (!res.ok) return null;
  const blob = await res.blob();
  return new Promise<string | null>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}
