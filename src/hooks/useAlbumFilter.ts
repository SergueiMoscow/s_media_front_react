import { useCallback, useMemo, useState } from 'react';

/** Элемент с живыми `note`/`tags` (AlbumItem / PublicAlbumItem). */
export interface FilterableItem {
  note: string | null;
  tags: string[];
}

export interface AlbumFilter<T extends FilterableItem> {
  query: string;
  setQuery: (value: string) => void;
  selectedTags: string[];
  toggleTag: (tag: string) => void;
  allTags: string[];
  filtered: T[];
}

/**
 * Клиент-сайдовый поиск по `note` и фильтр по тегам для элементов альбома.
 * Поиск — регистронезависимое вхождение подстроки в описание; теги — AND
 * (элемент должен содержать все выбранные). Пустой запрос и нет тегов — всё.
 */
export function useAlbumFilter<T extends FilterableItem>(items: T[]): AlbumFilter<T> {
  const [query, setQuery] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      for (const tag of item.tags) {
        if (tag) set.add(tag);
      }
    }
    return Array.from(set);
  }, [items]);

  const toggleTag = useCallback((tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q && selectedTags.length === 0) return items;
    return items.filter((item) => {
      const noteMatch = (item.note ?? '').toLowerCase().includes(q);
      const tagsMatch =
        selectedTags.length === 0 || selectedTags.every((tag) => item.tags.includes(tag));
      return noteMatch && tagsMatch;
    });
  }, [items, query, selectedTags]);

  return { query, setQuery, selectedTags, toggleTag, allTags, filtered };
}
