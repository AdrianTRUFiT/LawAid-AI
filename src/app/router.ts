import { useEffect, useState } from 'react';

// Hash routing works on any static host (no server rewrites needed) and survives refresh.

export type Route =
  | 'home'
  | 'steady'
  | 'privacy'
  | 'dates'
  | 'todos'
  | 'lawyer'
  | 'documents'
  | 'costs'
  | 'journal'
  | 'contacts'
  | 'guide'
  | 'settings';

export const ROUTES: Route[] = ['home', 'steady', 'privacy', 'dates', 'todos', 'lawyer', 'documents', 'costs', 'journal', 'contacts', 'guide', 'settings'];

export interface Location {
  route: Route;
  params: URLSearchParams;
}

function parse(): Location {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const route = (ROUTES as string[]).includes(path) ? (path as Route) : 'home';
  return { route, params: new URLSearchParams(query) };
}

export function navigate(route: Route, params?: Record<string, string>) {
  const qs = params ? new URLSearchParams(params).toString() : '';
  const next = `#/${route}${qs ? `?${qs}` : ''}`;
  if (window.location.hash === next) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = next;
  }
}

export function useLocation(): Location {
  const [loc, setLoc] = useState(parse);
  useEffect(() => {
    const on = () => setLoc(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return loc;
}
