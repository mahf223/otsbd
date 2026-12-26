import { getBackendMode } from '../lib/api-transport';

export type LauncherKind = 'bat' | 'cmd' | 'sh';

const APP_FILE_PREFIX = 'OTS-Business-Desk';
const APP_DISPLAY_NAME = 'OTS Business Desk';

export const LAUNCHER_FILENAMES: Record<LauncherKind, string> = {
  bat: `${APP_FILE_PREFIX}-Desktop.bat`,
  cmd: `${APP_FILE_PREFIX}-Desktop-Setup.cmd`,
  sh: `${APP_FILE_PREFIX}-Desktop.sh`,
};

const FALLBACK_ENDPOINTS: Record<LauncherKind, string> = {
  bat: '/api/download/launcher.bat',
  cmd: '/api/download/launcher.cmd',
  sh: '/api/download/launcher.sh',
};

/**
 * Validates and normalizes an origin URL so it can be embedded safely inside
 * Windows .bat/.cmd and POSIX .sh launcher scripts without shell metacharacters.
 */
export function getSafeAppOrigin(rawOrigin?: string): string {
  const candidate =
    rawOrigin ?? (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'http://localhost:3000';
    }
    const clean = `${parsed.protocol}//${parsed.host}`;
    if (!/^https?:\/\/[A-Za-z0-9.:-]+$/.test(clean)) {
      return 'http://localhost:3000';
    }
    return clean;
  } catch {
    return 'http://localhost:3000';
  }
}

export function buildWindowsBatLauncher(origin: string): string {
  const appUrl = getSafeAppOrigin(origin);
  return [
    '@echo off',
    `title ${APP_DISPLAY_NAME}`,
    `set "APP_URL=${appUrl}"`,
    '',
    'REM Try Microsoft Edge App Mode',
    'where msedge.exe >nul 2>&1 && (',
    '  start "" msedge.exe --app="%APP_URL%" --window-size=1360,860',
    '  exit /b 0',
    ')',
    'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (',
    '  start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%APP_URL%" --window-size=1360,860',
    '  exit /b 0',
    ')',
    'if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" (',
    '  start "" "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%APP_URL%" --window-size=1360,860',
    '  exit /b 0',
    ')',
    '',
    'REM Try Google Chrome App Mode',
    'where chrome.exe >nul 2>&1 && (',
    '  start "" chrome.exe --app="%APP_URL%" --window-size=1360,860',
    '  exit /b 0',
    ')',
    'if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (',
    '  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app="%APP_URL%" --window-size=1360,860',
    '  exit /b 0',
    ')',
    'if exist "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" (',
    '  start "" "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" --app="%APP_URL%" --window-size=1360,860',
    '  exit /b 0',
    ')',
    '',
    'REM Try Brave Browser App Mode',
    'if exist "%ProgramFiles%\\BraveSoftware\\Brave-Browser\\Application\\brave.exe" (',
    '  start "" "%ProgramFiles%\\BraveSoftware\\Brave-Browser\\Application\\brave.exe" --app="%APP_URL%" --window-size=1360,860',
    '  exit /b 0',
    ')',
    'if exist "%LocalAppData%\\BraveSoftware\\Brave-Browser\\Application\\brave.exe" (',
    '  start "" "%LocalAppData%\\BraveSoftware\\Brave-Browser\\Application\\brave.exe" --app="%APP_URL%" --window-size=1360,860',
    '  exit /b 0',
    ')',
    '',
    'REM Fallback: Default browser',
    'start "" "%APP_URL%"',
    'exit /b 0',
    '',
  ].join('\r\n');
}

export function buildWindowsCmdSetup(origin: string): string {
  const appUrl = getSafeAppOrigin(origin);
  return [
    '@echo off',
    `title ${APP_DISPLAY_NAME} - Desktop Shortcut Setup`,
    `set "APP_URL=${appUrl}"`,
    `set "SHORTCUT_NAME=${APP_DISPLAY_NAME}.lnk"`,
    '',
    'echo Creating Desktop shortcut for OTS Business Desk...',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command ^',
    '  "$edge = \'msedge.exe\';" ^',
    '  "if (Test-Path \\"${env:ProgramFiles(x86)}\\Microsoft\\Edge\\Application\\msedge.exe\\") { $edge = \\"${env:ProgramFiles(x86)}\\Microsoft\\Edge\\Application\\msedge.exe\\" }" ^',
    '  "elseif (Test-Path \\"${env:ProgramFiles}\\Microsoft\\Edge\\Application\\msedge.exe\\") { $edge = \\"${env:ProgramFiles}\\Microsoft\\Edge\\Application\\msedge.exe\\" };" ^',
    '  "$ws = New-Object -ComObject WScript.Shell;" ^',
    '  "$desktop = [Environment]::GetFolderPath(\'Desktop\');" ^',
    '  "$lnk = $ws.CreateShortcut((Join-Path $desktop \'%SHORTCUT_NAME%\'));" ^',
    '  "$lnk.TargetPath = $edge;" ^',
    '  "$lnk.Arguments = \'--app=%APP_URL% --window-size=1360,860\';" ^',
    '  "$lnk.Description = \'OTS Business Desk - Offline Retail Management\';" ^',
    '  "$lnk.Save();"',
    '',
    'if %ERRORLEVEL% EQU 0 (',
    '  echo Shortcut created on your Desktop!',
    ') else (',
    '  echo Could not create shortcut automatically. Launching app directly...',
    ')',
    '',
    'start "" msedge.exe --app="%APP_URL%" --window-size=1360,860',
    'exit /b 0',
    '',
  ].join('\r\n');
}

