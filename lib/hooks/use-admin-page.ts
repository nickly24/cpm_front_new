"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminListPagination } from "@/lib/admin/admin-tests-monitoring-types";

type Page<T> = { items: T[]; pagination: AdminListPagination };
type Reader<T> = (page: number, signal: AbortSignal) => Promise<Page<T>>;
const empty: AdminListPagination = {
  page: 1, limit: 10, total: 0, totalPages: 1, hasNext: false, hasPrev: false,
};

/** The caller memoizes read and includes all filters and the owner ID in filterKey. */
export function useAdminPage<T>(filterKey: string, read: Reader<T>) {
  const [previousKey, setPreviousKey] = useState(filterKey);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<T[]>([]);
  const [pagination, setPagination] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const current = useRef<AbortController | null>(null);
  const selection = useRef<{ page: number; read: Reader<T> } | null>(null);

  // Reset before committing effects, so a filter change on page 20 sends
  // only the request for page 1.
  if (previousKey !== filterKey) {
    setPreviousKey(filterKey);
    setPage(1);
  }

  const load = useCallback(async (background = false) => {
    // A mutation may finish after the filter changed or the panel closed.
    if (!selection.current) return;
    const { page, read } = selection.current;
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    if (!background) setLoading(true);
    setError(null);
    try {
      const result = await read(page, signal);
      if (signal.aborted) return;
      if (page > result.pagination.totalPages) {
        // A deletion or a finished attempt can remove the last page.
        setPage(Math.max(1, result.pagination.totalPages));
        return;
      }
      setItems(result.items);
      setPagination(result.pagination);
      return result;
    } catch (err) {
      if (signal.aborted) return;
      setItems([]);
      setPagination(empty);
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    selection.current = { page, read };
    let active = true;
    // React may immediately dispose the first mount in development.
    queueMicrotask(() => { if (active) void load(); });
    return () => {
      active = false;
      selection.current = null;
      current.current?.abort();
    };
  }, [load, page, read]);

  return { items, setItems, page, setPage, pagination, loading, error, load };
}
