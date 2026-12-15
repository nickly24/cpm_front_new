"use client";

import { BFF_DEV } from "@/lib/config";
import { useContextGuard } from "@/lib/bff/use-context-guard";
import { hasPendingRatingCommands } from "@/lib/bff/ratings-shared";
import { EditOnly } from "@/components/admin/admin-section-access";

import { AdminRatingDetailsView } from "@/components/admin/ratings/admin-rating-details-view";
import { useAdminRatingFeed } from "@/lib/ratings/use-admin-rating-feed";
import { AdminRatingJobsTab } from "@/components/admin/ratings/admin-rating-jobs-tab";
import { AdminRatingRecalcPanel } from "@/components/admin/ratings/admin-rating-recalc-panel";
import { RatingsReportWorkspace } from "@/components/admin/ratings/report/ratings-report-workspace";
import ratingStyles from "@/components/admin/ratings/admin-ratings.module.css";
import styles from "@/components/admin/tests/admin-tests.module.css";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/ui/loading-state";
import { canAccessSection } from "@/lib/auth/admin-access";
import { useAuth } from "@/contexts/AuthContext";
import {
  pendingRatingCommand,
  startRatingRecalc,
} from "@/lib/admin/admin-ratings-api";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useCabinetChrome } from "@/contexts/cabinet-chrome-context";
import { ArrowLeft, Calculator, History, TableProperties } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

function placeClass(place: number): string {
  if (place === 1) return ratingStyles.place1;
  if (place === 2) return ratingStyles.place2;
  if (place === 3) return ratingStyles.place3;
  return ratingStyles.placeOther;
}

