"use client";

import { EditOnly } from "@/components/admin/admin-section-access";

import { AdminFullscreenBack } from "@/components/admin/admin-fullscreen-back";
import { AdminHomeworkOverviewTab } from "@/components/admin/homework/admin-homework-overview-tab";
import { AdminHomeworkStudentsPanel } from "@/components/admin/homework/admin-homework-students-panel";
import styles from "@/components/admin/tests/admin-tests.module.css";
import { Button } from "@/components/ui/button";
import { fetchAdminHomeworkOverview } from "@/lib/admin/admin-homework-api";
import type {
  AdminHomeworkItem,
  AdminHomeworkOverviewResponse,
} from "@/lib/admin/admin-homework-types";
import { useEffect, useState } from "react";

type WorkspaceTab = "homework" | "students";

interface AdminHomeworkWorkspaceProps {
  homeworkId: number;
  onBack: () => void;
  onEdit: (hw: AdminHomeworkItem) => void;
}

export function AdminHomeworkWorkspace({
  homeworkId,
  onBack,
  onEdit,
}: AdminHomeworkWorkspaceProps) {
  const [tab, setTab] = useState<WorkspaceTab>("homework");
  const [overview, setOverview] = useState<AdminHomeworkOverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const loadMeta = () => setRevision((value) => value + 1);
  const homework = overview?.homework?.id === homeworkId ? overview.homework : null;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(() => {
      if (signal.aborted) return;
      setLoadingOverview(true);
      setError(null);
      void fetchAdminHomeworkOverview(homeworkId, signal)
        .then((data) => {
          if (!signal.aborted) setOverview(data);
        })
        .catch((err) => {
          if (signal.aborted) return;
          setOverview(null);
          setError(err instanceof Error ? err.message : "Не удалось загрузить сводку");
        })
        .finally(() => {
          if (!signal.aborted) setLoadingOverview(false);
        });
    });
    return () => controller.abort();
  }, [homeworkId, revision]);

  const tabs: { id: WorkspaceTab; label: string }[] = [
    { id: "homework", label: "Задание" },
    { id: "students", label: "Студенты" },
  ];

  return (
    <div className={styles.fullscreenShell}>
      <header className={styles.fullscreenHeader}>
        <div className={styles.fullscreenHeaderContent}>
          <AdminFullscreenBack onBack={onBack} />
          <div className={styles.fullscreenHeaderMain}>
            <h1 className={styles.fullscreenTitle}>{homework?.name || "Домашнее задание"}</h1>
            <div className={styles.fullscreenHeaderActions}>
            <EditOnly><Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => homework && onEdit(homework)}
              disabled={!homework}
            >
              Редактировать
            </Button></EditOnly>
            <Button type="button" variant="ghost" size="sm" onClick={loadMeta}>
              Обновить
            </Button>
            </div>
          </div>
        </div>
      </header>

      <nav className={styles.workspaceTabs}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`${styles.workspaceTab} ${tab === t.id ? styles.workspaceTabActive : ""}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div className={styles.fullscreenBody}>
        {tab === "students" ? (
          <AdminHomeworkStudentsPanel homeworkId={homeworkId} />
        ) : error ? (
          <p role="alert" className={styles.panelHint}>{error}</p>
        ) : (
          <AdminHomeworkOverviewTab
            loading={loadingOverview}
            analytics={homework ? overview?.analytics ?? null : null}
            homework={homework}
            onBack={onBack}
            onReload={loadMeta}
          />
        )}
      </div>
    </div>
  );
}
