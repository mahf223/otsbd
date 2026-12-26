import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { setAuthErrorListener, setSessionToken } from '../lib/auth-token';
import {
  phase6Api,
  type AuthStatus,
  type AuthUser,
  type RecoveryStatus,
  type UserPreferences,
} from '../lib/phase6-api';

interface AuthContextValue {
  loading: boolean;
  initError: string | null;
  retryInit: () => Promise<void>;
  authStatus: AuthStatus | null;
  user: AuthUser | null;
  permissions: string[];
  preferences: UserPreferences | null;
  recovery: RecoveryStatus | null;
  isLocked: boolean;
  reauthOpen: boolean;
  lastReauthAt: string | null;
  logoVersion: number;
  bumpLogoVersion: () => void;
  refreshAuthStatus: () => Promise<AuthStatus>;
  applyAuthenticatedSession: (payload: {
    token: string;
    user: AuthUser;
    permissions: string[];
    preferences?: UserPreferences;
  }) => Promise<void>;
  refreshMe: () => Promise<void>;
  logout: () => Promise<void>;
  lockScreen: () => Promise<void>;
  unlockScreen: (password: string) => Promise<void>;
  hasPermission: (key: string) => boolean;
  hasAnyPermission: (keys: string[]) => boolean;
  requestReauth: () => Promise<boolean>;
  resolveReauth: (ok: boolean, lastReauthAt?: string) => void;
  setPreferencesLocal: (prefs: UserPreferences) => void;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [recovery, setRecovery] = useState<RecoveryStatus | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [lastReauthAt, setLastReauthAt] = useState<string | null>(null);
  const [reauthOpen, setReauthOpen] = useState(false);
  const [logoVersion, setLogoVersion] = useState(0);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [autoLockConfig, setAutoLockConfig] = useState<{ enabled: boolean; timeoutMin: number }>({
    enabled: true,
    timeoutMin: 15,
  });

  const reauthResolverRef = useRef<((ok: boolean) => void) | null>(null);
  const lastActivityRef = useRef<number>(Date.now());

  const clearSessionState = useCallback((notice?: string) => {
    setSessionToken(null);
    setUser(null);
    setPermissions([]);
    setPreferences(null);
    setRecovery(null);
    setIsLocked(false);
    setLastReauthAt(null);
    if (notice) setSessionNotice(notice);
  }, []);

  const refreshAuthStatus = useCallback(async () => {
    const status = await phase6Api.getAuthStatus();
    setAuthStatus(status);
    return status;
  }, []);

  const refreshMe = useCallback(async () => {
    const me = await phase6Api.getMe();
    setUser(me.user);
    setPermissions(me.permissions);
    setPreferences(me.preferences);
    setRecovery(me.recovery);
    setIsLocked(me.is_locked);
    setLastReauthAt(me.last_reauth_at);
  }, []);

  const loadAutoLockSettings = useCallback(async () => {
    try {
      const s = await phase6Api.getSystemSettings();
      setAutoLockConfig({
        enabled: Number(s.auto_lock_enabled) === 1,
        timeoutMin: Math.max(5, Number(s.session_timeout_minutes || 15)),
      });
    } catch {
      // User may not have settings.view permission; keep safe defaults
    }
  }, []);

  useEffect(() => {
    setAuthErrorListener((status, code) => {
      if (status === 423 && code === 'SESSION_LOCKED') {
        setIsLocked(true);
      } else if (status === 401) {
        clearSessionState(
          'আপনার সেশন মেয়াদোত্তীর্ণ হয়েছে বা বাতিল করা হয়েছে। পুনরায় লগইন করুন।'
        );
      }
    });
    return () => setAuthErrorListener(null);
  }, [clearSessionState]);