export function AdminRatingsSection() {
  const { user } = useAuth();
  const isAdmin = BFF_DEV
    ? user?.role === "admin" && user.organization_admin === true || user?.role === "staff_admin" && user.permissions?.ratings?.view === true && user.permissions?.ratings?.edit === true
    : canAccessSection(user, "ratings", "edit");

  const [showJobs, setShowJobs] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [showRecalc, setShowRecalc] = useState(false);
  const [jobsRefreshToken, setJobsRefreshToken] = useState(0);
  const [recalcBusy, setRecalcBusy] = useState(false);
  const [hasActiveJob, setHasActiveJob] = useState(false);
  const [, setCommandRefresh] = useState(0);
  const pendingStart = BFF_DEV ? pendingRatingCommand() : null;
  useContextGuard(BFF_DEV && (showRecalc || recalcBusy || hasPendingRatingCommands()));
  const onCommandsChange = useCallback(() => setCommandRefresh(v => v + 1), []);
  const [details, setDetails] = useState<{
    ratingId: number;
    version?: string;
    studentName?: string;
  } | null>(null);
  const [reportSelection, setReportSelection] = useState<{ version?: string } | null>(null);
  const showReport = reportSelection !== null;
  const { setImmersive } = useCabinetChrome();

  useEffect(() => {
    setImmersive(showReport);
    return () => setImmersive(false);
  }, [showReport, setImmersive]);

  const scope = `${user?.account_id}:${user?.organization_id}:${user?.division_id}`;
  const feed = useAdminRatingFeed(scope, "", debouncedSearch.trim());
  const { rows: ratings, loading, error, reload: loadRatings, loadingMore, moreError, total, loadMore } = feed;
  const loadMoreSentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = loadMoreSentinel.current;
    if (!target || details || showReport || showJobs || loading || loadingMore || moreError || ratings.length >= total || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) void loadMore();
    }, { rootMargin: "300px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, [details, showReport, showJobs, loading, loadingMore, moreError, total, loadMore, ratings.length]);

  const filtered = ratings;

  useEffect(() => {
    if (!hasActiveJob && jobsRefreshToken > 0) {
      const timer = window.setTimeout(loadRatings, 0);
      return () => window.clearTimeout(timer);
    }
  }, [hasActiveJob, jobsRefreshToken, loadRatings]);

  const handleStartRecalc = async (payload: {
    date_from: string;
    date_to: string;
  }) => {
    setRecalcBusy(true);
    try {
      await startRatingRecalc(payload);
      setJobsRefreshToken((value) => value + 1);
      setShowJobs(true);
      setHasActiveJob(true);
    } finally {
      setRecalcBusy(false);
      onCommandsChange();
    }
  };

  if (reportSelection) {
    return <RatingsReportWorkspace version={reportSelection.version} onBack={() => setReportSelection(null)} />;
  }

  if (details) {
    return (
      <AdminRatingDetailsView
        ratingId={details.ratingId}
        version={details.version}
        studentName={details.studentName}
        onBack={() => setDetails(null)}
      />
    );
  }

  return (
    <div className={`${styles.page} ${ratingStyles.catalog}`}>
      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{showJobs ? "Журнал пересчётов" : "Рейтинг"}</h1>
          {!showJobs && (
            <p className={ratingStyles.pageSubtitle}>
              Таблица успеваемости и журнал фоновых пересчётов.
            </p>
          )}
        </div>
        <div className={ratingStyles.actions}>
          <Button
            type="button"
            variant="ghost"
            title={showJobs ? "К рейтингу" : "Журнал пересчётов"}
            onClick={() => setShowJobs(value => !value)}
          >
            {showJobs ? <ArrowLeft size={16} aria-hidden /> : <History size={16} aria-hidden />}
            {showJobs ? "К рейтингу" : "Журнал"}
            {!showJobs && hasActiveJob && <span className={ratingStyles.activeJob} aria-hidden />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setReportSelection({ version: feed.publication?.version_id })}
            disabled={!BFF_DEV && ratings.length === 0}
          >
            <TableProperties size={16} aria-hidden />
            Отчёт
          </Button>
          {isAdmin ? (
            <EditOnly><Button
              type="button"
              onClick={() => setShowRecalc(true)}
              disabled={(hasActiveJob && !pendingStart) || recalcBusy}
            >
              <Calculator size={16} aria-hidden />
              {pendingStart ? "Повторить запрос" : hasActiveJob ? "Пересчёт выполняется…" : "Пересчитать"}
            </Button></EditOnly>
          ) : null}
        </div>
      </header>

      {!showJobs ? (
        <>
          <input
            className={`${styles.searchInput} ${ratingStyles.search}`}
            placeholder="Поиск по имени, группе, классу…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          {loading ? <LoadingState label="Загрузка рейтинга…" variant="panel" /> : null}
          {error ? <p className={styles.errorText}>{error}</p> : null}

          {!loading && !error && filtered.length === 0 ? (
            <div className={ratingStyles.emptyState}>
              <p>
                {ratings.length === 0
                  ? "Рейтинг ещё не рассчитан. Запустите пересчёт — результат появится здесь."
                  : "Ничего не найдено по запросу."}
              </p>
              {isAdmin && ratings.length === 0 ? (
                <EditOnly><Button
                  type="button"
                  style={{ marginTop: 16 }}
                  onClick={() => setShowRecalc(true)}
                  disabled={hasActiveJob && !pendingStart}
                >
                  Запустить пересчёт
                </Button></EditOnly>
              ) : null}
            </div>
          ) : null}

          {!loading && filtered.length > 0 ? (
            <div className={`${styles.tableWrap} ${ratingStyles.results}`}>
              <table className={styles.dataTable}>
                <thead>
                  <tr>
                    <th>Место</th>
                    <th>Студент</th>
                    <th>Класс</th>
                    <th>Группа</th>
                    <th>ДЗ</th>
                    <th>Экзамены</th>
                    <th>Тесты</th>
                    <th>Итог</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <span className={`${ratingStyles.placeBadge} ${placeClass(row.place ?? ratings.indexOf(row) + 1)}`}>
                          {row.place ?? ratings.indexOf(row) + 1}
                        </span>
                      </td>
                      <td>
                        <strong>{row.student_name}</strong>
                      </td>
                      <td>{row.student_class ?? "—"}</td>
                      <td>{row.group_name ?? "—"}</td>
                      <td>{row.homework.toFixed(2)}</td>
                      <td>{row.exams.toFixed(2)}</td>
                      <td>{row.tests.toFixed(2)}</td>
                      <td>
                        <span className={ratingStyles.finalScore}>
                          {row.final.toFixed(2)}
                        </span>
                      </td>
                      <td>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() =>
                            setDetails({
                              ratingId: row.id,
                              version: row.version_id,
                              studentName: row.student_name,
                            })
                          }
                        >
                          Детали
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          {!loading && !error && ratings.length > 0 ? <div ref={loadMoreSentinel} style={{ padding: "16px 0" }}>
            <p className={ratingStyles.pageSubtitle}>Показано {ratings.length} из {total}</p>
            {moreError ? <p role="alert" className={styles.errorText}>{moreError}</p> : null}
            {ratings.length < total ? <Button type="button" variant="ghost" disabled={loadingMore} onClick={() => void loadMore()}>
              {loadingMore ? "Загружаем следующие строки…" : moreError ? "Повторить загрузку" : "Показать ещё"}
            </Button> : null}
          </div> : null}
        </>
      ) : null}
      <div hidden={!showJobs}>
        <AdminRatingJobsTab refreshToken={jobsRefreshToken} canEdit={isAdmin} onActiveChange={setHasActiveJob} onCommandsChange={onCommandsChange} onPublished={loadRatings} />
      </div>

      {showRecalc ? (
        <AdminRatingRecalcPanel
          onClose={() => setShowRecalc(false)}
          onStarted={() => {
            setJobsRefreshToken((value) => value + 1);
          }}
          onSubmit={handleStartRecalc}
          disabled={hasActiveJob && !pendingStart}
        />
      ) : null}
    </div>
  );
}
