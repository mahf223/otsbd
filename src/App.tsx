import React, { useCallback, useEffect, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { AlertBanner, BrandLogo, SecondaryButton } from './components/ui/Primitives';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { StartupSplash } from './components/ui/StartupSplash';
import { AuthProvider, ProtectedRoute, useAuth } from './contexts/AuthContext';
import { api, ClientApiError } from './lib/api';
import { AccountsModule } from './modules/accounts/AccountsModule';
import { AnalyticsModule } from './modules/analytics/AnalyticsModule';
import { AuditLogsModule } from './modules/audit/AuditLogsModule';
import { ForcePasswordChangeModal } from './modules/auth/ForcePasswordChangeModal';
import { InitialAdminEnrollment } from './modules/auth/InitialAdminEnrollment';
import { LockScreen } from './modules/auth/LockScreen';
import { LoginScreen } from './modules/auth/LoginScreen';
import { ReauthModal } from './modules/auth/ReauthModal';
import { BackupDiagnosticsModule } from './modules/backup/BackupDiagnosticsModule';
import { CategoriesUnitsModule } from './modules/categories/CategoriesUnitsModule';
import { CustomersModule } from './modules/customers/CustomersModule';
import { DashboardModule } from './modules/dashboard/DashboardModule';
import { InventoryModule } from './modules/inventory/InventoryModule';
import { PosModule } from './modules/pos/PosModule';
import { ProductsModule } from './modules/products/ProductsModule';
import { PurchasesModule } from './modules/purchases/PurchasesModule';
import { ReportsCenterModule } from './modules/reports/ReportsCenterModule';
import { ReturnsModule } from './modules/returns/ReturnsModule';
import { RoleManagementModule } from './modules/roles/RoleManagementModule';
import { SalesModule } from './modules/sales/SalesModule';
import { SettingsModule } from './modules/settings/SettingsModule';
import { SystemSettingsModule } from './modules/settings/SystemSettingsModule';
import { BusinessSetupWizard } from './modules/setup/BusinessSetupWizard';
import { SuppliersModule } from './modules/suppliers/SuppliersModule';
import { UserManagementModule } from './modules/users/UserManagementModule';
import type {
  BusinessProfile,
  DashboardSummary,
  Language,
  NavModuleId,
  ThemeMode,
} from './types/app';

function AuthenticatedWorkspace() {
  const { user, authStatus, isLocked, hasPermission, hasAnyPermission } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeModule, setActiveModule] = useState<NavModuleId>('dashboard');
  const [showWizard, setShowWizard] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState<number | null>(null);
  const [previewTheme, setPreviewTheme] = useState<ThemeMode | null>(null);
  const [previewLang, setPreviewLang] = useState<Language | null>(null);

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.getBootstrap();
      setSummary(data);
      if (data.profile.setup_completed === 0) {
        setShowWizard(true);
      }
    } catch (err) {
      if (err instanceof ClientApiError) {
        setLoadError(`${err.payload.message_bn} / ${err.payload.message_en}`);
      } else {
        setLoadError('স্থানীয় SQLite সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadBootstrap();
    }
  }, [user, loadBootstrap]);

  const effectiveTheme: ThemeMode = previewTheme ?? summary?.profile.theme ?? authStatus?.theme ?? 'light';
  const effectiveLang: Language = previewLang ?? summary?.profile.default_language ?? authStatus?.default_language ?? 'bn';
  const numeralFormat = summary?.profile.numeral_format ?? authStatus?.numeral_format ?? 'bn';

  useEffect(() => {
    const root = document.documentElement;
    if (effectiveTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.lang = effectiveLang;
  }, [effectiveTheme, effectiveLang]);

  const handleToggleLanguage = useCallback(async () => {
    if (!summary) return;
    const nextLang: Language = summary.profile.default_language === 'bn' ? 'en' : 'bn';
    try {
      const updated = await api.updatePreferences({
        default_language: nextLang,
        numeral_format: nextLang,
      });
      setSummary((prev) => (prev ? { ...prev, profile: updated } : prev));
    } catch {
      // Keep UI responsive
    }
  }, [summary]);

  const handleToggleTheme = useCallback(async () => {
    if (!summary) return;
    const nextTheme: ThemeMode = summary.profile.theme === 'dark' ? 'light' : 'dark';
    try {
      const updated = await api.updatePreferences({ theme: nextTheme });
      setSummary((prev) => (prev ? { ...prev, profile: updated } : prev));
    } catch {
      // Keep UI responsive
    }
  }, [summary]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || showWizard || isLocked) return;
      const key = e.key.toLowerCase();
      if (key === '1') {
        e.preventDefault();
        setActiveModule('dashboard');
      } else if (key === 's' && hasPermission('settings.view')) {
        e.preventDefault();
        setActiveModule('settings');
      } else if (key === 'b' && hasAnyPermission(['backup.create', 'backup.restore'])) {
        e.preventDefault();
        setActiveModule('backup');
      } else if (key === 'l') {
        e.preventDefault();
        void handleToggleLanguage();
      } else if (key === 't') {
        e.preventDefault();
        void handleToggleTheme();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showWizard, isLocked, handleToggleLanguage, handleToggleTheme, hasPermission, hasAnyPermission]);

  if (loading && !summary) {
    return <StartupSplash stage="settings" lang={effectiveLang} />;
  }

  if (loadError || !summary) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="w-full max-w-lg space-y-4">
          <AlertBanner
            variant="error"
            title="ডাটাবেস সংযোগ ত্রুটি"
            message={loadError ?? 'Unknown error'}
          />
          <SecondaryButton type="button" onClick={() => void loadBootstrap()}>
            পুনরায় চেষ্টা করুন / Retry
          </SecondaryButton>
        </div>
      </div>
    );
  }

  if (showWizard && hasPermission('settings.edit')) {
    return (
      <BusinessSetupWizard
        initialProfile={summary.profile}
        onPreviewTheme={(t) => setPreviewTheme(t)}
        onPreviewLanguage={(l) => setPreviewLang(l)}
        onCancel={
          summary.profile.setup_completed === 1
            ? () => {
                setPreviewTheme(null);
                setPreviewLang(null);
                setShowWizard(false);
              }
            : undefined
        }
        onCompleted={async (profile: BusinessProfile) => {
          setPreviewTheme(null);
          setPreviewLang(null);
          setShowWizard(false);
          setSummary((prev) => (prev ? { ...prev, profile } : prev));
          await loadBootstrap();
        }}
      />
    );
  }

  const shopDisplay =
    effectiveLang === 'bn'
      ? summary.profile.shop_name_bn
      : summary.profile.shop_name_en || summary.profile.shop_name_bn;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        lang={effectiveLang}
        numeralFormat={numeralFormat}
        shopName={shopDisplay}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopHeader
          activeModule={activeModule}
          lang={effectiveLang}
          theme={effectiveTheme}
          onToggleLanguage={() => void handleToggleLanguage()}
          onToggleTheme={() => void handleToggleTheme()}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onOpenWizard={() => setShowWizard(true)}
        />

        <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 sm:p-6 lg:p-8">
          {activeModule === 'dashboard' ? (
            <DashboardModule
              summary={summary}
              lang={effectiveLang}
              onNavigate={setActiveModule}
              onRefresh={loadBootstrap}
            />
          ) : activeModule === 'products' ? (
            <ProtectedRoute permission="products.view" language={effectiveLang}>
              <ProductsModule
                lang={effectiveLang}
                numeralFormat={numeralFormat}
                onDataChanged={loadBootstrap}
              />
            </ProtectedRoute>
          ) : activeModule === 'categories' ? (
            <ProtectedRoute permission="products.view" language={effectiveLang}>
              <CategoriesUnitsModule
                lang={effectiveLang}
                numeralFormat={numeralFormat}
                onDataChanged={loadBootstrap}
              />
            </ProtectedRoute>
          ) : activeModule === 'customers' ? (
            <ProtectedRoute permission="customers.view" language={effectiveLang}>
              <CustomersModule
                lang={effectiveLang}
                numeralFormat={numeralFormat}
                onDataChanged={loadBootstrap}
              />
            </ProtectedRoute>
          ) : activeModule === 'suppliers' ? (
            <ProtectedRoute permission="suppliers.view" language={effectiveLang}>
              <SuppliersModule
                lang={effectiveLang}
                numeralFormat={numeralFormat}
                onDataChanged={loadBootstrap}
              />
            </ProtectedRoute>
          ) : activeModule === 'pos' ? (
            <ProtectedRoute permission="sales.create" language={effectiveLang}>
              <PosModule
                lang={effectiveLang}
                numeralFormat={numeralFormat}
                editingDraftId={editingDraftId}
                onDraftLoadedOrCleared={() => setEditingDraftId(null)}
                onSaleCompleted={loadBootstrap}
              />
            </ProtectedRoute>
          ) : activeModule === 'invoices' ? (
            <ProtectedRoute permission="sales.view" language={effectiveLang}>
              <SalesModule
                lang={effectiveLang}
                numeralFormat={numeralFormat}
                onNewSale={() => {
                  setEditingDraftId(null);
                  setActiveModule('pos');
                }}
                onEditDraftInPos={(saleId) => {
                  setEditingDraftId(saleId);
                  setActiveModule('pos');
                }}
                onDataChanged={loadBootstrap}
              />
            </ProtectedRoute>
          ) : activeModule === 'inventory' ? (
            <ProtectedRoute permission="inventory.view" language={effectiveLang}>
              <InventoryModule
                lang={effectiveLang}
                numeralFormat={numeralFormat}
                onDataChanged={loadBootstrap}
              />
            </ProtectedRoute>
          ) : activeModule === 'purchases' ? (
            <ProtectedRoute permission="purchases.view" language={effectiveLang}>
              <PurchasesModule
                lang={effectiveLang}
                numeralFormat={numeralFormat}
                onDataChanged={loadBootstrap}
              />
            </ProtectedRoute>
          ) : activeModule === 'returns' ? (
            <ProtectedRoute permission="sales.view" language={effectiveLang}>
              <ReturnsModule
                lang={effectiveLang}
                numeralFormat={numeralFormat}
                onDataChanged={loadBootstrap}
              />
            </ProtectedRoute>
          ) : activeModule === 'payments' ? (
            <ProtectedRoute permission={['customers.view', 'suppliers.view', 'payments.receive']} language={effectiveLang}>
              <AccountsModule
                lang={effectiveLang}
                numeralFormat={numeralFormat}
                initialTab="customer_due"
                onDataChanged={loadBootstrap}
              />
            </ProtectedRoute>
          ) : activeModule === 'cashbook' ? (
            <ProtectedRoute permission="cashbook.view" language={effectiveLang}>
              <AccountsModule
                lang={effectiveLang}
                numeralFormat={numeralFormat}
                initialTab="cashbook"
                onDataChanged={loadBootstrap}
              />
            </ProtectedRoute>
          ) : activeModule === 'reports' ? (
            <ProtectedRoute permission="reports.view" language={effectiveLang}>
              <ReportsCenterModule
                profile={summary.profile}
                lang={effectiveLang}
                numeralFormat={numeralFormat}
              />
            </ProtectedRoute>
          ) : activeModule === 'analytics' ? (
            <ProtectedRoute permission="analytics.view" language={effectiveLang}>
              <AnalyticsModule
                lang={effectiveLang}
                numeralFormat={numeralFormat}
              />
            </ProtectedRoute>
          ) : activeModule === 'settings' ? (
            <ProtectedRoute permission="settings.view" language={effectiveLang}>
              <SettingsModule
                profile={summary.profile}
                sequences={summary.sequences}
                lang={effectiveLang}
                onProfileUpdated={(profile) => {
                  setSummary((prev) => (prev ? { ...prev, profile } : prev));
                }}
                onSequencesUpdated={(sequences) => {
                  setSummary((prev) => (prev ? { ...prev, sequences } : prev));
                }}
              />
            </ProtectedRoute>
          ) : activeModule === 'backup' ? (
            <ProtectedRoute permission={['backup.create', 'backup.restore']} language={effectiveLang}>
              <BackupDiagnosticsModule
                lang={effectiveLang}
                numeralFormat={numeralFormat}
                onBackupCreated={loadBootstrap}
              />
            </ProtectedRoute>
          ) : activeModule === 'users' ? (
            <ProtectedRoute permission="users.manage" language={effectiveLang}>
              <UserManagementModule lang={effectiveLang} numeralFormat={numeralFormat} />
            </ProtectedRoute>
          ) : activeModule === 'roles' ? (
            <ProtectedRoute permission="roles.manage" language={effectiveLang}>
              <RoleManagementModule lang={effectiveLang} numeralFormat={numeralFormat} />
            </ProtectedRoute>
          ) : activeModule === 'audit' ? (
            <ProtectedRoute permission="audit.view" language={effectiveLang}>
              <AuditLogsModule lang={effectiveLang} numeralFormat={numeralFormat} />
            </ProtectedRoute>
          ) : activeModule === 'system_settings' ? (
            <SystemSettingsModule lang={effectiveLang} numeralFormat={numeralFormat} />
          ) : null}
        </main>
      </div>

      {/* Security overlays */}
      {isLocked && <LockScreen lang={effectiveLang} />}
      {!isLocked && user?.must_change_password && <ForcePasswordChangeModal lang={effectiveLang} />}
      <ReauthModal lang={effectiveLang} />
    </div>
  );
}

