"use client";
import { BFF_DEV } from "@/lib/config";

import { EditOnly, useAdminSectionAccess } from "@/components/admin/admin-section-access";

import { AdminNavIcon } from "@/components/layout/admin-nav-icon";
import { AdminTestAttemptsPanel } from "@/components/admin/tests/admin-test-attempts-panel";
import { AdminTestOverviewTab } from "@/components/admin/tests/admin-test-overview-tab";
import { AdminTestSessionsPanel } from "@/components/admin/tests/admin-test-sessions-panel";
import styles from "@/components/admin/tests/admin-tests.module.css";
import workspace from "./admin-test-workspace.module.css";
import { Button } from "@/components/ui/button";
import { ArrowLeft, BookOpen, Clock3, Files, LayoutDashboard, Pencil, RefreshCw, type LucideIcon } from "lucide-react";
import { fetchAdminTestById } from "@/lib/admin/admin-tests-api";
import { fetchAdminTestOverview } from "@/lib/admin/admin-tests-monitoring-api";
import type { AdminTestAnalytics } from "@/lib/admin/admin-tests-monitoring-types";
import type { AdminTestDetail, Direction } from "@/lib/admin/admin-tests-types";
import { useEffect, useState } from "react";

type WorkspaceTab = "test" | "sessions" | "attempts";

interface AdminTestWorkspaceProps {
  testId: string;
  directions: Direction[];
  onBack: () => void;
  onEdit: (test: AdminTestDetail) => void;
  onEditInNew: (test: AdminTestDetail) => void;
}

export function AdminTestWorkspace({
  testId,
  directions,
  onBack,
  onEdit,
  onEditInNew,
}: AdminTestWorkspaceProps) {
  const { canView: canViewResults } = useAdminSectionAccess("test-results");
  const [metaError, setMetaError] = useState<string | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [tab, setTab] = useState<WorkspaceTab>("test");
  const [title, setTitle] = useState("Тест");
  const [testDetail, setTestDetail] = useState<AdminTestDetail | null>(null);
  const [analytics, setAnalytics] = useState<AdminTestAnalytics | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);

  const [statsRefresh, setStatsRefresh] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const canEditContent = testDetail && (!BFF_DEV || testDetail.actions?.can_edit_metadata);
  const canEdit = canEditContent || testDetail?.actions?.can_edit_settings;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(() => {
      if (signal.aborted) return;
      setMetaError(null);
      // The editor and analytics have independent permissions and can finish in either order.
      void fetchAdminTestById(testId, signal).then(test => {
        if (signal.aborted) return;
        setTestDetail(test);
        setTitle(test.title || "Тест");
      }).catch((err: unknown) => {
        if (!signal.aborted) setMetaError(err instanceof Error ? err.message : "Не удалось загрузить тест");
      });
    });
    return () => controller.abort();
  }, [testId, refresh]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(() => {
      if (signal.aborted) return;
      setStatsError(null);
      if (BFF_DEV && !canViewResults) {
        setAnalytics(null);
        setLoadingOverview(false);
        return;
      }
      void fetchAdminTestOverview(testId, signal).then(overview => {
        if (!signal.aborted) setAnalytics(overview.analytics ?? null);
      }).catch((err: unknown) => {
        if (signal.aborted) return;
        setAnalytics(null);
        setStatsError(err instanceof Error ? err.message : "Не удалось загрузить сводку");
      }).finally(() => {
        if (!signal.aborted) setLoadingOverview(false);
      });
    });
    return () => controller.abort();
  }, [testId, canViewResults, refresh, statsRefresh]);

  const refreshStats = () => setStatsRefresh(value => value + 1);

  const reloadMeta = () => {
    setTestDetail(null);
    setLoadingOverview(true);
    setRefresh(value => value + 1);
  };

  const tabs: { id: WorkspaceTab; label: string; icon: LucideIcon; count?: number }[] = [
    { id: "test", label: "Тест", icon: BookOpen },
  ];
  if (!BFF_DEV || canViewResults) {
    tabs.push(
      { id: "sessions", label: "Сдачи", icon: Files, count: analytics?.attemptsSubmitted },
      { id: "attempts", label: "В процессе", icon: Clock3, count: analytics?.attemptsActive },
    );
  }

  return (
    <div className={workspace.shell}>
      <header className={workspace.header}>
        <div className={workspace.inner}>
          <button type="button" className={workspace.back} onClick={onBack}>
            <ArrowLeft size={16} aria-hidden /> Назад к списку
          </button>
          <div className={workspace.headline}>
            <div className={workspace.title}>
              <span className={workspace.icon}><AdminNavIcon section="tests" tile /></span>
              <h1>{title}</h1>
            </div>
            <div className={workspace.actions}>
              <EditOnly>
                <Button type="button" disabled={!canEdit} onClick={() => testDetail && onEdit(testDetail)}>
                  <Pencil size={16} aria-hidden /> Редактировать
                </Button>
                {testDetail && !testDetail.multitest && (
                  <Button type="button" variant="secondary" disabled={!canEditContent}
                    title="Редактировать на холсте" onClick={() => onEditInNew(testDetail)}>
                    <LayoutDashboard size={17} aria-hidden /> Холст
                  </Button>
                )}
              </EditOnly>
              {tab === "test" && (
                <Button type="button" variant="secondary" aria-label="Обновить" title="Обновить тест и сводку" onClick={reloadMeta}>
                  <RefreshCw size={17} aria-hidden />
                </Button>
              )}
            </div>
          </div>
          {tabs.length > 1 && (
            <nav className={workspace.tabs} aria-label="Разделы теста">
              {tabs.map(({ id, label, icon: Icon, count }) => (
                <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
                  <Icon size={17} aria-hidden />
                  {label}
                  {count != null && <span aria-hidden>{count}</span>}
                </button>
              ))}
            </nav>
          )}
        </div>
      </header>

      <div className={workspace.body} key={tab}>
        {(metaError || statsError) && <p className={styles.errorText}>{metaError || statsError}</p>}
        {tab === "test" ? (
          <AdminTestOverviewTab
            showAnalytics={!BFF_DEV || canViewResults}
            loading={loadingOverview}
            analytics={analytics}
            testDetail={testDetail}
            directions={directions}
            onBack={onBack}
            onReload={reloadMeta}
          />
        ) : null}
        {tab === "sessions" ? <AdminTestSessionsPanel testId={testId} onStatsChange={refreshStats} /> : null}
        {tab === "attempts" ? <AdminTestAttemptsPanel testId={testId} onStatsChange={refreshStats} /> : null}
      </div>
    </div>
  );
}
