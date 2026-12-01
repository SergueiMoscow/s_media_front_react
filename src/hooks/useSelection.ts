import { useCallback, useMemo, useState } from 'react';

export interface SelectionApi<V> {
  map: Map<string, V>;
  size: number;
  values: V[];
  has: (key: string) => boolean;
  toggle: (key: string, value: V) => void;
  setMany: (entries: Array<[string, V]>) => void;
  clear: () => void;
}

/**
 * Выбор элементов в `Map<string, V>`. Не зависит от текущей страницы/пагинации —
 * выбранные элементы сохраняются при листании.
 */
export function useSelection<V>(): SelectionApi<V> {
  const [map, setMap] = useState<Map<string, V>>(() => new Map());

  const toggle = useCallback((key: string, value: V) => {
    setMap((prev) => {
      const next = new Map(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.set(key, value);
      }
      return next;
    });
  }, []);

  const setMany = useCallback((entries: Array<[string, V]>) => {
    setMap((prev) => {
      const next = new Map(prev);
      for (const [key, value] of entries) {
        next.set(key, value);
      }
      return next;
    });
  }, []);

  const clear = useCallback(() => setMap(new Map()), []);

  const has = useCallback((key: string) => map.has(key), [map]);

  const size = map.size;
  const values = useMemo(() => Array.from(map.values()), [map]);

  return { map, size, values, has, toggle, setMany, clear };
}
