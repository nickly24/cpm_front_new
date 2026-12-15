"use client";
import { BFF_DEV } from "@/lib/config";
import { canAccessSection } from "@/lib/auth/admin-access";
import { HomeworkSettingsAudit } from "./homework-settings-audit";
import { homeworkSettingsAccess } from "@/lib/bff/homework-settings-audit";
import { useAuth } from "@/contexts/AuthContext";
import { useHomeworkTypes } from "@/lib/bff/use-homework-types";

import { EditOnly, ReadOnlyControl } from "@/components/admin/admin-section-access";

import { AdminHomeworkForm } from "@/components/admin/homework/admin-homework-form";
import { AdminHomeworkWorkspace } from "@/components/admin/homework/admin-homework-workspace";
import { AdminListPaginationBar } from "@/components/admin/tests/admin-list-pagination";
import styles from "@/components/admin/tests/admin-tests.module.css";
import { useCabinetChrome } from "@/contexts/cabinet-chrome-context";
import { Button } from "@/components/ui/button";
import { FilterPopover } from "@/components/ui/filter-popover";
import { LoadingState } from "@/components/ui/loading-state";
import { Toggle } from "@/components/ui/toggle";
import {
  deleteAdminHomework,
  fetchAdminHomeworkById,
  fetchAdminHomeworks,
  getAdminHomeworkId,
  patchAdminHomeworkPublished,
} from "@/lib/admin/admin-homework-api";
import type {
  AdminHomeworkItem,
  AdminHomeworkStatusFilter,
  AdminHomeworkTypeFilter,
  AdminHomeworkView,
} from "@/lib/admin/admin-homework-types";
import {
  filterHomeworkByStatus,
  formatHomeworkDeadline,
  toUiPagination,
} from "@/lib/admin/admin-homework-utils";
import { Plus, Search, Settings2, History, ArrowUpRight, BookOpen } from "lucide-react";
import { useAdminPage } from "@/lib/hooks/use-admin-page";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useCallback, useEffect, useMemo, useState } from "react";

const IMMERSIVE_VIEWS: AdminHomeworkView[] = [
  "create",
  "edit",
  "view",
  "workspace",
];

const PAGE_SIZE = 10;

