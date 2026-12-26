import { Buffer } from './buffer-global';
import { getVirtualFileBytes } from './fs';
import { basename } from './path';

export interface Request {
  method: string;
  url: string;
  originalUrl: string;
  path: string;
  params: Record<string, string>;
  query: Record<string, string>;
  headers: Record<string, string | undefined>;
  body: unknown;
  protocol: string;
  auth?: unknown;
}

export interface Response {
  statusCode: number;
  headers: Map<string, string>;
  headersSent: boolean;
  status(code: number): Response;
  setHeader(name: string, value: string): Response;
  getHeader(name: string): string | undefined;
  json(payload: unknown): void;
  send(payload: unknown): void;
  end(payload?: unknown): void;
  sendFile(filePath: string): void;
  download(filePath: string, fileName?: string): void;
  _toFetchResponse(): globalThis.Response;
}

export type NextFunction = (err?: unknown) => void;
export type Handler = (req: Request, res: Response, next: NextFunction) => unknown;
type ErrorHandler = (err: unknown, req: Request, res: Response, next: NextFunction) => unknown;

interface RouteLayer {
  kind: 'route' | 'use' | 'error';
  method?: string;
  pattern: string;
  regex: RegExp | null;
  keys: string[];
  handler: Handler | ErrorHandler | RouterImpl;
}

