import { Buffer } from './buffer-global';
import { scrypt as nobleScrypt } from '@noble/hashes/scrypt.js';
import { sha256 as nobleSha256 } from '@noble/hashes/sha2.js';

function toBytes(input: string | Uint8Array | ArrayBufferView): Uint8Array {
  if (typeof input === 'string') {
    return new TextEncoder().encode(input);
  }
  if (input instanceof Uint8Array) {
    return input;
  }
  return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
}

export function randomBytes(size: number): Buffer {
  const bytes = new Uint8Array(size);
  globalThis.crypto.getRandomValues(bytes);
  return Buffer.from(bytes);
}

export function randomUUID(): string {
  if (typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const b = randomBytes(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = b.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function scryptSync(
  password: string | Uint8Array,
  salt: string | Uint8Array,
  keylen: number,
  options?: { N?: number; r?: number; p?: number; maxmem?: number }
): Buffer {
  const derived = nobleScrypt(toBytes(password), toBytes(salt), {
    N: options?.N ?? 16384,
    r: options?.r ?? 8,
    p: options?.p ?? 1,
    dkLen: keylen,
  });
  return Buffer.from(derived);
}

export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

class HashAdapter {
  private chunks: Uint8Array[] = [];

  constructor(private readonly algorithm: string) {
    if (algorithm.toLowerCase() !== 'sha256') {
      throw new Error(`Unsupported browser hash algorithm: ${algorithm}`);
    }
  }

  update(data: string | Uint8Array | ArrayBufferView): this {
    this.chunks.push(toBytes(data));
    return this;
  }

  digest(encoding?: 'hex' | 'base64'): Buffer | string {
    const total = this.chunks.reduce((acc, c) => acc + c.length, 0);
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of this.chunks) {
      merged.set(c, offset);
      offset += c.length;
    }
    const out = Buffer.from(nobleSha256(merged));
    if (encoding === 'hex') return out.toString('hex');
    if (encoding === 'base64') return out.toString('base64');
    return out;
  }
}

export function createHash(algorithm: string): HashAdapter {
  return new HashAdapter(algorithm);
}

const cryptoShim = {
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
  createHash,
};

export default cryptoShim;