function AppGate() {
  const { loading, initError, retryInit, authStatus, user } = useAuth();
  const [publicLang, setPublicLang] = useState<Language>('bn');

  useEffect(() => {
    if (authStatus?.default_language) {
      setPublicLang(authStatus.default_language);
    }
    if (authStatus?.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else if (authStatus?.theme === 'light') {
      document.documentElement.classList.remove('dark');
    }
  }, [authStatus?.default_language, authStatus?.theme]);

  if (loading) {
    return <StartupSplash stage="database" lang={publicLang} />;
  }

  if (initError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="w-full max-w-lg space-y-5 rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <BrandLogo size={40} />
            <div>
              <div className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                OTS Business Desk
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                অর্গানিক ট্রাফিক সলিউশন বিডি
              </div>
            </div>
          </div>
          <AlertBanner
            variant="error"
            title="সিস্টেম চালু করতে সমস্যা হয়েছে / Startup Initialization Failed"
            message={initError}
          />
          <div className="flex flex-wrap items-center justify-end gap-3">
            <SecondaryButton type="button" onClick={() => void retryInit()}>
              পুনরায় চেষ্টা করুন / Retry
            </SecondaryButton>
          </div>
        </div>
      </div>
    );
  }

  const shopName =
    publicLang === 'bn'
      ? authStatus?.shop_name_bn || ''
      : authStatus?.shop_name_en || authStatus?.shop_name_bn || '';

  if (authStatus?.needs_enrollment && !user) {
    return (
      <InitialAdminEnrollment
        lang={publicLang}
        onToggleLanguage={() => setPublicLang((l) => (l === 'bn' ? 'en' : 'bn'))}
        shopName={shopName}
      />
    );
  }

  if (!user) {
    return (
      <LoginScreen
        lang={publicLang}
        onToggleLanguage={() => setPublicLang((l) => (l === 'bn' ? 'en' : 'bn'))}
        shopName={shopName}
        hasLogo={Boolean(authStatus?.has_logo)}
      />
    );
  }

  return <AuthenticatedWorkspace />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppGate />
      </AuthProvider>
    </ErrorBoundary>
  );
}