export function buildPosixShLauncher(origin: string): string {
  const appUrl = getSafeAppOrigin(origin);
  return [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    `APP_URL="${appUrl}"`,
    '',
    'if [[ "$(uname -s)" == "Darwin" ]]; then',
    '  if [[ -d "/Applications/Microsoft Edge.app" ]]; then',
    '    open -na "Microsoft Edge" --args --app="$APP_URL" --window-size=1360,860',
    '    exit 0',
    '  fi',
    '  if [[ -d "/Applications/Google Chrome.app" ]]; then',
    '    open -na "Google Chrome" --args --app="$APP_URL" --window-size=1360,860',
    '    exit 0',
    '  fi',
    '  open "$APP_URL"',
    '  exit 0',
    'fi',
    '',
    '# Linux',
    'if command -v microsoft-edge >/dev/null 2>&1; then',
    '  nohup microsoft-edge --app="$APP_URL" --window-size=1360,860 >/dev/null 2>&1 &',
    '  exit 0',
    'fi',
    'if command -v google-chrome >/dev/null 2>&1; then',
    '  nohup google-chrome --app="$APP_URL" --window-size=1360,860 >/dev/null 2>&1 &',
    '  exit 0',
    'fi',
    'if command -v chromium >/dev/null 2>&1; then',
    '  nohup chromium --app="$APP_URL" --window-size=1360,860 >/dev/null 2>&1 &',
    '  exit 0',
    'fi',
    'if command -v chromium-browser >/dev/null 2>&1; then',
    '  nohup chromium-browser --app="$APP_URL" --window-size=1360,860 >/dev/null 2>&1 &',
    '  exit 0',
    'fi',
    'xdg-open "$APP_URL" >/dev/null 2>&1 &',
    '',
  ].join('\n');
}

function getLauncherContent(kind: LauncherKind, origin: string): { content: string; mime: string } {
  if (kind === 'bat') {
    return { content: buildWindowsBatLauncher(origin), mime: 'application/octet-stream' };
  }
  if (kind === 'cmd') {
    return { content: buildWindowsCmdSetup(origin), mime: 'application/octet-stream' };
  }
  return { content: buildPosixShLauncher(origin), mime: 'text/x-shellscript;charset=utf-8' };
}

/**
 * Generates and triggers a direct client-side download for desktop launcher scripts
 * using Blob + URL.createObjectURL, with a server route fallback if Blob download fails.
 */
export function downloadLauncher(kind: LauncherKind): { filename: string; method: 'client' | 'server' } {
  const filename = LAUNCHER_FILENAMES[kind];
  const origin = getSafeAppOrigin();
  try {
    const { content, mime } = getLauncherContent(kind, origin);
    const blob = new Blob([content], { type: mime });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    return { filename, method: 'client' };
  } catch {
    const anchor = document.createElement('a');
    anchor.href = FALLBACK_ENDPOINTS[kind];
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return { filename, method: 'server' };
  }
}

export function downloadDesktopZipPackage(): void {
  if (getBackendMode() === 'browser') {
    void (async () => {
      try {
        const { default: JSZip } = await import('jszip');
        const zip = new JSZip();
        const origin = getSafeAppOrigin();
        zip.file(LAUNCHER_FILENAMES.bat, buildWindowsBatLauncher(origin));
        zip.file(LAUNCHER_FILENAMES.cmd, buildWindowsCmdSetup(origin));
        zip.file(LAUNCHER_FILENAMES.sh, buildPosixShLauncher(origin));
        zip.file(
          'README.txt',
          [
            `${APP_DISPLAY_NAME} — Desktop Launcher Pack`,
            `App URL: ${origin}`,
            '',
            'Windows:',
            `  - Double-click "${LAUNCHER_FILENAMES.bat}" to open in standalone desktop window mode.`,
            `  - Run "${LAUNCHER_FILENAMES.cmd}" once to create a Desktop shortcut.`,
            '',
            'macOS / Linux:',
            `  - Run: chmod +x "${LAUNCHER_FILENAMES.sh}" && ./"${LAUNCHER_FILENAMES.sh}"`,
            '',
            'Your shop data is stored privately and offline inside this browser (IndexedDB).',
            '',
          ].join('\r\n')
        );
        const blob = await zip.generateAsync({ type: 'blob' });
        const objectUrl = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = objectUrl;
        anchor.download = `${APP_FILE_PREFIX}-Desktop-Pack.zip`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      } catch {
        downloadLauncher('bat');
      }
    })();
    return;
  }

  const anchor = document.createElement('a');
  anchor.href = '/api/download/desktop-app';
  anchor.download = `${APP_FILE_PREFIX}-Desktop-Pack.zip`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}
