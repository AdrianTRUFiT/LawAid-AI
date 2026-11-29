// Adapter between the core handlers and Vercel's Node (req, res) function signature.
import { HttpError, config, rateLimit } from './core.js';

function originOf(req) {
  const proto = (req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  return host ? `${proto}://${host}` : '';
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 10_000) throw new HttpError(413, 'Request too large.', 'too_large');
    chunks.push(c);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString() || '{}');
  } catch {
    return {};
  }
}

/** Wrap a handler `(cfg, input, ctx) => result` as a POST-only JSON endpoint. */
export function endpoint(fn, { limit = 20 } = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    try {
      if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed.', 'method');
      const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
      rateLimit(`${fn.name}:${ip}`, limit);
      const body = await readBody(req);
      const result = await fn(config(), body, { origin: originOf(req) });
      res.statusCode = 200;
      res.end(JSON.stringify(result));
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status >= 500) console.error('[lawaid-api]', fn.name, e?.code || '', e?.message);
      res.statusCode = status;
      res.end(
        JSON.stringify({
          error: e instanceof HttpError && status < 500 ? e.message : status === 503 ? e.message : 'Something went wrong. Please try again.',
          code: e instanceof HttpError ? e.code : 'server_error',
        }),
      );
    }
  };
}
