"use client";
import { BFF_DEV } from "@/lib/config";
import { useContextGuard } from "@/lib/bff/use-context-guard";

import { useAdminSectionAccess } from "@/components/admin/admin-section-access";

import {
  AdminAnswerItemsList,
  attemptItemsToRows,
} from "@/components/admin/tests/admin-answer-items-list";
import { MonitoringDetails, MonitoringRow, MonitoringTable } from "./test-monitoring-table";
import styles from "@/components/admin/tests/admin-tests.module.css";
import { Button } from "@/components/ui/button";
import {
  deleteAdminAttempt,
  fetchAdminAttemptDetail,
  fetchAdminTestAttempts,
  forceSubmitAdminAttempt,
} from "@/lib/admin/admin-tests-monitoring-api";
import type {
  AdminAttemptDetailResponse,
  AdminTestAttemptListItem,
} from "@/lib/admin/admin-tests-monitoring-types";

import { useAdminPage } from "@/lib/hooks/use-admin-page";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useCallback, useEffect, useRef, useState } from "react";

interface AdminTestAttemptsPanelProps {
  testId: string;
  onStatsChange?: () => void;
}

function statusLabel(status: string) {
  if (status === "in_progress") return "В процессе";
  if (status === "expired" || status === "expired_pending_upload") return "Время вышло";
  if (status === "submitted") return "Отправлено";
  return status;
}

export function AdminTestAttemptsPanel({ testId, onStatsChange }: AdminTestAttemptsPanelProps) {
  const {canEdit:canEditResults} = useAdminSectionAccess("test-results");
  const [mutating,setMutating] = useState(false);
  useContextGuard(mutating);
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [detail, setDetail] = useState<AdminAttemptDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const read = useCallback(async (page: number, signal: AbortSignal) => {
    const res = await fetchAdminTestAttempts(testId, {
      page, search: debouncedSearch, status: "active", signal,
    });
    return { items: res.attempts, pagination: res.pagination };
  }, [testId, debouncedSearch]);
  const { items: attempts, page, pagination, setPage, loading, error, load } =
    useAdminPage(JSON.stringify([testId, debouncedSearch]), read);

  const detailGeneration = useRef(0);
  useEffect(() => () => { detailGeneration.current++; }, []);
  const closeDetail = () => {
    detailGeneration.current++;
    setDetail(null);
    setDetailLoading(false);
  };

  const openDetail = async (row: AdminTestAttemptListItem) => {
    const generation = ++detailGeneration.current;
    setDetailLoading(true);
    setDetail(null);
    try {
      const res = await fetchAdminAttemptDetail(row.attemptId, row);
      if (generation === detailGeneration.current) setDetail(res);
    } catch (err) {
      if (generation !== detailGeneration.current) return;
      window.alert(err instanceof Error ? err.message : "Не удалось загрузить попытку");
    } finally {
      if (generation === detailGeneration.current) setDetailLoading(false);
    }
  };

  const handleDelete = async (attemptId: string, revision?: number) => {
    if (
      !window.confirm(
        "Удалить попытку? Студент сможет начать тест заново (если нет финальной сдачи).",
      )
    ) {
      return;
    }
    setMutating(true);
    try {
      await deleteAdminAttempt(attemptId, revision);
      closeDetail();
      onStatsChange?.();
      await load();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Ошибка удаления");
    } finally {setMutating(false);}
  };

  const handleForceSubmit = async (attemptId: string) => {
    if (
      !window.confirm(
        "Принудительно завершить попытку? Будут засчитаны только ответы, которые уже есть на сервере. Локальная очередь студента с этого устройства не подтянется.",
      )
    ) {
      return;
    }

    setMutating(true);
    try {
      const result = await forceSubmitAdminAttempt(attemptId);
      if(BFF_DEV)window.alert(result.message || "Сдача принята в очередь проверки");
      closeDetail();
      onStatsChange?.();
      await load();
    } catch (err) {
      window.alert(
        err instanceof Error
          ? err.message
          : "Не удалось принудительно завершить попытку",
      );
    } finally {setMutating(false);}
  };

  return (
    <div className={styles.panel}>
      <MonitoringTable
        kind="attempts"
        search={searchInput}
        onSearch={setSearchInput}
        onRefresh={() => { void load(); onStatsChange?.(); }}
        loading={loading}
        error={error}
        page={page}
        pagination={pagination}
        onPageChange={setPage}
      >
        {attempts.map(row => (
          <MonitoringRow
            key={row.attemptId}
            student={row}
            seconds={row.timeExpired ? 0 : (row.remainingSeconds ?? 0)}
            status={{ label: statusLabel(row.status), code: row.status }}
            answered={row.answeredCount}
            total={row.totalQuestions}
            date={row.startedAt}
            active={detail?.attempt.attemptId === row.attemptId}
            mutating={mutating}
            onDetails={() => void openDetail(row)}
            onFinish={canEditResults ? () => void handleForceSubmit(row.attemptId) : undefined}
            onRemove={canEditResults ? () => void handleDelete(row.attemptId, row.revision) : undefined}
          />
        ))}
      </MonitoringTable>

      {(detailLoading || detail) && (
        <MonitoringDetails loading={detailLoading} name={detail?.studentFullName} onClose={closeDetail}>
          {detail && (
            <>
              <p className={styles.panelHint}>
                Отвечено:{" "}
                {String(
                  (detail.attempt as { answeredCount?: number }).answeredCount ?? "—",
                )}{" "}
                /{" "}
                {String(
                  (detail.attempt as { totalQuestions?: number }).totalQuestions ??
                    "—",
                )}
              </p>
              <h4 className={styles.detailSectionTitle}>Ответы по вопросам</h4>
              <AdminAnswerItemsList items={attemptItemsToRows(detail.items)} />
              <div className={styles.detailCardActions}>
                {canEditResults ? <><Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    handleForceSubmit(
                      String(
                        (detail.attempt as { attemptId?: string }).attemptId ?? "",
                      ),
                    )
                  }
                >
                  Завершить попытку
                </Button></> : null}
                {canEditResults ? <><Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    handleDelete(
                      String(detail.attempt.attemptId ?? ""),
                      typeof detail.attempt.revision === "number" ? detail.attempt.revision : undefined,
                    )
                  }
                >
                  Удалить попытку
                </Button></> : null}
              </div>
            </>
          )}
        </MonitoringDetails>
      )}
    </div>
  );
}
