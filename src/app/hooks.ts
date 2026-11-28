import { useEffect } from 'react';
import { useLocation } from './router';

/** When navigated with ?focus=<id>, scroll to and briefly highlight `#item-<id>`. */
export function useFocusFromRoute(ready = true) {
  const { params } = useLocation();
  const id = params.get('focus');
  useEffect(() => {
    if (!id || !ready) return;
    const t = setTimeout(() => {
      const el = document.getElementById(`item-${id}`);
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ring-2', 'ring-accent', 'ring-offset-2');
      setTimeout(() => el.classList.remove('ring-2', 'ring-accent', 'ring-offset-2'), 2200);
    }, 60);
    return () => clearTimeout(t);
  }, [id, ready]);
}
