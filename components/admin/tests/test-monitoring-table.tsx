"use client";

import { ChevronRight, CircleStop, RefreshCw, RotateCcw, Search, SearchX, Trash2, X } from "lucide-react";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { AdminListPagination, AdminTestStudentRef } from "@/lib/admin/admin-tests-monitoring-types";
import { formatAdminTestDate } from "@/lib/admin/admin-tests-utils";
import styles from "./admin-tests.module.css";
import { AdminListPaginationBar } from "./admin-list-pagination";
import ui from "./test-monitoring-table.module.css";

type MonitoringTableProps = {
  kind: "sessions" | "attempts";
  search: string;
  onSearch: (search: string) => void;
  filter?: ReactNode;
  onRefresh: () => void;
  loading: boolean;
  error: string | null;
  page: number;
  pagination: AdminListPagination;
  onPageChange: (page: number) => void;
  children: ReactNode[];
};

function LoadingRows({ count, withStatus }: { count: number; withStatus: boolean }) {
  return Array.from({ length: count }, (_, index) => (
    <tr key={index} aria-hidden className={ui.skeleton}>
      <td className={ui.student}><span className={ui.person}><i className={ui.avatar} /><i /></span></td>
      <td className={ui.value}><i /></td>
      {withStatus && <td className={ui.check}><i /></td>}
      <td className={ui.count}><i /></td>
      <td className={ui.date}><i /></td>
      <td className={ui.actions}><i /><i /></td>
    </tr>
  ));
}

export function MonitoringTable({
  kind, search, onSearch, filter, onRefresh, loading, error,
  page, pagination, onPageChange, children,
}: MonitoringTableProps) {
  const sessions = kind === "sessions";
  const withStatus = !sessions || Boolean(filter);
  const busy = loading || (!error && page !== pagination.page);
  const { limit, totalPages } = pagination;
  const empty = sessions ? "Сдач не найдено" : "Активных попыток нет";
  const table = useRef<HTMLTableElement>(null);
  const previous = useRef(page);

  useEffect(() => {
    if (page !== previous.current && table.current && table.current.getBoundingClientRect().top < 0) {
      // On small screens bring the first new student into view, keeping the footer pinned.
      table.current.scrollIntoView({ block: "start" });
    }
    previous.current = page;
  }, [page]);

  return (
    <section className={ui.panel} aria-label={sessions ? "Сдачи" : "Активные попытки"}>
      <div className={ui.tools}>
        <label className={ui.search}>
          <Search size={19} aria-hidden />
          <input type="search" aria-label="Поиск по имени студента" placeholder="Поиск по имени студента"
            value={search} onChange={event => onSearch(event.target.value)} />
        </label>
        {filter}
        <button type="button" className={ui.refresh} aria-label="Обновить" title="Обновить список и сводку"
          disabled={busy} onClick={onRefresh}>
          <RefreshCw size={17} aria-hidden />
        </button>
      </div>
      <span role="status" className={ui.hidden}>
        {busy ? (sessions ? "Загрузка сдач…" : "Загрузка попыток…") : !error && `Страница ${page} из ${totalPages}`}
      </span>
      {busy || children.length > 0 ? (
        <div className={ui.sheet} data-paged={totalPages > 1} style={{ "--page-size": limit } as CSSProperties}>
          <table ref={table} data-kind={kind} className={ui.table} aria-busy={busy} aria-label={sessions ? "Сдачи теста" : "Попытки в процессе"}>
            <thead>
              <tr>
                <th scope="col" className={ui.student}>Студент</th>
                <th scope="col" className={ui.value} aria-sort={sessions ? "descending" : undefined}>
                  {sessions ? <>Балл <span aria-hidden>↓</span></> : "Осталось"}
                </th>
                {withStatus && <th scope="col" className={ui.check}>{sessions ? "Проверка" : "Статус"}</th>}
                <th scope="col" className={ui.count}>{sessions ? "Ответов" : "Прогресс"}</th>
                <th scope="col" className={ui.date}>{sessions ? "Завершение" : "Старт"}</th>
                <th scope="col" className={ui.actions}>Действия</th>
              </tr>
            </thead>
            <tbody>
              {busy ? <LoadingRows count={limit} withStatus={withStatus} /> : children}
            </tbody>
          </table>
          {totalPages > 1 && (
            <div className={ui.footer}>
              <AdminListPaginationBar compact pagination={{
                ...pagination, page, hasPrev: page > 1, hasNext: page < totalPages,
              }} onPageChange={onPageChange} />
            </div>
          )}
        </div>
      ) : (
        <div className={ui.empty} role={error ? "alert" : "status"}>
          <SearchX size={28} aria-hidden />
          {error || (search.trim() ? "По вашему запросу ничего не найдено" : empty)}
        </div>
      )}
    </section>
  );
}

