import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

// Purchase access on this device. The pass is signed by the server; the app checks it with
// /api/session on start-up (and keeps working offline if that check can't be reached).

export const ACCESS_KEY = 'lawaid.access.v1';
/** Other TRUFiT products owned on this device (shape shared with future Performance Wellness products). */
export const OWNED_KEY = 'trufit.products.v1';

export interface AccessPass {
  token: string;
  code: string;
  email: string;
  verifiedAt: string;
  /** Amount paid in cents (used for the Mind Mastery purchase credit). */
  amount?: number;
}

export interface OwnedProduct {
  product: string;
  token: string;
  code: string;
  addedAt: string;
}

function readOwned(): OwnedProduct[] {
  try {
    const v = JSON.parse(localStorage.getItem(OWNED_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => x && typeof x.product === 'string' && typeof x.token === 'string') : [];
  } catch {
    return [];
  }
}

function writeOwned(list: OwnedProduct[]) {
  try {
    localStorage.setItem(OWNED_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
}

function readPass(): AccessPass | null {
  try {
    const raw = localStorage.getItem(ACCESS_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    return p && typeof p.token === 'string' ? p : null;
  } catch {
    return null;
  }
}

function writePass(p: AccessPass | null) {
  try {
    if (p) localStorage.setItem(ACCESS_KEY, JSON.stringify(p));
    else localStorage.removeItem(ACCESS_KEY);
  } catch {
    /* storage unavailable: access lasts for this visit only */
  }
}

async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw Object.assign(new Error('You appear to be offline. Check your connection and try again.'), { offline: true });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Please try again.'), { status: res.status, code: data.code });
  return data as T;
}

interface VerifyResult {
  product: string;
  token: string;
  code: string;
  email: string;
  amount?: number;
}

export const api = {
  startCheckout: (opts: { email?: string; product?: string; token?: string } = {}) => post<{ url: string; amount?: number }>('/api/checkout', opts),
  verify: (sessionId: string) => post<VerifyResult>('/api/verify', { sessionId }),
  restore: (email: string, code: string) =>
    post<{ token: string; code: string; email: string; amount?: number; products?: { product: string; token: string; code: string }[] }>('/api/restore', { email, code }),
  check: (token: string) => post<{ ok: true }>('/api/session', { token }),
  requestReport: (body: unknown) => post<{ ok: true }>('/api/lead', body),
};

type Status = 'locked' | 'unlocked' | 'confirming';

interface AccessApi {
  status: Status;
  pass: AccessPass | null;
  /** Set right after a successful purchase so the app can show the access code once. */
  justPurchased: boolean;
  /** Set right after a Mind Mastery enrollment is confirmed. */
  justEnrolled: OwnedProduct | null;
  owned: OwnedProduct[];
  owns: (product: string) => boolean;
  addOwned: (items: { product: string; token: string; code: string }[]) => void;
  dismissEnrolled: () => void;
  confirmError: string | null;
  grant: (p: Omit<AccessPass, 'verifiedAt'>, opts?: { purchased?: boolean }) => void;
  revoke: () => void;
  dismissPurchased: () => void;
  retryConfirm: () => void;
}

const AccessContext = createContext<AccessApi | null>(null);

function sessionIdFromUrl(): string | null {
  return new URLSearchParams(window.location.search).get('session_id');
}

function cleanUrl(hash = '#/home') {
  window.history.replaceState(null, '', `${window.location.pathname}${hash}`);
}

export function AccessProvider({ children }: { children: React.ReactNode }) {
  const [pass, setPass] = useState<AccessPass | null>(readPass);
  const [pendingSession, setPendingSession] = useState<string | null>(sessionIdFromUrl);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [justPurchased, setJustPurchased] = useState(false);
  const [owned, setOwned] = useState<OwnedProduct[]>(readOwned);
  const [justEnrolled, setJustEnrolled] = useState<OwnedProduct | null>(null);

  const addOwned = useCallback((items: { product: string; token: string; code: string }[]) => {
    if (!items.length) return;
    setOwned((prev) => {
      const next = [...prev.filter((p) => !items.some((i) => i.product === p.product)), ...items.map((i) => ({ ...i, addedAt: new Date().toISOString() }))];
      writeOwned(next);
      return next;
    });
  }, []);
  const [attempt, setAttempt] = useState(0);

  const grant = useCallback((p: Omit<AccessPass, 'verifiedAt'>, opts?: { purchased?: boolean }) => {
    const full = { ...p, verifiedAt: new Date().toISOString() };
    writePass(full);
    setPass(full);
    if (opts?.purchased) setJustPurchased(true);
  }, []);

  const revoke = useCallback(() => {
    writePass(null);
    setPass(null);
  }, []);

  // Returning from Stripe Checkout: confirm the purchase with the server.
  useEffect(() => {
    if (!pendingSession) return;
    let cancelled = false;
    setConfirmError(null);
    api
      .verify(pendingSession)
      .then((r) => {
        if (cancelled) return;
        if (r.product && r.product !== 'lawaid-ai') {
          const item = { product: r.product, token: r.token, code: r.code };
          addOwned([item]);
          setJustEnrolled({ ...item, addedAt: new Date().toISOString() });
        } else {
          grant({ token: r.token, code: r.code, email: r.email, amount: r.amount }, { purchased: true });
        }
        setPendingSession(null);
        cleanUrl();
      })
      .catch((e) => {
        if (cancelled) return;
        // Payment may still be settling — retry a few times before showing an error.
        if ((e.code === 'unpaid' || e.offline) && attempt < 5) setTimeout(() => setAttempt((a) => a + 1), 2000);
        else setConfirmError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [pendingSession, attempt, grant, addOwned]);

  // Check an existing pass with the server (cheap signature check). Offline = keep access.
  useEffect(() => {
    if (!pass || pendingSession) return;
    api.check(pass.token).catch((e) => {
      if (e.status === 401) revoke();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep other open tabs in sync.
  useEffect(() => {
    const on = (e: StorageEvent) => {
      if (e.key === ACCESS_KEY) setPass(readPass());
      if (e.key === OWNED_KEY) setOwned(readOwned());
    };
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, []);

  const status: Status = pendingSession ? 'confirming' : pass ? 'unlocked' : 'locked';

  return (
    <AccessContext.Provider
      value={{
        status,
        pass,
        justPurchased,
        justEnrolled,
        owned,
        owns: (product: string) => product === 'lawaid-ai' ? !!pass : owned.some((o) => o.product === product),
        addOwned,
        dismissEnrolled: () => setJustEnrolled(null),
        confirmError,
        grant,
        revoke,
        dismissPurchased: () => setJustPurchased(false),
        retryConfirm: () => {
          if (!pendingSession) {
            cleanUrl('');
            return;
          }
          setConfirmError(null);
          setAttempt((a) => a + 1);
        },
      }}
    >
      {children}
    </AccessContext.Provider>
  );
}

export function useAccess() {
  const ctx = useContext(AccessContext);
  if (!ctx) throw new Error('useAccess must be used inside AccessProvider');
  return ctx;
}

export const cancelledCheckout = () => new URLSearchParams(window.location.search).get('checkout') === 'cancelled';
export const cancelledEnrollment = () => new URLSearchParams(window.location.search).get('enroll') === 'cancelled';
export { cleanUrl };
