"use client";
import { BFF_DEV } from "@/lib/config";
import { calculationLabel, testsCalculationHistory, testsRetryCalculation } from "@/lib/bff/tests-admin";
import { useContextGuard } from "@/lib/bff/use-context-guard";

import { useAdminSectionAccess } from "@/components/admin/admin-section-access";

import {
  AdminAnswerItemsList,
  reviewItemsToRows,
} from "@/components/admin/tests/admin-answer-items-list";
import { MonitoringDetails, MonitoringRow, MonitoringTable } from "./test-monitoring-table";
import styles from "@/components/admin/tests/admin-tests.module.css";
import { Button } from "@/components/ui/button";
import {
  deleteAdminSession,
  fetchAdminSessionDetail,
  fetchAdminTestSessions,
} from "@/lib/admin/admin-tests-monitoring-api";
import type {
  AdminSessionDetailResponse,
  AdminTestSessionListItem,
} from "@/lib/admin/admin-tests-monitoring-types";
import { formatAdminTestDate } from "@/lib/admin/admin-tests-utils";
import { OptionSelect, type OptionSelectItem } from "@/components/ui/option-select";
import { CircleAlert, CircleCheck, Clock3, ListFilter, LoaderCircle, RefreshCw } from "lucide-react";
import ui from "./test-monitoring-table.module.css";
import { fetchTestSessionReview } from "@/lib/student/test-review-api";
import type { TestSessionReview } from "@/lib/student/test-review-types";
import { useAdminPage } from "@/lib/hooks/use-admin-page";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useCallback, useEffect, useRef, useState } from "react";

interface AdminTestSessionsPanelProps {
  testId: string;
  onStatsChange?: () => void;
}

function isCalculating(status: unknown) {
  return status === "queued" || status === "processing" || status === "retrying";
}

