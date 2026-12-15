"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import styles from "@/components/admin/tests/admin-tests.module.css";
import type { AdminListPagination } from "@/lib/admin/admin-tests-monitoring-types";

interface AdminListPaginationBarProps {
  pagination: AdminListPagination;
  compact?: boolean;
  onPageChange: (page: number) => void;
}

export function AdminListPaginationBar({
  pagination,
  compact,
  onPageChange,
}: AdminListPaginationBarProps) {
  if (pagination.totalPages <= 1) {
    return null;
  }

  const pages: number[] = [];
  const maxButtons = 7;
  let start = Math.max(1, pagination.page - 3);
  const end = Math.min(pagination.totalPages, start + maxButtons - 1);
  start = Math.max(1, end - maxButtons + 1);
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }

  return (
    <nav className={styles.tablePagination} aria-label="Страницы">
      <button
        type="button"
        className={styles.pageBtn}
        aria-label="← Назад"
        disabled={!pagination.hasPrev}
        onClick={() => onPageChange(pagination.page - 1)}
      >
        {compact ? <ChevronLeft size={18} aria-hidden /> : "← Назад"}
      </button>
      {pages.map((page) => (
        <button
          key={page}
          aria-current={pagination.page === page ? "page" : undefined}
          type="button"
          className={`${styles.pageNum} ${pagination.page === page ? styles.pageNumActive : ""}`}
          onClick={() => onPageChange(page)}
        >
          {page}
        </button>
      ))}
      <button
        type="button"
        className={styles.pageBtn}
        aria-label="Вперёд →"
        disabled={!pagination.hasNext}
        onClick={() => onPageChange(pagination.page + 1)}
      >
        {compact ? <ChevronRight size={18} aria-hidden /> : "Вперёд →"}
      </button>
      <span className={styles.paginationMeta}>
        {compact
          ? `${(pagination.page - 1) * pagination.limit + 1}–${Math.min(pagination.page * pagination.limit, pagination.total)} из ${pagination.total}`
          : `${pagination.total} записей`}
      </span>
    </nav>
  );
}
