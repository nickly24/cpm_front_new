"use client";

import { AdminListPaginationBar } from "@/components/admin/tests/admin-list-pagination";
import styles from "@/components/admin/tests/admin-tests.module.css";
import { LoadingState } from "@/components/ui/loading-state";
import { fetchAdminHomeworkStudents } from "@/lib/admin/admin-homework-api";
import { toUiPagination } from "@/lib/admin/admin-homework-utils";
import { useAdminPage } from "@/lib/hooks/use-admin-page";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useCallback, useState } from "react";

interface AdminHomeworkStudentsPanelProps {
  homeworkId: number;
}

export function AdminHomeworkStudentsPanel({
  homeworkId,
}: AdminHomeworkStudentsPanelProps) {
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const read = useCallback(async (page: number, signal: AbortSignal) => {
    const res = await fetchAdminHomeworkStudents(homeworkId, {
      page,
      limit: 10,
      search: debouncedSearch,
      status: statusFilter,
    }, signal);
    if (!res.status || !Array.isArray(res.res)) throw new Error(res.error || "Ошибка загрузки");
    return { items: res.res, pagination: toUiPagination(res.pagination) };
  }, [homeworkId, debouncedSearch, statusFilter]);

  const { items: rows, setPage, pagination, loading, error, load } = useAdminPage(
    JSON.stringify([homeworkId, debouncedSearch, statusFilter]),
    read,
  );

  return (
    <div className={styles.panel}>
      <div className={styles.panelToolbar}>
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Поиск по ФИО…"
          aria-label="Поиск студентов по ФИО"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <select
          className={styles.filterSelect}
          aria-label="Статус задания"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">Все статусы</option>
          <option value="submitted">Сдано</option>
          <option value="in_progress">В процессе</option>
          <option value="overdue">Просрочено</option>
        </select>
        <button type="button" className={styles.actionBtn} onClick={() => void load()}>
          Обновить
        </button>
      </div>

      {loading ? (
        <LoadingState label="Загрузка студентов…" variant="panel" />
      ) : error ? (
        <p role="alert" className={styles.panelHint}>{error}</p>
      ) : rows.length === 0 ? (
        <p className={styles.panelHint}>Студенты не найдены</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.dataTable}>
            <thead>
              <tr>
                <th>Студент</th>
                <th>Группа</th>
                <th>Статус</th>
                <th>Балл</th>
                <th>Дата сдачи</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.student_id}>
                  <td>{row.student_name}</td>
                  <td>{row.group_name ?? "—"}</td>
                  <td>{row.status_text ?? "—"}</td>
                  <td>
                    {row.status === 1 && row.result != null
                      ? row.result
                      : "—"}
                  </td>
                  <td>
                    {row.date_pass
                      ? String(row.date_pass).slice(0, 10)
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminListPaginationBar
        pagination={pagination}
        onPageChange={setPage}
      />
    </div>
  );
}