  const retryInit = useCallback(async () => {
    setLoading(true);
    setInitError(null);
    try {
      const status = await phase6Api.getAuthStatus();
      setAuthStatus(status);
    } catch (err) {
      setInitError(
        err instanceof Error
          ? err.message
          : 'স্থানীয় ডাটাবেস বা সিস্টেম সার্ভিসের সাথে সংযোগ করা যায়নি।'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const status = await phase6Api.getAuthStatus();
        if (active) {
          setAuthStatus(status);
          setInitError(null);
        }
      } catch (err) {
        if (active) {
          setInitError(
            err instanceof Error
              ? err.message
              : 'স্থানীয় ডাটাবেস বা সিস্টেম সার্ভিসের সাথে সংযোগ করা যায়নি।'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const applyAuthenticatedSession = useCallback(
    async (payload: {
      token: string;
      user: AuthUser;
      permissions: string[];
      preferences?: UserPreferences;
    }) => {
      setSessionToken(payload.token);
      setUser(payload.user);
      setPermissions(payload.permissions);
      if (payload.preferences) setPreferences(payload.preferences);
      setIsLocked(false);
      setSessionNotice(null);
      lastActivityRef.current = Date.now();
      await refreshAuthStatus().catch(() => {});
      await refreshMe().catch(() => {});
      await loadAutoLockSettings().catch(() => {});
    },
    [refreshAuthStatus, refreshMe, loadAutoLockSettings]
  );

  const logout = useCallback(async () => {
    try {
      await phase6Api.logout();
    } catch {
      // Ignore network/already-revoked errors on logout
    }
    clearSessionState();
    await refreshAuthStatus().catch(() => {});
  }, [clearSessionState, refreshAuthStatus]);

  const lockScreen = useCallback(async () => {
    if (!user) return;
    try {
      await phase6Api.lockSession();
    } catch {
      // Keep local screen locked even if backend call fails
    }
    setIsLocked(true);
  }, [user]);

  const unlockScreen = useCallback(async (password: string) => {
    await phase6Api.unlockSession(password);
    setIsLocked(false);
    lastActivityRef.current = Date.now();
    await refreshMe().catch(() => {});
  }, [refreshMe]);

  // Client inactivity tracker for automatic screen lock
  useEffect(() => {
    if (!user || isLocked || !autoLockConfig.enabled) return;
    const markActivity = () => {
      lastActivityRef.current = Date.now();
    };
    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, markActivity, { passive: true }));
    const timer = window.setInterval(() => {
      const idleMs = Date.now() - lastActivityRef.current;
      if (idleMs >= autoLockConfig.timeoutMin * 60_000) {
        lockScreen();
      }
    }, 15_000);
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActivity));
      window.clearInterval(timer);
    };
  }, [user, isLocked, autoLockConfig, lockScreen]);

  const hasPermission = useCallback(
    (key: string) => {
      if (!user) return false;
      if (user.role_code === 'SUPER_ADMIN') return true;
      return permissions.includes(key);
    },
    [user, permissions]
  );

  const hasAnyPermission = useCallback(
    (keys: string[]) => keys.some((k) => hasPermission(k)),
    [hasPermission]
  );

  const requestReauth = useCallback(() => {
    setReauthOpen(true);
    return new Promise<boolean>((resolve) => {
      reauthResolverRef.current = resolve;
    });
  }, []);

  const resolveReauth = useCallback((ok: boolean, ts?: string) => {
    setReauthOpen(false);
    if (ok && ts) setLastReauthAt(ts);
    const fn = reauthResolverRef.current;
    reauthResolverRef.current = null;
    if (fn) fn(ok);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      loading,
      initError,
      retryInit,
      authStatus,
      user,
      permissions,
      preferences,
      recovery,
      isLocked,
      reauthOpen,
      lastReauthAt,
      logoVersion,
      bumpLogoVersion: () => setLogoVersion((v) => v + 1),
      refreshAuthStatus,
      applyAuthenticatedSession,
      refreshMe,
      logout,
      lockScreen,
      unlockScreen,
      hasPermission,
      hasAnyPermission,
      requestReauth,
      resolveReauth,
      setPreferencesLocal: setPreferences,
      sessionNotice,
      clearSessionNotice: () => setSessionNotice(null),
    }),
    [
      loading,
      initError,
      retryInit,
      authStatus,
      user,
      permissions,
      preferences,
      recovery,
      isLocked,
      reauthOpen,
      lastReauthAt,
      logoVersion,
      refreshAuthStatus,
      applyAuthenticatedSession,
      refreshMe,
      logout,
      lockScreen,
      unlockScreen,
      hasPermission,
      hasAnyPermission,
      requestReauth,
      resolveReauth,
      sessionNotice,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export function usePermissions() {
  const { permissions, hasPermission, hasAnyPermission, user } = useAuth();
  return { permissions, hasPermission, hasAnyPermission, roleCode: user?.role_code ?? null };
}

export const AccessDeniedPanel: React.FC<{ language?: 'bn' | 'en' }> = ({ language = 'bn' }) => (
  <div className="mx-auto my-12 max-w-lg rounded-2xl border border-rose-200 bg-rose-50/70 p-8 text-center dark:border-rose-900/50 dark:bg-rose-950/20">
    <p className="text-lg font-bold text-rose-800 dark:text-rose-200">
      {language === 'bn' ? 'এই কাজটি করার অনুমতি আপনার নেই।' : 'You do not have permission to access this section.'}
    </p>
    <p className="mt-2 text-sm text-rose-700/80 dark:text-rose-300/80">
      {language === 'bn'
        ? 'প্রয়োজনে আপনার প্রতিষ্ঠানের সুপার অ্যাডমিন বা ম্যানেজারের সাথে যোগাযোগ করুন।'
        : 'Please contact your Super Admin or Manager if you need access.'}
    </p>
  </div>
);

export const PermissionGuard: React.FC<{
  permission: string | string[];
  fallback?: React.ReactNode;
  children: React.ReactNode;
}> = ({ permission, fallback = null, children }) => {
  const { hasPermission, hasAnyPermission } = useAuth();
  const allowed = Array.isArray(permission) ? hasAnyPermission(permission) : hasPermission(permission);
  return allowed ? <>{children}</> : <>{fallback}</>;
};

export const AuthGuard: React.FC<{ fallback: React.ReactNode; children: React.ReactNode }> = ({
  fallback,
  children,
}) => {
  const { user } = useAuth();
  return user ? <>{children}</> : <>{fallback}</>;
};

export const ProtectedRoute: React.FC<{
  permission?: string | string[];
  language?: 'bn' | 'en';
  children: React.ReactNode;
}> = ({ permission, language = 'bn', children }) => {
  const { hasPermission, hasAnyPermission } = useAuth();
  if (!permission) return <>{children}</>;
  const allowed = Array.isArray(permission) ? hasAnyPermission(permission) : hasPermission(permission);
  return allowed ? <>{children}</> : <AccessDeniedPanel language={language} />;
};

export const PermissionButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    permission: string | string[];
    hideWhenDenied?: boolean;
  }
> = ({ permission, hideWhenDenied = true, disabled, title, ...props }) => {
  const { hasPermission, hasAnyPermission } = useAuth();
  const allowed = Array.isArray(permission) ? hasAnyPermission(permission) : hasPermission(permission);
  if (!allowed && hideWhenDenied) return null;
  return (
    <button
      {...props}
      disabled={disabled || !allowed}
      title={!allowed ? 'এই কাজটি করার অনুমতি আপনার নেই।' : title}
    />
  );
};
