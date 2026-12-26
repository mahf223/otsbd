import { Buffer } from 'buffer';

const g = globalThis as unknown as { Buffer?: typeof Buffer; process?: { cwd: () => string; env: Record<string, string | undefined>; version: string; platform: string; arch: string; nextTick: (cb: () => void) => void } };

if (!g.Buffer) {
  g.Buffer = Buffer;
}

if (!g.process) {
  g.process = {
    cwd: () => '/',
    env: { NODE_ENV: 'production' },
    version: 'v22.0.0',
    platform: 'browser',
    arch: 'wasm',
    nextTick: (cb: () => void) => {
      Promise.resolve().then(cb);
    },
  };
} else {
  if (typeof g.process.cwd !== 'function') g.process.cwd = () => '/';
  if (!g.process.arch) g.process.arch = 'wasm';
}

// buffer@6.0.3 lacks Node's 'base64url' encoding used for session token generation
const origToString = Buffer.prototype.toString;
Buffer.prototype.toString = function patchedToString(
  this: Buffer,
  encoding?: string,
  start?: number,
  end?: number
): string {
  if (encoding === 'base64url') {
    return origToString
      .call(this, 'base64', start, end)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
  }
  return origToString.call(this, encoding as BufferEncoding | undefined, start, end);
};

export { Buffer };
