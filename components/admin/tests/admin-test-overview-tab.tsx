"use client";

import { AdminTestForm } from "@/components/admin/tests/admin-test-form";
import styles from "@/components/admin/tests/admin-tests.module.css";
import summary from "./admin-test-overview-tab.module.css";
import type { AdminTestAnalytics } from "@/lib/admin/admin-tests-monitoring-types";
import type { AdminTestDetail, Direction } from "@/lib/admin/admin-tests-types";

interface AdminTestOverviewTabProps {
  showAnalytics: boolean;
  loading: boolean;
  analytics: AdminTestAnalytics | null;
  testDetail: AdminTestDetail | null;
  directions: Direction[];
  onBack: () => void;
  onReload: () => void;
}

function AverageScore({ value, loading }: { value?: number | null; loading: boolean }) {
  return (
    <div className={summary.average}>
      <dt>Средний балл</dt>
      <dd className={summary.ring}>
        <svg viewBox="0 0 88 88" aria-hidden>
          <circle cx="44" cy="44" r="40" />
          {!loading && value != null && value > 0 && (
            <circle cx="44" cy="44" r="40" pathLength="100" strokeDasharray={`${Math.min(value, 100)} 100`}
              transform="rotate(-90 44 44)" />
          )}
        </svg>
        {loading ? <span className={summary.placeholder} /> : value == null ? "—" : `${String(value).replace(".", ",")}%`}
      </dd>
    </div>
  );
}

function TestSummary({ loading, analytics }: Pick<AdminTestOverviewTabProps, "loading" | "analytics">) {
  if (!loading && !analytics) {
    return <p role="status" className={styles.panelHint}>Не удалось загрузить сводку</p>;
  }

  return (
    <section className={summary.summary} aria-label="Сводка теста" aria-busy={loading}>
      {loading && <span className={summary.visuallyHidden} role="status">Загрузка сводки…</span>}
      <dl className={summary.grid} aria-hidden={loading || undefined}>
        <div>
          <dt>Сдали тест</dt>
          <dd>{loading ? <span className={summary.placeholder} /> : analytics?.sessionsCompleted}</dd>
        </div>
        <div>
          <dt>Сейчас в тесте</dt>
          <dd>
            {loading ? <span className={summary.placeholder} /> : analytics?.attemptsActive}
            <span className={summary.detail}>
              {loading ? <span className={summary.placeholder} /> : (
                <>
                  <span>В процессе {analytics?.attemptsInProgress}</span>
                  <span>Истекло {analytics?.attemptsExpired}</span>
                </>
              )}
            </span>
          </dd>
        </div>
        {(loading || analytics?.calculationsQueued !== undefined) && (
          <div>
            <dt>Проверка ответов</dt>
            <dd>
              {loading ? <span className={summary.placeholder} /> : analytics?.calculationsQueued}
              <span className={summary.detail} data-warning={Boolean(analytics?.calculationsFailed)}>
                {loading ? <span className={summary.placeholder} /> : analytics?.calculationsFailed ? `Ошибок ${analytics.calculationsFailed}` : "Ошибок нет"}
              </span>
            </dd>
          </div>
        )}
        <AverageScore loading={loading} value={analytics?.averageScore} />
      </dl>
    </section>
  );
}

export function AdminTestOverviewTab({
  showAnalytics,
  loading,
  analytics,
  testDetail,
  directions,
  onBack,
  onReload,
}: AdminTestOverviewTabProps) {
  return (
    <div className={summary.overview}>
      {showAnalytics && <TestSummary loading={loading} analytics={analytics} />}

      {testDetail?.multitest ? (
        <section className={styles.overviewQuestions}>
          <h2 className={styles.overviewSectionTitle}>{testDetail.multitest.mode === "complex" ? "Комплексный мультитест" : "Мультитест по направлению"}</h2>
          <p>{testDetail.direction} · {testDetail.multitest.sources.reduce((n, source) => n + source.count, 0)} вопросов · {testDetail.timeLimitMinutes} мин</p>
          <p>{testDetail.description}</p>
        </section>
      ) : testDetail ? (
        <section className={styles.overviewQuestions}>
          <div className={summary.contentTitle}>
            <h2 className={styles.overviewSectionTitle}>Содержание теста</h2>
            <p className={styles.panelHint}>
              {testDetail.questions?.length ?? 0} вопросов · лимит{" "}
              {testDetail.timeLimitMinutes ?? "—"} мин
            </p>
          </div>
          <AdminTestForm
            mode="view"
            directions={directions}
            editingTest={testDetail}
            embedded
            onBack={onBack}
            onSaved={onReload}
          />
        </section>
      ) : null}
    </div>
  );
}
