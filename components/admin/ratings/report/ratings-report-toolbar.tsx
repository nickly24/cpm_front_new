"use client";

import { AdminAppearance } from "@/components/layout/admin-appearance";
import { ratingFreshnessMessage, type RatingFreshness } from "@/lib/ratings/freshness";
import styles from "./ratings-report.module.css";
import {
  ArrowLeft, CalendarDays, CircleCheck, Clock3, Columns3, FileSpreadsheet, Info, RefreshCw, Users,
} from "lucide-react";

interface RatingsReportToolbarProps {
  onBack: () => void;
  periodLabel: string;
  fileName: string;
  rowCountLabel: string;
  studentTotal?: number;
  freshness?: RatingFreshness;
  checking?: boolean;
  columnCountLabel: string;
  title?: string;
  onExport: () => void;
  onRefresh: () => void;
  exporting?: boolean;
  refreshing?: boolean;
}

export function RatingsReportToolbar({
  onBack,
  periodLabel,
  fileName,
  rowCountLabel,
  studentTotal,
  freshness,
  checking,
  columnCountLabel,
  title = "Отчёт по рейтингу",
  onExport,
  onRefresh,
  exporting = false,
  refreshing = false,
}: RatingsReportToolbarProps) {
  const message = checking ? "Проверяем актуальность рейтинга…" :
    !freshness?.activeJobId && freshness?.reason === "source_changed" ? "Исходные данные изменились. Показана сохранённая версия рейтинга. Требуется пересчёт." :
    ratingFreshnessMessage(freshness) ?? (freshness ? "Рейтинг актуален" : null);
  const exclusions = [
    freshness?.examsMode === "dev_empty" && "Экзамены исключены из расчёта",
    freshness?.externalTestsMode === "dev_internal_only" && "Внешние тесты исключены из расчёта",
  ].filter(Boolean);
  const status = [message, ...exclusions].filter(Boolean).join(" · ");
  const pending = checking || Boolean(freshness?.activeJobId);
  const warning = freshness?.isStale || exclusions.length > 0;
  const StatusIcon = pending ? Clock3 : warning ? Info : CircleCheck;
  const badge = checking ? "Проверяем…" : freshness?.activeJobId ? "Идёт пересчёт"
    : freshness?.reason === "source_unavailable" ? "Статус неизвестен"
    : freshness?.reason === "never_calculated" ? "Нет расчёта"
    : freshness?.isStale ? "Нужен пересчёт"
    : exclusions.length ? "Есть исключения" : "Актуально";

  return (
    <header className={styles.toolbar} aria-label="Панель отчёта рейтинга">
      <button type="button" className={styles.iconButton} onClick={onBack} aria-label="Назад" title="Назад">
        <ArrowLeft size={20} aria-hidden />
      </button>
      <h1 title={title}>{title}</h1>
      {status && (
        <div className={styles.freshness} role="status" tabIndex={0}
          data-state={pending ? "pending" : warning ? "warning" : "fresh"}>
          <StatusIcon size={15} aria-hidden />
          <span aria-hidden>{badge}</span>
          <span className={styles.statusDetail}>{status}</span>
        </div>
      )}
      <div className={styles.metadata}>
        <span title={periodLabel}><CalendarDays size={15} aria-hidden /><time>{periodLabel}</time></span>
        <span>
          <Users size={15} aria-hidden /><span>Ученики</span>
          <strong>{rowCountLabel}</strong>
          {studentTotal !== undefined && String(studentTotal) !== rowCountLabel && <> из {studentTotal}</>}
        </span>
        <span><Columns3 size={15} aria-hidden /><span>Всего столбцов</span><strong>{columnCountLabel}</strong></span>
      </div>
      <div className={styles.appearance}><AdminAppearance /></div>
      <div className={styles.actions}>
        <button type="button" className={styles.iconButton} onClick={onRefresh} disabled={refreshing}
          aria-label="Обновить" title="Обновить" aria-busy={refreshing}>
          <RefreshCw size={17} aria-hidden />
        </button>
        <button type="button" className={styles.download} onClick={onExport} disabled={exporting}
          title={`Скачать ${fileName}`} aria-label="Excel" aria-busy={exporting}>
          <FileSpreadsheet size={18} aria-hidden />
          <span>{exporting ? "Экспорт…" : "Скачать Excel"}</span>
        </button>
      </div>
    </header>
  );
}