export function AdminHomeworkSection() {
  const { user } = useAuth();
  const settingsAccess = homeworkSettingsAccess(user);
  const manageTypes = canAccessSection(user, "assignments", "edit");
  const [panel, setPanel] = useState<"settings" | "audit" | null>(null);
  const [view, setView] = useState<AdminHomeworkView>("list");
  const [editing, setEditing] = useState<AdminHomeworkItem | null>(null);
  const { names: typeNames, error: typeError } = useHomeworkTypes();
  const [typeFilter, setTypeFilter] = useState<AdminHomeworkTypeFilter>("all");
  const [statusFilter, setStatusFilter] =
    useState<AdminHomeworkStatusFilter>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 350);
  const [toggleBusy, setToggleBusy] = useState<number | null>(null);
  const [workspaceId, setWorkspaceId] = useState<number | null>(null);
  const { setImmersive } = useCabinetChrome();

  const read = useCallback(async (page: number, signal: AbortSignal) => {
    const res = await fetchAdminHomeworks({
      page,
      limit: PAGE_SIZE,
      status: statusFilter,
      type: typeFilter === "all" ? undefined : typeFilter,
      search: debouncedSearch,
    }, signal);
    if (!res.status || !Array.isArray(res.res)) throw new Error("Не удалось загрузить задания");
    return { items: res.res, pagination: toUiPagination(res.pagination) };
  }, [typeFilter, debouncedSearch, statusFilter]);

  const { items, setItems, setPage, pagination, loading, error, load: loadList } = useAdminPage(
    JSON.stringify([typeFilter, debouncedSearch, statusFilter]),
    read,
  );

  useEffect(() => {
    setImmersive(IMMERSIVE_VIEWS.includes(view));
    return () => setImmersive(false);
  }, [view, setImmersive]);

  const filteredItems = useMemo(
    () => BFF_DEV ? items : filterHomeworkByStatus(items, statusFilter),
    [items, statusFilter],
  );

  const openEdit = async (id: number, mode: "edit" | "view") => {
    try {
      const hw = await fetchAdminHomeworkById(id);
      setEditing(hw);
      setView(mode);
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Не удалось открыть задание",
      );
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Удалить домашнее задание и все сессии студентов?")) {
      return;
    }
    try {
      await deleteAdminHomework(id);
      await loadList();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Ошибка удаления");
    }
  };

  const handleTogglePublished = async (id: number, published: boolean) => {
    setToggleBusy(id);
    try {
      await patchAdminHomeworkPublished(id, published);
      if (BFF_DEV && statusFilter !== "all") {
        await loadList();
        return;
      }
      setItems((prev) =>
        prev.map((h) =>
          getAdminHomeworkId(h) === id ? { ...h, published } : h,
        ),
      );
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Не удалось изменить видимость",
      );
    } finally {
      setToggleBusy(null);
    }
  };

  if (BFF_DEV && panel) return <HomeworkSettingsAudit panel={panel} manageTypes={manageTypes} onBack={() => setPanel(null)} />;

  if (view === "workspace" && workspaceId != null) {
    return (
      <AdminHomeworkWorkspace
        homeworkId={workspaceId}
        onBack={() => {
          setView("list");
          setWorkspaceId(null);
        }}
        onEdit={(hw) => {
          setEditing(hw);
          setView("edit");
        }}
      />
    );
  }

  if (view === "create" || view === "edit" || view === "view") {
    return (
      <AdminHomeworkForm
        key={view === "create" ? "create" : editing?.id}
        mode={view}
        editingHomework={editing}
        onBack={() => {
          setView("list");
          setEditing(null);
        }}
        onSaved={() => {
          setView("list");
          setEditing(null);
          loadList();
        }}
      />
    );
  }

  return (
    <div className={`${styles.page} ${styles.learningPage}`}>
      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Домашние задания</h1>
          <p className={styles.pageDescription}>Задания, сроки сдачи и работы учеников.</p>
        </div>
        <div className={styles.headerActions}>
        {BFF_DEV && (settingsAccess.readSettings || manageTypes) ? <Button variant="secondary" onClick={() => setPanel("settings")}><Settings2 size={16} aria-hidden />Настройки</Button> : null}
        {BFF_DEV && settingsAccess.readAudit ? <Button variant="secondary" onClick={() => setPanel("audit")}><History size={16} aria-hidden />Аудит</Button> : null}
        <EditOnly><Button type="button" onClick={() => setView("create")}>
          <Plus size={17} aria-hidden /> Создать задание
        </Button></EditOnly>
        </div>
      </header>

      <div className={styles.listToolbar}>
        <Search size={19} aria-hidden />
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Поиск по названию…"
          aria-label="Поиск домашних заданий"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <FilterPopover
          activeCount={Number(typeFilter !== "all") + Number(statusFilter !== "all")}
          onReset={() => {
            setTypeFilter("all");
            setStatusFilter("all");
          }}
        >
          <label className={styles.dateField}>
            <span className={styles.fieldLabel}>Тип задания</span>
            <select className={styles.filterSelect} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as AdminHomeworkTypeFilter)}>
              {[{id:"all",label:"Все типы"},...typeNames.map(name=>({id:name,label:name}))].map((tab) => <option key={tab.id} value={tab.id}>{tab.id === "all" ? "Все типы" : tab.label}</option>)}
            </select>
          </label>
          <label className={styles.dateField}>
            <span className={styles.fieldLabel}>Статус</span>
            <select
              className={styles.filterSelect}
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as AdminHomeworkStatusFilter)
              }
            >
              <option value="all">Все статусы</option>
              <option value="active">Активные</option>
              <option value="ended">Дедлайн прошёл</option>
              <option value="hidden">Скрытые</option>
            </select>
          </label>
        </FilterPopover>
      </div>

      {typeError ? <p role="alert">{typeError}</p> : null}

      {loading ? (
        <LoadingState
          label="Загрузка заданий…"
          variant="block"
          className={styles.stateBox}
        />
      ) : error ? (
        <div className={styles.stateBox}>
          <p role="alert">{error}</p>
          <Button variant="secondary" onClick={() => void loadList()}>Повторить</Button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className={styles.stateBox}>Задания не найдены</div>
      ) : (
        <>
          <div className={styles.cardsGrid}>
            {filteredItems.map((hw) => {
              const id = getAdminHomeworkId(hw);
              const published = hw.published !== false;

              return (
                <article key={id} className={styles.card}>
                  <div className={styles.cardHead}>
                    <div className={styles.assignmentTitle}>
                      <span className={styles.catalogDirection}><BookOpen size={14} aria-hidden /> Тип · {hw.type}</span>
                      <h3 className={styles.cardTitle}>{hw.name}</h3>
                    </div>
                    {published ? (
                      <span
                        className={styles.cardVisibilityDot}
                        title="Видно студентам"
                        aria-label="Видно студентам"
                      />
                    ) : (
                      <span className={`${styles.badge} ${styles.badgeEnded}`}>
                        Скрыто
                      </span>
                    )}
                  </div>

                  <dl className={styles.infoList}>
                    <div className={styles.infoRow}>
                      <dt>Дедлайн</dt>
                      <dd className={styles.infoValue}>
                        {formatHomeworkDeadline(String(hw.deadline))}
                      </dd>
                    </div>
                  </dl>

                  <div className={styles.togglesRow}>
                    <ReadOnlyControl><Toggle
                      id={`admin-hw-published-${id}`}
                      label="Видимость для студентов"
                      variant="success"
                      checked={published}
                      disabled={toggleBusy === id}
                      onChange={(checked) =>
                        handleTogglePublished(id, checked)
                      }
                    /></ReadOnlyControl>
                  </div>

                  <div className={styles.cardActions}>
                    <button
                      type="button"
                      className={`${styles.actionBtn} ${styles.actionBtnPrimary}`}
                      onClick={() => {
                        setWorkspaceId(id);
                        setView("workspace");
                      }}
                    >
                      Открыть <ArrowUpRight size={15} aria-hidden />
                    </button>
                    <EditOnly><button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => openEdit(id, "edit")}
                    >
                      Редактировать
                    </button></EditOnly>
                    <EditOnly><button
                      type="button"
                      className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                      onClick={() => handleDelete(id)}
                    >
                      Удалить
                    </button></EditOnly>
                  </div>
                </article>
              );
            })}
          </div>

          <AdminListPaginationBar pagination={pagination} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