interface MonitoringRowProps {
  student: AdminTestStudentRef;
  score?: number | null;
  seconds?: number;
  status?: { label: string; code?: string };
  answered?: number;
  total?: number;
  date?: string | null;
  active?: boolean;
  mutating: boolean;
  onDetails: () => void;
  onFinish?: () => void;
  onRemove?: () => void;
  reset?: boolean;
}

export function MonitoringRow({
  student, score, seconds, status, answered, total, date, active,
  mutating, onDetails, onFinish, onRemove, reset,
}: MonitoringRowProps) {
  const name = student.studentFullName || `Аккаунт ${student.studentId}`;
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
  const [day, time] = formatAdminTestDate(date).split(/,\s*/);
  const removeLabel = reset ? "Сбросить" : "Удалить";
  const RemoveIcon = reset ? RotateCcw : Trash2;

  return (
    <tr data-active={active}>
      <td className={ui.student}>
        <span className={ui.person}>
          <span aria-hidden className={ui.avatar} data-tone={Number(student.studentId) % 5 || 0}>{initials}</span>
          <span className={ui.name} title={name}>{name}</span>
        </span>
      </td>
      <td className={ui.value}>
        {seconds != null ? (
          <span className={ui.remaining} data-expired={seconds === 0}>{seconds} сек</span>
        ) : score == null ? "—" : (
          <span className={ui.score}>
            {score}%
            <span className={ui.track} aria-hidden><span style={{ width: `${Math.min(100, Math.max(0, score))}%` }} /></span>
          </span>
        )}
      </td>
      {status && (
        <td className={ui.check}>
          <span className={ui.status} data-code={status.code}>{status.label}</span>
        </td>
      )}
      <td className={ui.count}>
        {answered == null ? "—" : total != null ? `${answered}/${total}` : answered}
      </td>
      <td className={ui.date}>{day} <span>{time}</span></td>
      <td className={ui.actions}>
        <div>
          <button type="button" onClick={onDetails} className={ui.detail}>Детали <ChevronRight size={15} aria-hidden /></button>
          {onFinish && (
            <button type="button" aria-label="Завершить" title="Завершить попытку" disabled={mutating} onClick={onFinish}>
              <CircleStop size={17} aria-hidden />
            </button>
          )}
          {onRemove && (
            <button type="button" aria-label={removeLabel} title={removeLabel} disabled={mutating} onClick={onRemove} className={ui.remove}>
              <RemoveIcon size={16} aria-hidden />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

interface MonitoringDetailsProps {
  loading: boolean;
  name?: string;
  onClose: () => void;
  children: ReactNode;
}

export function MonitoringDetails({ loading, name, onClose, children }: MonitoringDetailsProps) {
  const card = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (document.activeElement instanceof HTMLButtonElement) trigger.current = document.activeElement;
    card.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    // Once the answers arrive the short placeholder can grow far past the fold.
    if (document.activeElement === card.current) card.current?.scrollIntoView?.({ block: "start" });
  }, [loading]);

  return (
    <section ref={card} tabIndex={-1} className={ui.details} aria-label="Детали ответов" aria-busy={loading}>
      <header>
        <h3>{name || "Ответы студента"}</h3>
        <button type="button" aria-label="Закрыть" onClick={() => {
          onClose();
          trigger.current?.focus();
        }}><X size={18} aria-hidden /></button>
      </header>
      {loading ? (
        <div className={ui.detailPlaceholder} role="status">
          <span className={ui.hidden}>Загрузка ответов по вопросам…</span>
          <i /><i /><i />
        </div>
      ) : (
        <div className={styles.detailCard}>{children}</div>
      )}
    </section>
  );
}