function compilePattern(pattern: string, isPrefix: boolean): { regex: RegExp; keys: string[] } {
  const keys: string[] = [];
  const clean = pattern === '/' ? '' : pattern.replace(/\/+$/, '');
  const escaped = clean
    .split('/')
    .filter(Boolean)
    .map((seg) => {
      if (seg === '*') return '.*';
      if (seg.startsWith(':')) {
        keys.push(seg.slice(1));
        return '([^/]+)';
      }
      return seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');

  const source = escaped
    ? isPrefix
      ? `^/${escaped}(?:/.*)?$`
      : `^/${escaped}/?$`
    : isPrefix
      ? '^/.*$'
      : '^/$';

  return { regex: new RegExp(source), keys };
}

function inferMime(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.csv')) return 'text/csv; charset=utf-8';
  if (lower.endsWith('.xlsx')) return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (lower.endsWith('.zip') || lower.endsWith('.otsbackup')) return 'application/octet-stream';
  if (lower.endsWith('.json')) return 'application/json; charset=utf-8';
  if (lower.endsWith('.txt')) return 'text/plain; charset=utf-8';
  return 'application/octet-stream';
}

function createResponseObject(resolveDone: (res: globalThis.Response) => void): Response {
  const headers = new Map<string, string>();
  let statusCode = 200;
  let bodyPayload: BodyInit | null = null;
  let sent = false;

  const finalize = (body: BodyInit | null, defaultContentType?: string) => {
    if (sent) return;
    sent = true;
    if (defaultContentType && !Array.from(headers.keys()).some((k) => k.toLowerCase() === 'content-type')) {
      headers.set('Content-Type', defaultContentType);
    }
    bodyPayload = body;
    const h = new Headers();
    for (const [k, v] of headers.entries()) {
      h.set(k, v);
    }
    resolveDone(new globalThis.Response(bodyPayload, { status: statusCode, headers: h }));
  };

  const res: Response = {
    get statusCode() {
      return statusCode;
    },
    set statusCode(code: number) {
      statusCode = code;
    },
    headers,
    get headersSent() {
      return sent;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    setHeader(name: string, value: string) {
      headers.set(name, String(value));
      return res;
    },
    getHeader(name: string) {
      for (const [k, v] of headers.entries()) {
        if (k.toLowerCase() === name.toLowerCase()) return v;
      }
      return undefined;
    },
    json(payload: unknown) {
      finalize(JSON.stringify(payload), 'application/json; charset=utf-8');
    },
    send(payload: unknown) {
      if (payload === undefined || payload === null) {
        finalize(null);
      } else if (typeof payload === 'string') {
        finalize(payload, 'text/plain; charset=utf-8');
      } else if (payload instanceof Uint8Array || Buffer.isBuffer(payload)) {
        const copy = new Uint8Array(payload.byteLength);
        copy.set(payload);
        finalize(copy.buffer, 'application/octet-stream');
      } else {
        finalize(JSON.stringify(payload), 'application/json; charset=utf-8');
      }
    },
    end(payload?: unknown) {
      if (payload === undefined || payload === null) {
        finalize(null);
      } else {
        res.send(payload);
      }
    },
    sendFile(filePath: string) {
      const bytes = getVirtualFileBytes(filePath);
      if (!bytes) {
        statusCode = 404;
        finalize(JSON.stringify({ ok: false, error: { code: 'NOT_FOUND', message_bn: 'ফাইল পাওয়া যায়নি।', message_en: 'File not found.' } }), 'application/json; charset=utf-8');
        return;
      }
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      finalize(copy.buffer, inferMime(filePath));
    },
    download(filePath: string, fileName?: string) {
      const safeName = (fileName || basename(filePath) || 'download').replace(/["\r\n]/g, '');
      headers.set('Content-Disposition', `attachment; filename="${safeName}"`);
      res.sendFile(filePath);
    },
    _toFetchResponse() {
      const h = new Headers();
      for (const [k, v] of headers.entries()) h.set(k, v);
      return new globalThis.Response(bodyPayload, { status: statusCode, headers: h });
    },
  };

  return res;
}

export class RouterImpl {
  readonly layers: RouteLayer[] = [];

  private addRoute(method: string, pattern: string, handlers: Handler[]): this {
    const { regex, keys } = compilePattern(pattern, false);
    for (const handler of handlers) {
      this.layers.push({ kind: 'route', method, pattern, regex, keys, handler });
    }
    return this;
  }

  get(pattern: string, ...handlers: Handler[]): this {
    return this.addRoute('GET', pattern, handlers);
  }
  post(pattern: string, ...handlers: Handler[]): this {
    return this.addRoute('POST', pattern, handlers);
  }
  put(pattern: string, ...handlers: Handler[]): this {
    return this.addRoute('PUT', pattern, handlers);
  }
  patch(pattern: string, ...handlers: Handler[]): this {
    return this.addRoute('PATCH', pattern, handlers);
  }
  delete(pattern: string, ...handlers: Handler[]): this {
    return this.addRoute('DELETE', pattern, handlers);
  }

  use(...args: unknown[]): this {
    let pattern = '/';
    let startIdx = 0;
    if (typeof args[0] === 'string') {
      pattern = args[0];
      startIdx = 1;
    }
    const { regex, keys } = compilePattern(pattern, true);
    for (let i = startIdx; i < args.length; i++) {
      const h = args[i];
      if (typeof h === 'function' && h.length === 4) {
        this.layers.push({ kind: 'error', pattern, regex: null, keys: [], handler: h as ErrorHandler });
      } else {
        this.layers.push({ kind: 'use', pattern, regex, keys, handler: h as Handler | RouterImpl });
      }
    }
    return this;
  }

  dispatch(req: Request, res: Response, outerNext: NextFunction, basePrefix = ''): void {
    let idx = 0;
    const step = (err?: unknown) => {
      if (res.headersSent) return;
      while (idx < this.layers.length) {
        const layer = this.layers[idx++];

        if (err !== undefined) {
          if (layer.kind === 'error') {
            try {
              const maybePromise = (layer.handler as ErrorHandler)(err, req, res, step);
              if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
                (maybePromise as Promise<unknown>).catch((e) => step(e));
              }
            } catch (e) {
              step(e);
            }
            return;
          }
          continue;
        }

        if (layer.kind === 'error') continue;

        const fullPattern = basePrefix
          ? layer.pattern === '/'
            ? basePrefix
            : `${basePrefix}${layer.pattern}`
          : layer.pattern;

        const match = compilePattern(fullPattern, layer.kind === 'use').regex.exec(req.path);
        if (!match) continue;

        if (layer.kind === 'route' && layer.method !== req.method.toUpperCase()) {
          continue;
        }

        const prevParams = req.params;
        const prevPath = req.path;
        if (layer.kind === 'route') {
          const nextParams: Record<string, string> = {};
          layer.keys.forEach((k, ki) => {
            try {
              nextParams[k] = decodeURIComponent(match[ki + 1] ?? '');
            } catch {
              nextParams[k] = match[ki + 1] ?? '';
            }
          });
          req.params = nextParams;
        }

        if (layer.handler instanceof RouterImpl) {
          const mountPrefix = fullPattern === '/' ? '' : fullPattern.replace(/\/+$/, '');
          const origPath = req.path;
          if (mountPrefix && req.path.startsWith(mountPrefix)) {
            req.path = req.path.slice(mountPrefix.length) || '/';
          }
          layer.handler.dispatch(req, res, (subErr) => {
            req.path = origPath;
            req.params = prevParams;
            step(subErr);
          });
          return;
        }

        const mountPrefix =
          layer.kind === 'use' && fullPattern !== '/' ? fullPattern.replace(/\/+$/, '') : '';
        if (mountPrefix && req.path.startsWith(mountPrefix)) {
          req.path = req.path.slice(mountPrefix.length) || '/';
        }

        try {
          const maybePromise = (layer.handler as Handler)(req, res, (nextErr) => {
            req.path = prevPath;
            req.params = prevParams;
            step(nextErr);
          });
          if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
            (maybePromise as Promise<unknown>).catch((e) => {
              req.path = prevPath;
              req.params = prevParams;
              step(e);
            });
          }
        } catch (e) {
          req.path = prevPath;
          req.params = prevParams;
          step(e);
        }
        return;
      }
      outerNext(err);
    };
    step();
  }

  async handleFetch(inputUrl: string, init?: RequestInit): Promise<globalThis.Response> {
    const parsedUrl = new URL(inputUrl, typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
    const headersMap: Record<string, string | undefined> = {};
    const incomingHeaders = new Headers(init?.headers ?? {});
    incomingHeaders.forEach((v, k) => {
      headersMap[k.toLowerCase()] = v;
    });

    const query: Record<string, string> = {};
    parsedUrl.searchParams.forEach((v, k) => {
      query[k] = v;
    });

    let body: unknown = undefined;
    if (init?.body !== undefined && init.body !== null) {
      if (typeof init.body === 'string') {
        const ct = headersMap['content-type'] || '';
        if (ct.includes('json') || init.body.trim().startsWith('{') || init.body.trim().startsWith('[')) {
          try {
            body = JSON.parse(init.body);
          } catch {
            body = {};
          }
        } else {
          body = init.body;
        }
      } else {
        body = init.body;
      }
    }

    const req: Request = {
      method: (init?.method || 'GET').toUpperCase(),
      url: parsedUrl.pathname + parsedUrl.search,
      originalUrl: parsedUrl.pathname + parsedUrl.search,
      path: parsedUrl.pathname,
      params: {},
      query,
      headers: headersMap,
      body,
      protocol: parsedUrl.protocol.replace(':', ''),
    };

    return new Promise<globalThis.Response>((resolveDone) => {
      const res = createResponseObject(resolveDone);
      this.dispatch(req, res, (err) => {
        if (res.headersSent) return;
        if (err) {
          res.status(500).json({
            ok: false,
            error: {
              code: 'INTERNAL_ERROR',
              message_bn: 'অভ্যন্তরীণ সমস্যা হয়েছে।',
              message_en: err instanceof Error ? err.message : 'Internal error',
            },
          });
        } else {
          res.status(404).json({
            ok: false,
            error: {
              code: 'NOT_FOUND',
              message_bn: 'অনুরোধকৃত ঠিকানাটি পাওয়া যায়নি।',
              message_en: 'API endpoint not found.',
            },
          });
        }
      });
    });
  }
}

export function Router(): RouterImpl {
  return new RouterImpl();
}

export function json(_options?: unknown): Handler {
  return (_req, _res, next) => next();
}

export default { Router, json };