export function AdminTestSessionsPanel({ testId, onStatsChange }: AdminTestSessionsPanelProps) {
  const detailGeneration=useRef(0);
  const selectedSession = useRef<AdminTestSessionListItem | null>(null);
  const { canEdit: canEditResults } = useAdminSectionAccess("test-results");
  const [calculationStatus,setCalculationStatus] = useState("");
  const [calculationHistory,setCalculationHistory] = useState<Awaited<ReturnType<typeof testsCalculationHistory>>>([]);
  const [mutating,setMutating] = useState(false);
  useContextGuard(mutating);
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [detail, setDetail] = useState<AdminSessionDetailResponse | null>(null);
  const [review, setReview] = useState<TestSessionReview | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);

  const read = useCallback(async (page: number, signal: AbortSignal) => {
    const res = await fetchAdminTestSessions(testId, {
      page, search: debouncedSearch, calculationStatus, signal,
    });
    return { items: res.sessions, pagination: res.pagination };
  }, [testId, debouncedSearch, calculationStatus]);
  const { items: sessions, page, pagination, setPage, loading, error, load } =
    useAdminPage(JSON.stringify([testId, debouncedSearch, calculationStatus]), read);

  useEffect(() => () => { detailGeneration.current++; }, []);

  const openDetail = useCallback(async (row: AdminTestSessionListItem) => {
    const { sessionId } = row;
    selectedSession.current = row;
    setCalculationHistory([]);
    const generation=++detailGeneration.current;
    setDetailLoading(true);
    setActiveSessionId(sessionId);
    setDetail(null);
    setReview(null);
    try {
      const adminDetail = await fetchAdminSessionDetail(sessionId, row);
      if(generation!==detailGeneration.current)return;
      setDetail(adminDetail);
      if(!BFF_DEV || adminDetail.session.calculationStatus==="ready") {
        const reviewRes=await fetchTestSessionReview(sessionId);
        if(generation!==detailGeneration.current)return;
        if(reviewRes.success && reviewRes.review)setReview(reviewRes.review);
      }
      if(BFF_DEV){const history=await testsCalculationHistory(sessionId);if(generation===detailGeneration.current)setCalculationHistory(history);}
    } catch (err) {
      if(generation!==detailGeneration.current)return;
      window.alert(
        err instanceof Error ? err.message : "Не удалось загрузить сдачу",
      );
      setActiveSessionId(null);
    } finally {
      if(generation===detailGeneration.current)setDetailLoading(false);
    }
  },[]);

  useEffect(() => {
    if (!BFF_DEV || loading || error || mutating || detailLoading) return;
    const trackingDetail = isCalculating(detail?.session.calculationStatus);
    if (!trackingDetail && !sessions.some(row => isCalculating(row.calculationStatus))) return;
    const timer = window.setTimeout(async () => {
      const selected = selectedSession.current;
      const fresh = await load(true);
      if (!fresh || !trackingDetail || !selected || selectedSession.current !== selected) return;
      const updated = fresh.items.find(row => row.sessionId === selected.sessionId);
      // A completed calculation may leave the filtered page. Never reload a
      // finished review simply because another row is still being graded.
      if (!updated || updated.calculationStatus !== detail?.session.calculationStatus ||
          updated.revision !== detail?.session.revision) {
        await openDetail(updated ?? selected);
      }
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [sessions, loading, error, mutating, load, detail, detailLoading, openDetail]);

  const closeDetail = () => {
    detailGeneration.current++;selectedSession.current=null;
    setCalculationHistory([]);
    setDetailLoading(false);
    setDetail(null);
    setReview(null);
    setActiveSessionId(null);
  };

  const handleDelete = async (sessionId: string, row: { attemptId?: string; revision?: number }) => {
    if (!window.confirm(BFF_DEV ? "Сбросить сдачу? Студент сможет пройти тест заново." : "Удалить сдачу? Студент сможет пройти тест заново.")) {
      return;
    }
    setMutating(true);
    try {
      await deleteAdminSession(sessionId, row);
      if (activeSessionId === sessionId) {
        closeDetail();
      }
      onStatsChange?.();
      await load();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Ошибка удаления");
    } finally {setMutating(false);}
  };

  const retryCalculation = async () => {
    const selected = selectedSession.current;
    if(!activeSessionId || !selected || !detail || !window.confirm("Поставить сдачу на повторную проверку?")) return;
    setMutating(true);
    try {
      await testsRetryCalculation(activeSessionId, Number(detail.session.revision));
      onStatsChange?.();
      await load();
      if (selected === selectedSession.current) await openDetail(selected);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Не удалось повторить проверку");
    } finally {
      setMutating(false);
    }
  };

  const statusOptions: OptionSelectItem<string>[] = [
    { value: "", label: "Все статусы", icon: ListFilter },
    { value: "queued", label: calculationLabel("queued"), icon: Clock3, tone: "warning" },
    { value: "processing", label: calculationLabel("processing"), icon: LoaderCircle, tone: "info" },
    { value: "retrying", label: calculationLabel("retrying"), icon: RefreshCw, tone: "warning" },
    { value: "ready", label: calculationLabel("ready"), icon: CircleCheck, tone: "success" },
    { value: "failed", label: calculationLabel("failed"), icon: CircleAlert, tone: "accent" },
  ];

  const reviewRows = review ? reviewItemsToRows(review.items) : [];

  return (
    <div className={styles.panel}>
      <MonitoringTable
        kind="sessions"
        search={searchInput}
        onSearch={setSearchInput}
        onRefresh={() => { void load(); onStatsChange?.(); }}
        loading={loading}
        error={error}
        page={page}
        pagination={pagination}
        onPageChange={setPage}
        filter={BFF_DEV && (
          <OptionSelect<string> label="Статус проверки" className={ui.filter}
            value={calculationStatus} options={statusOptions} onChange={setCalculationStatus} />
        )}
      >
        {sessions.map(row => (
          <MonitoringRow
            key={row.sessionId}
            student={row}
            score={row.score}
            status={BFF_DEV ? { label: calculationLabel(row.calculationStatus), code: row.calculationStatus } : undefined}
            answered={row.answersCount}
            total={row.totalQuestions}
            date={row.completedAt}
            active={activeSessionId === row.sessionId}
            mutating={mutating}
            onDetails={() => void openDetail(row)}
            onRemove={canEditResults ? () => void handleDelete(row.sessionId, row) : undefined}
            reset={BFF_DEV}
          />
        ))}
      </MonitoringTable>

      {(detailLoading || detail) && (
        <MonitoringDetails loading={detailLoading} name={detail?.studentFullName} onClose={closeDetail}>
          {detail && (
            <>
              <p className={styles.panelHint}>
                {BFF_DEV && detail.session.calculationStatus !== "ready" ? (
                  calculationLabel(String(detail.session.calculationStatus))
                ) : (
                  <>
                    Итог {review?.score ?? (detail.session as { score?: number }).score ?? "—"}% ·{" "}
                    {formatAdminTestDate(review?.completedAt ?? (detail.session as { completedAt?: string }).completedAt)}
                  </>
                )}
              </p>
              <dl className={styles.detailStatsRow}>
                {typeof detail.session.issued_question_count === "number" && (
                  <div className={styles.detailStat}>
                    <span className={styles.detailStatLabel}>Выдано вопросов</span>
                    <strong>{detail.session.issued_question_count}</strong>
                  </div>
                )}
                <div className={styles.detailStat}>
                  <span className={styles.detailStatLabel}>Точность</span>
                  <strong>
                    {(detail.stats as { accuracy?: number } | null)?.accuracy != null
                      ? `${(detail.stats as { accuracy: number }).accuracy}%`
                      : "—"}
                  </strong>
                </div>
                <div className={styles.detailStat}>
                  <span className={styles.detailStatLabel}>Время</span>
                  <strong>
                    {(detail.session as { timeSpentMinutes?: number })
                      .timeSpentMinutes != null
                      ? `${(detail.session as { timeSpentMinutes: number }).timeSpentMinutes} мин`
                      : "—"}
                  </strong>
                </div>
                <div className={styles.detailStat}>
                  <span className={styles.detailStatLabel}>Верных</span>
                  <strong>
                    {review
                      ? `${review.items.filter((i) => i.isCorrect).length} / ${review.items.length}`
                      : "—"}
                  </strong>
                </div>
              </dl>

              {BFF_DEV && detail.session.calculationStatus!=="ready" ? <p className={styles.panelHint}>Сдача принята. Итог и разбор появятся после завершения проверки.</p> : null}
              {BFF_DEV && calculationHistory.length>0 ? <details><summary>История расчётов</summary><table className={styles.dataTable}><thead><tr><th>Ревизия</th><th>Балл</th><th>Время</th></tr></thead><tbody>{calculationHistory.map(c=><tr key={c.calculation_revision}><td>{c.calculation_revision}</td><td>{c.score}% · {c.earned_points}/{c.max_points}</td><td>{formatAdminTestDate(c.calculated_at)}</td></tr>)}</tbody></table></details> : null}
              <h4 className={styles.detailSectionTitle}>Ответы по вопросам</h4>
              <AdminAnswerItemsList items={reviewRows} />

              <div className={styles.detailCardActions}>
                {BFF_DEV && canEditResults && detail.session.calculationStatus!=="ready" ? <Button size="sm" disabled={mutating} onClick={()=>void retryCalculation()}>Повторить проверку</Button> : null}
                {canEditResults ? <><Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => activeSessionId && handleDelete(activeSessionId, {
                    attemptId: typeof detail.session.attempt_id === "string" ? detail.session.attempt_id : undefined,
                    revision: typeof detail.session.revision === "number" ? detail.session.revision : undefined,
                  })}
                >
                  {BFF_DEV?"Сбросить сдачу":"Удалить сдачу"}
                </Button></> : null}
              </div>
            </>
          )}
        </MonitoringDetails>
      )}
    </div>
  );
}
