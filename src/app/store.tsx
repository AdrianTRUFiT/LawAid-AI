import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Action, normalizeData, reducer } from './logic';
import { AppData, Case, CollectionKey, EntityOf } from './types';
import { uid } from './utils';
import { fileStore } from './fileStore';

export const STORAGE_KEY = 'lawaid.data.v1';

function load(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return normalizeData(raw ? JSON.parse(raw) : null);
  } catch {
    return normalizeData(null);
  }
}

type NewEntity<K extends CollectionKey> = Omit<EntityOf<K>, 'id' | 'caseId' | 'createdAt'>;

interface StoreApi {
  data: AppData;
  activeCase: Case | null;
  dispatch: React.Dispatch<Action>;
  createCase: (c: Omit<Case, 'id' | 'createdAt'>) => Case;
  add: <K extends CollectionKey>(key: K, item: NewEntity<K>) => EntityOf<K>;
  update: <K extends CollectionKey>(key: K, id: string, patch: Partial<EntityOf<K>>) => void;
  remove: (key: CollectionKey, id: string) => void;
  saveError: string | null;
}

const StoreContext = createContext<StoreApi | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, dispatch] = useReducer(reducer, undefined, load);
  const [saveError, setSaveError] = useState<string | null>(null);
  const skipNextSave = useRef(false);

  // Persist on every change.
  useEffect(() => {
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      setSaveError(null);
    } catch {
      setSaveError('Your latest change could not be saved because this device is out of storage space. Export a backup from Settings.');
    }
  }, [data]);

  // Keep multiple open tabs in sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      skipNextSave.current = true;
      dispatch({ type: 'replaceAll', data: normalizeData(e.newValue ? JSON.parse(e.newValue) : null) });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const activeCase = useMemo(() => data.cases.find((c) => c.id === data.activeCaseId) ?? null, [data.cases, data.activeCaseId]);
  const activeCaseId = activeCase?.id ?? null;

  const createCase = useCallback((c: Omit<Case, 'id' | 'createdAt'>) => {
    const full: Case = { ...c, id: uid(), createdAt: new Date().toISOString() };
    dispatch({ type: 'createCase', case: full });
    return full;
  }, []);

  const add = useCallback(
    <K extends CollectionKey>(key: K, item: NewEntity<K>): EntityOf<K> => {
      if (!activeCaseId) throw new Error('No active case');
      const full = { ...item, id: uid(), caseId: activeCaseId, createdAt: new Date().toISOString() } as unknown as EntityOf<K>;
      dispatch({ type: 'add', key, item: full });
      return full;
    },
    [activeCaseId],
  );

  const update = useCallback(<K extends CollectionKey>(key: K, id: string, patch: Partial<EntityOf<K>>) => {
    dispatch({ type: 'update', key, id, patch });
  }, []);

  const remove = useCallback((key: CollectionKey, id: string) => {
    if (key === 'documents') fileStore.remove(id).catch(() => undefined);
    dispatch({ type: 'remove', key, id });
  }, []);

  const api = useMemo(
    () => ({ data, activeCase, dispatch, createCase, add, update, remove, saveError }),
    [data, activeCase, createCase, add, update, remove, saveError],
  );

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

// ---------------- Toasts ----------------

interface Toast {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
  action?: { label: string; onClick: () => void };
}

const ToastContext = createContext<(t: Omit<Toast, 'id'>) => void>(() => undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, 'id'>) => {
    const id = uid();
    setToasts((prev) => [...prev.slice(-2), { ...t, id }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), t.action ? 7000 : 3500);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-6 left-1/2 -translate-x-1/2 z-[70] flex flex-col gap-2 w-[min(92vw,420px)] no-print" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm shadow-lg ${
              t.tone === 'error' ? 'bg-red-700 text-white' : 'bg-ink text-white'
            }`}
          >
            <span>{t.message}</span>
            {t.action && (
              <button
                className="font-semibold underline underline-offset-2 shrink-0"
                onClick={() => {
                  t.action!.onClick();
                  setToasts((prev) => prev.filter((x) => x.id !== t.id));
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
