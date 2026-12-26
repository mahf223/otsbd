import React from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  Database,
  FileText,
  FolderTree,
  History,
  LayoutDashboard,
  Package,
  Receipt,
  Settings,
  Shield,
  ShoppingCart,
  SlidersHorizontal,
  TrendingUp,
  Truck,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  APP_MODULES,
  NAV_GROUP_LABELS,
  type ModuleDefinition,
} from '../../i18n/translations';
import type { Language, NavModuleId, NumeralFormat } from '../../types/app';
import { BrandLogo } from '../ui/Primitives';
import { ShopLogo } from '../ui/ShopLogo';

const MODULE_ICONS: Record<NavModuleId, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  products: Package,
  categories: FolderTree,
  customers: Users,
  suppliers: Truck,
  purchases: ShoppingCart,
  pos: Receipt,
  invoices: FileText,
  inventory: Boxes,
  payments: Wallet,
  returns: ArrowLeftRight,
  cashbook: Wallet,
  reports: BarChart3,
  analytics: TrendingUp,
  settings: Settings,
  backup: Database,
  users: UserCog,
  roles: Shield,
  audit: History,
  system_settings: SlidersHorizontal,
};

const GROUPS: ModuleDefinition['group'][] = [
  'overview',
  'catalog',
  'transactions',
  'accounts',
  'system',
];

export function Sidebar({
  activeModule,
  onSelectModule,
  lang,
  numeralFormat,
  shopName,
  mobileOpen,
  onCloseMobile,
}: {
  activeModule: NavModuleId;
  onSelectModule: (id: NavModuleId) => void;
  lang: Language;
  numeralFormat: NumeralFormat;
  shopName: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const { hasPermission, hasAnyPermission, authStatus, logoVersion } = useAuth();
  const sidebarBody = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900">
      {/* Brand header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
        <div className="flex min-w-0 items-center gap-3">
          <ShopLogo
            hasLogo={Boolean(authStatus?.has_logo)}
            logoVersion={logoVersion}
            size={32}
            alt={shopName || 'OTS Business Desk'}
          />
          <div className="min-w-0">
            <div className="truncate font-display text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">
              OTS Business Desk
            </div>
            <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {shopName || (lang === 'bn' ? 'রিটেইল সংস্করণ' : 'Retail Edition')}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable module list */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {GROUPS.map((group) => {
          const items = APP_MODULES.filter((m) => {
            if (m.group !== group) return false;
            if (!m.requiredPermission) return true;
            return Array.isArray(m.requiredPermission)
              ? hasAnyPermission(m.requiredPermission)
              : hasPermission(m.requiredPermission);
          });
          if (items.length === 0) return null;
          return (
            <div key={group}>
              <div className="px-2.5 pb-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? NAV_GROUP_LABELS[group].bn : NAV_GROUP_LABELS[group].en}
              </div>
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const Icon = MODULE_ICONS[item.id];
                  const isActive = activeModule === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectModule(item.id);
                          onCloseMobile();
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'bg-[#1FBBE8]/15 font-semibold text-[#086580] dark:bg-[#1FBBE8]/15 dark:text-[#66d7f5]'
                            : 'font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive
                                ? 'text-[#0A7B9C] dark:text-[#1FBBE8]'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          />
                          <span className="truncate">
                            {lang === 'bn' ? item.labelBn : item.labelEn}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Brand footer */}
      <div className="shrink-0 border-t border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <BrandLogo size={24} />
          <span className="min-w-0 truncate text-[12px] font-semibold text-slate-800 dark:text-slate-100">
            অর্গানিক ট্রাফিক সলিউশন বিডি
          </span>
        </div>
        <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
          আপনার ব্যবসা সমস্যা সমাধান করে আপনার ব্যবসাকে বৃদ্ধি করতে আমরা কাজ করি।
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed rail */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 lg:block dark:border-slate-800">
        <div className="sticky top-0 h-screen">{sidebarBody}</div>
      </aside>

      {/* Mobile slide-over */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] border-r border-slate-200 shadow-xl dark:border-slate-800">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}
