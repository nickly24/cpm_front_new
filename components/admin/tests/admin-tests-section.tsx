"use client";

import { CatalogFolders, dragType } from "@/components/test-folders/catalog";
import { FolderEditor, MoveTest, type FolderDialog } from "@/components/test-folders/manage";
import { changeFolder, foldersEnabled, type Change, type Folder, type Navigation } from "@/lib/bff/test-folders";
import { BFF_DEV } from "@/lib/config";
import { domain } from "@/lib/bff/client";
import { testsCatalogPage, testsAction } from "@/lib/bff/tests-admin";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { useContextGuard } from "@/lib/bff/use-context-guard";

import { EditOnly, ReadOnlyControl, useAdminSectionAccess } from "@/components/admin/admin-section-access";

import { AdminListPaginationBar } from "@/components/admin/tests/admin-list-pagination";
import { AdminTestCalculationSettings } from "@/components/admin/tests/admin-test-calculation-settings";
import { MultitestForm } from "./multitest-form";
import { complexTestDirection } from "@/lib/admin/multitest-types";
import { AdminCreateTestMenu } from "@/components/admin/tests/admin-create-test-menu";
import { AdminDirectionCombobox } from "@/components/admin/tests/admin-direction-combobox";
import { AdminExternalTestDeleteDialog } from "@/components/admin/tests/admin-external-test-delete-dialog";
import { AdminExternalTestForm } from "@/components/admin/tests/admin-external-test-form";
import { AdminExternalTestWorkspace } from "@/components/admin/tests/admin-external-test-workspace";
import { AdminTestCardActions } from "@/components/admin/tests/admin-test-card-actions";
import {
  AdminTestCardSchedule,
  AdminTestStatusBadge,
} from "@/components/admin/tests/admin-test-card-meta";
import { AdminTestDraftPreview } from "./admin-test-draft-preview";
import { AdminTestDraftEditor } from "@/components/admin/tests/admin-test-draft-editor";
import { AdminTestForm } from "@/components/admin/tests/admin-test-form";
import { AdminTestWorkspace } from "@/components/admin/tests/admin-test-workspace";
import styles from "@/components/admin/tests/admin-tests.module.css";
import { useCabinetChrome } from "@/contexts/cabinet-chrome-context";
import { Button } from "@/components/ui/button";
import { DismissibleOverlay } from "@/components/ui/dismissible-overlay";
import { FilterPopover } from "@/components/ui/filter-popover";
import { LoadingState } from "@/components/ui/loading-state";
import { Toggle } from "@/components/ui/toggle";
import {
  deleteAdminTest,
  deleteExternalAdminTest,
  fetchAdminDirections,
  fetchAdminTestById,
  fetchAdminTestsByDirection,
  getAdminTestId,
  getAdminTestTitle,
  isAdminExternalTest,
  patchAdminTestFields,
} from "@/lib/admin/admin-tests-api";
import { testDetailToCanvasState } from "@/lib/admin/admin-test-canvas-adapter";
import {
  createAdminTestDraft,
  deleteAdminTestDraft,
  fetchAdminTestDrafts,
} from "@/lib/admin/admin-test-drafts-api";
import type { AdminTestDraft } from "@/lib/admin/admin-test-drafts-types";
import type {
  AdminTestDetail,
  AdminTestListItem,
  AdminTestStatusFilter,
  AdminTestsView,
  Direction,
  TestsDateFilter,
} from "@/lib/admin/admin-tests-types";
import {
  filterAdminTestsByDate,
  filterAdminTestsBySearch,
  filterAdminTestsByStatus,
  getAdminTestStatus,
} from "@/lib/admin/admin-tests-utils";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { useSearchParams } from "next/navigation";
import { BookOpen, Boxes, FileStack, Layers3, Plus, Search, Trash2, X } from "lucide-react";

const IMMERSIVE_VIEWS: AdminTestsView[] = [
  "create",
  "createExternal",
  "edit",
  "view",
  "workspace",
  "externalWorkspace",
  "draftEditor",
  "multitest",
];

const PAGE_SIZE = 6;

// The existing Open button is the keyboard entry point. Only plain clicks on
// the rest of the card should proxy it, never a nested control or selection.
function isCardClick(event: MouseEvent<HTMLElement>) {
  if (event.defaultPrevented || event.button !== 0 || window.getSelection()?.toString()) return false;
  return event.target instanceof Element && !event.target.closest(
    'button, a, input, label, select, textarea, summary, [contenteditable], [role="menu"], [role="menuitem"], [role="button"], [role="switch"]',
  );
}

export function AdminTestsSection() {
  const searchParams = useSearchParams();
  const smallScreen = useMediaQuery("(max-width: 720px)");
  const compactFilters = smallScreen && BFF_DEV;
  const { canEdit } = useAdminSectionAccess("tests");
  const catalogGeneration = useRef(0);
  const catalogRequest = useRef<AbortController | null>(null);
  const [catalogMode, setCatalogMode] = useState<"division"|"bank">("division");
  const [relation, setRelation] = useState("all");
  const [archiveFilter, setArchiveFilter] = useState("false");
  const [ownerFilter, setOwnerFilter] = useState("");
  const [divisions, setDivisions] = useState<{id:number;name:string}[]>([]);
  const [actionBusy, setActionBusy] = useState<string|null>(null);
  const [directions, setDirections] = useState<Direction[]>([]);
  const [directionName, setDirectionName] = useState(() => searchParams.get("direction") || "");
  const [tests, setTests] = useState<AdminTestListItem[]>([]);
  const [drafts, setDrafts] = useState<AdminTestDraft[]>([]);
  const [loadingDirections, setLoadingDirections] = useState(true);
  const [loadingTests, setLoadingTests] = useState(BFF_DEV);
  const [loadingDrafts, setLoadingDrafts] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<AdminTestsView>(() => searchParams.get("test") ? "workspace" : "list");
  // Direct links open the workspace without loading the hidden catalogue.
  const [catalogOpened, setCatalogOpened] = useState(view === "list");
  const [editingTest, setEditingTest] = useState<AdminTestDetail | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [catalogSearch, setCatalogSearch] = useState("");
  const explorer=foldersEnabled&&BFF_DEV&&catalogMode==="division";
  const [folder,setFolder]=useState<Folder>();
  const [navigation,setNavigation]=useState<Navigation>();
  const [marked,mark]=useState<string[]>([]);
  const [dialog,setDialog]=useState<FolderDialog>();
  const [folderBusy,setFolderBusy]=useState(false);
  const [folderError,setFolderError]=useState("");
  const [serverTotal, setServerTotal] = useState(0);
  const [serverPage, setServerPage] = useState(1);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [statusFilter, setStatusFilter] = useState<AdminTestStatusFilter>("all");
  const [dateFilter, setDateFilter] = useState<TestsDateFilter>({
    startDate: "",
    endDate: "",
  });
  const filterKey = JSON.stringify([catalogMode, directionName, folder?.id, relation, archiveFilter, ownerFilter, BFF_DEV ? catalogSearch : searchTerm, statusFilter, dateFilter.startDate, dateFilter.endDate]);
  const [pageSelection, setPageSelection] = useState({ key: filterKey, page: 1 });
  const currentPage = pageSelection.key === filterKey ? pageSelection.page : 1;
  const setCurrentPage = (page: number) => setPageSelection({ key: filterKey, page });
  const activePage = BFF_DEV ? serverPage : currentPage;
  const [toggleBusy, setToggleBusy] = useState<string | null>(null);
  const [workspaceTestId, setWorkspaceTestId] = useState<string | null>(() => searchParams.get("test"));
  const [editingDraft, setEditingDraft] = useState<AdminTestDraft | null>(null);
  const [editingTestId, setEditingTestId] = useState<string | null>(null);
  const [draftEditorMode, setDraftEditorMode] = useState<"draft" | "testEdit">(
    "draft",
  );
  const [deletingDraftId, setDeletingDraftId] = useState<string | null>(null);
  const [externalDeleteTarget, setExternalDeleteTarget] =
    useState<AdminTestListItem | null>(null);
  const [externalDeleting, setExternalDeleting] = useState(false);
  const [externalDeleteError, setExternalDeleteError] = useState<string | null>(
    null,
  );
  const [draftsOpen, setDraftsOpen] = useState(false);
  const { setImmersive } = useCabinetChrome();

  const catalogDirections = BFF_DEV ? [...directions, complexTestDirection] : directions;
  const selectedDirectionId = catalogDirections.find(d => d.name === directionName)?.id;
  const browsing=explorer&&!catalogSearch;
  const currentDirection=catalogDirections.find(d=>d.id===selectedDirectionId);
  const root=browsing&&!directionName;
  const folderId=browsing&&selectedDirectionId?(folder?.id??"none"):undefined;
  const loadTests = useCallback(async (direction: string) => {
    const generation = ++catalogGeneration.current;
    catalogRequest.current?.abort();
    const controller = new AbortController();
    catalogRequest.current = controller;
    if (!direction && !BFF_DEV) {
      setTests([]);
      return;
    }
    setLoadingTests(true);
    setError(null);
    try {
      if (BFF_DEV) {
        const data = await testsCatalogPage({ bank: catalogMode === "bank", direction:explorer&&catalogSearch?"":direction,
          directionId:explorer&&catalogSearch?undefined:selectedDirectionId, folders:explorer,folderId,
          relation, ownerDivisionId: ownerFilter, archived: archiveFilter, q: catalogSearch,
          status: statusFilter, dateFrom: dateFilter.startDate, dateTo: dateFilter.endDate,
          page: root?1:currentPage, limit: root?1:PAGE_SIZE, signal: controller.signal });
        if (generation !== catalogGeneration.current || controller.signal.aborted) return;
        setNavigation(data.navigation);
        mark([]);
        setTests(data.items);
        setServerTotal(data.total);
        setServerPage(Math.floor(data.offset / data.limit) + 1);
        setStatusCounts(data.statusCounts);
      } else {
        const data = await fetchAdminTestsByDirection(direction);
        if (generation !== catalogGeneration.current || controller.signal.aborted) return;
        setTests(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      if (generation !== catalogGeneration.current || controller.signal.aborted) return;
      setTests([]);
      setError(err instanceof Error ? err.message : "Не удалось загрузить тесты");
    } finally {
      if (generation === catalogGeneration.current && !controller.signal.aborted) setLoadingTests(false);
    }
  }, [catalogMode, relation, ownerFilter, archiveFilter, selectedDirectionId, catalogSearch, statusFilter, dateFilter.startDate, dateFilter.endDate, currentPage, explorer, root, folderId]);

  useEffect(() => {
    const timer = window.setTimeout(() => setCatalogSearch(searchTerm.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  const loadDrafts = useCallback(async () => {
    setLoadingDrafts(true);
    try {
      const data = await fetchAdminTestDrafts("active");
      setDrafts(Array.isArray(data) ? data : []);
    } catch (err) {
      setDrafts([]);
      setError(err instanceof Error ? err.message : "Не удалось загрузить черновики");
    } finally {
      setLoadingDrafts(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadDirections() {
      setLoadingDirections(true);
      try {
        const data = await fetchAdminDirections();
        if (cancelled) return;
        const list = Array.isArray(data) ? data : [];
        setDirections(list);
        if (list.length > 0 && !BFF_DEV) {
          setDirectionName(list[0].name);
        }
      } catch (err) {
        if (!cancelled) {
          setDirections([]);
          setError(
            err instanceof Error
              ? err.message
              : "Не удалось загрузить направления",
          );
        }
      } finally {
        if (!cancelled) setLoadingDirections(false);
      }
    }

    queueMicrotask(() => { if (!cancelled) void loadDirections(); });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!BFF_DEV || !catalogOpened) return;
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(() => {
      if (signal.aborted) return;
      void domain<{id: number; name: string}[]>("/core/divisions", { signal })
        .then(data => { if (!signal.aborted) setDivisions(data); }).catch(() => {});
    });
    return () => controller.abort();
  }, [catalogOpened]);

  useEffect(() => {
    if (!catalogOpened) return;
    const timer = window.setTimeout(() => {
      if (!loadingDirections && (directionName || BFF_DEV)) void loadTests(directionName);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      catalogRequest.current?.abort();
    };
  }, [catalogOpened, directionName, loadTests, loadingDirections]);

  useEffect(() => {
    setImmersive(IMMERSIVE_VIEWS.includes(view));
    return () => setImmersive(false);
  }, [view, setImmersive]);

  useEffect(() => {
    if (!draftsOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDraftsOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [draftsOpen]);

  const filteredTests = useMemo(() => {
    if (BFF_DEV) return tests;
    let list = tests;
    list = filterAdminTestsBySearch(list, searchTerm);
    list = filterAdminTestsByStatus(list, statusFilter);
    list = filterAdminTestsByDate(list, dateFilter);
    return list;
  }, [tests, searchTerm, statusFilter, dateFilter]);

  const hasListFilters = Boolean(directionName || searchTerm.trim() || statusFilter !== "all" || dateFilter.startDate || dateFilter.endDate || relation !== "all" || ownerFilter || archiveFilter !== "false");
  const unfilteredEmpty = BFF_DEV ? !hasListFilters : tests.length === 0;
  const totalItems = BFF_DEV ? serverTotal : filteredTests.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const paginatedTests = useMemo(() => {
    if (BFF_DEV) return tests;
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredTests.slice(start, start + PAGE_SIZE);
  }, [filteredTests, currentPage, tests]);

  useContextGuard(["create","createExternal","edit","draftEditor","multitest"].includes(view) || actionBusy!==null || externalDeleting);

  const openWorkspace = (testId: string) => {
    setWorkspaceTestId(testId);
    setView("workspace");
  };

  const openNewDraft = async () => {
    try {
      const draft = await createAdminTestDraft({
        direction: directionName,
      });
      setDraftsOpen(false);
      setEditingDraft(draft);
      setDraftEditorMode("draft");
      setView("draftEditor");
      await loadDrafts();
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Не удалось создать драфт",
      );
    }
  };

  const openTestCanvas = (detail: AdminTestDetail) => {
    if (!canEdit || detail.multitest || (BFF_DEV && !detail.actions?.can_edit_metadata)) return;
    setEditingDraft(testDetailToCanvasState(detail));
    setEditingTestId(detail._id);
    setDraftEditorMode("testEdit");
    setView("draftEditor");
  };

  const openDraftFromTest = async (testId: string) => {
    try {
      openTestCanvas(await fetchAdminTestById(testId));
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Не удалось открыть тест в редакторе",
      );
    }
  };

  const handleDeleteDraft = async (draft: AdminTestDraft) => {
    const title = draft.title?.trim() || "Без названия";
    if (
      !window.confirm(
        `Удалить драфт «${title}»? Черновик будет удалён без возможности восстановления.`,
      )
    ) {
      return;
    }

    setDeletingDraftId(draft.id);
    try {
      await deleteAdminTestDraft(draft.id);
      if (editingDraft?.id === draft.id) {
        setEditingDraft(null);
        setView("list");
      }
      await loadDrafts();
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Не удалось удалить драфт",
      );
    } finally {
      setDeletingDraftId(null);
    }
  };

  const openTest = async (testId: string, mode: "edit") => {
    try {
      const detail = await fetchAdminTestById(testId);
      setEditingTest(detail);
      setView(detail.multitest ? "multitest" : mode);
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Не удалось загрузить тест",
      );
    }
  };

  const handleDelete = async (testId: string) => {
    if (
      !window.confirm(
        BFF_DEV ? "Архивировать общий тест? Прохождение закроется во всех подключённых подразделениях. Тест можно восстановить." : "Удалить тест? Будут удалены связанные сессии. Действие необратимо.",
      )
    ) {
      return;
    }

    try {
      const res = await deleteAdminTest(testId);
      window.alert(`Тест удалён. Сессий: ${res.deletedSessions ?? 0}`);
      await loadTests(directionName);
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Ошибка при удалении",
      );
    }
  };

  const openExternalDeleteDialog = (test: AdminTestListItem) => {
    setExternalDeleteError(null);
    setExternalDeleteTarget(test);
  };

  const closeExternalDeleteDialog = () => {
    if (externalDeleting) {
      return;
    }
    setExternalDeleteTarget(null);
    setExternalDeleteError(null);
  };

  const handleExternalDeleteConfirm = async () => {
    if (!externalDeleteTarget) {
      return;
    }

    setExternalDeleting(true);
    setExternalDeleteError(null);

    try {
      const res = await deleteExternalAdminTest(getAdminTestId(externalDeleteTarget));
      setExternalDeleteTarget(null);
      await loadTests(directionName);
      window.alert(
        `Внешний тест удалён. Результатов: ${res.resultsDeleted ?? 0}`,
      );
    } catch (err) {
      setExternalDeleteError(
        err instanceof Error ? err.message : "Ошибка при удалении",
      );
    } finally {
      setExternalDeleting(false);
    }
  };

  const patchTestInList = (testId: string, patch: Partial<AdminTestListItem>) => {
    setTests((prev) =>
      prev.map((t) => (getAdminTestId(t) === testId ? { ...t, ...patch } : t)),
    );
  };

  const handleTogglePublished = async (testId: string, published: boolean) => {
    setToggleBusy(`${testId}-published`);
    patchTestInList(testId, { published });
    try {
      const saved=await patchAdminTestFields(testId, { published });
      if(BFF_DEV) { patchTestInList(testId,{revision:saved.revision}); await loadTests(directionName); }
    } catch (err) {
      patchTestInList(testId, { published: !published });
      window.alert(
        err instanceof Error ? err.message : "Не удалось изменить видимость",
      );
    } finally {
      setToggleBusy(null);
    }
  };

  const handleToggleVisible = async (testId: string, visible: boolean) => {
    setToggleBusy(`${testId}-visible`);
    patchTestInList(testId, { visible });
    try {
      const saved=await patchAdminTestFields(testId, { visible });
      if(BFF_DEV) { patchTestInList(testId,{revision:saved.revision}); await loadTests(directionName); }
    } catch (err) {
      patchTestInList(testId, { visible: !visible });
      window.alert(
        err instanceof Error ? err.message : "Не удалось изменить доступ к ответам",
      );
    } finally {
      setToggleBusy(null);
    }
  };

  const runCatalogAction = async (test: AdminTestListItem, action: Parameters<typeof testsAction>[1]) => {
    const label = {attach:"Подключить общий тест к текущему подразделению? Настройки будут скрытыми.",copy:"Создать независимую копию со всеми вопросами? Новая копия будет скрытой.",detach:"Снять подключение в текущем подразделении?",archive:"Архивировать тест во всех подразделениях?",restore:"Восстановить тест?", "bank-open":"Открыть тест в банке организации?", "bank-close":"Закрыть тест в банке? Существующие подключения сохранятся."}[action];
    if(!window.confirm(label)) return;
    setActionBusy(test.id);
    try {await testsAction(test.id,action,test.revision);await loadTests(directionName);}
    catch(err){window.alert(err instanceof Error?err.message:"Не удалось изменить тест");}
    finally{setActionBusy(null);}
  };

  const clearAdditionalFilters = () => {
    setStatusFilter("all");
    setDateFilter({ startDate: "", endDate: "" });
  };
  const clearCatalogFilters = () => {
    if(!explorer){setFolder(undefined);setDirectionName("");}
    setRelation("all");
    setOwnerFilter("");
    setArchiveFilter("false");
    clearAdditionalFilters();
  };
  const clearFilters = () => {
    setSearchTerm("");
    if (BFF_DEV) clearCatalogFilters();
    else clearAdditionalFilters();
  };

  const countByStatus = (status: AdminTestStatusFilter) => {
    if (BFF_DEV) return statusCounts[status] ?? 0;
    if (status === "all") return tests.length;
    return tests.filter((t) => getAdminTestStatus(t) === status).length;
  };

  // Only an editor opened from a workspace has a current workspace id.
  const editorReturnView = workspaceTestId ? "workspace" : "list";
  const closeTestEditor = () => {
    setView(editorReturnView);
    setEditingTest(null);
  };
  const testSaved = () => {
    closeTestEditor();
    if (catalogOpened) void loadTests(directionName);
  };

  if (view === "multitest") {
    return <MultitestForm key={editingTest?._id ?? "new"} initial={editingTest} directions={directions} onBack={closeTestEditor} onSaved={testSaved}/>;
  }
  if (view === "workspace" && workspaceTestId) {
    return (
      <AdminTestWorkspace
        key={workspaceTestId}
        testId={workspaceTestId}
        directions={directions}
        onBack={() => {
          setCatalogOpened(true);
          setView("list");
          setWorkspaceTestId(null);
        }}
        onEdit={(test) => {
          setEditingTest(test);
          setView(test.multitest ? "multitest" : "edit");
        }}
        onEditInNew={openTestCanvas}
      />
    );
  }

  if (view === "externalWorkspace" && workspaceTestId) {
    return <AdminExternalTestWorkspace testId={workspaceTestId} onBack={() => { setView("list"); setWorkspaceTestId(null); void loadTests(directionName); }} />;
  }

  if (view === "draftEditor" && editingDraft) {
    if (!canEdit) return <AdminTestDraftPreview draft={editingDraft} onBack={() => { setView("list"); setEditingDraft(null); }} />;
    const isTestEdit = draftEditorMode === "testEdit" && editingTestId;

    return (
      <AdminTestDraftEditor
        draft={editingDraft}
        directions={directions}
        persistenceMode={isTestEdit ? "test" : "draft"}
        sourceTestId={isTestEdit ? editingTestId : undefined}
        disableQuestionReorder={Boolean(isTestEdit)}
        onBack={() => {
          setView(isTestEdit ? editorReturnView : "list");
          setEditingDraft(null);
          setEditingTestId(null);
          setDraftEditorMode("draft");
          if (!isTestEdit) {
            loadDrafts();
          }
        }}
        onPublished={(testId) => {
          setView("list");
          setEditingDraft(null);
          setEditingTestId(null);
          setDraftEditorMode("draft");
          loadDrafts();
          loadTests(directionName);
          openWorkspace(testId);
        }}
        onTestSaved={() => {
          if (catalogOpened) void loadTests(directionName);
        }}
      />
    );
  }

  if (view === "create" || view === "edit" || view === "view") {
    return (
      <AdminTestForm
        mode={view}
        directions={directions}
        editingTest={editingTest}
        defaultDirection={directionName}
        onBack={closeTestEditor}
        onSaved={testSaved}
      />
    );
  }

  if (view === "createExternal") {
    return (
      <AdminExternalTestForm
        directions={directions}
        defaultDirection={directionName}
        onBack={() => setView("list")}
        onSaved={(savedDirectionName) => {
          setView("list");
          if (savedDirectionName && savedDirectionName !== directionName) {
            setFolder(undefined); setDirectionName(savedDirectionName);
          } else {
            loadTests(directionName);
          }
        }}
      />
    );
  }

  const allowMove=!!(browsing&&navigation&&currentDirection&&canEdit&&!folderBusy&&!loadingTests&&archiveFilter!=="true");
  const moveIDs=(id:string)=>marked.includes(id)?marked:[id];
  const saveFolder=async(change:Change)=>{
    if(!allowMove||!navigation||!currentDirection)return;
    setFolderBusy(true);setFolderError("");
    try{
      await changeFolder(currentDirection.id,navigation.revision,change);
      setDialog(undefined);mark([]);
      if(change.action==="delete"&&change.folder_id===folder?.id)setFolder(undefined);
      else {
        if(change.action==="edit"&&folder?.id===change.folder_id&&folder)setFolder({...folder,title:change.title!,color:change.color!});
        await loadTests(directionName);
      }
    }catch(cause){
      const code=(cause as {code?:string}).code;
      if(code==="folders_changed"){setDialog(undefined);await loadTests(directionName);}
      setFolderError(code==="folder_name_taken"?"Название уже занято":code==="folders_changed"?"Другой администратор изменил папки. Список обновлён, повторите действие.":"Не удалось сохранить. Проверьте список тестов и повторите.");
    }finally{setFolderBusy(false);}
  };
  const directionField = (
    <label className={styles.dateField}><span className={styles.fieldLabel}>Направление</span><select className={styles.filterSelect} value={directionName} onChange={e=>setDirectionName(e.target.value)} disabled={loadingDirections}><option value="">Все направления</option>{catalogDirections.map(d=><option key={d.id} value={d.name}>{d.name}</option>)}</select></label>
  );
  const catalogFields = BFF_DEV && <>
    <label className={styles.dateField}><span className={styles.fieldLabel}>Связь с подразделением</span><select className={styles.filterSelect} value={relation} onChange={e=>setRelation(e.target.value)}><option value="all">Все</option><option value="owned">Свои</option><option value="attached">Подключённые</option><option value="copy">Независимые копии</option></select></label>
    <label className={`${styles.dateField} ${styles.ownerField}`}><span className={styles.fieldLabel}>Владелец</span><select className={styles.filterSelect} value={ownerFilter} onChange={e=>setOwnerFilter(e.target.value)}><option value="">Все подразделения</option>{divisions.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
    <label className={styles.dateField}><span className={styles.fieldLabel}>Архив</span><select className={styles.filterSelect} value={archiveFilter} onChange={e=>setArchiveFilter(e.target.value)}><option value="false">Действующие</option><option value="true">Архивные</option><option value="all">Все</option></select></label>
  </>;
  const activeCount = [
    statusFilter !== "all", dateFilter.startDate, dateFilter.endDate,
    ...(compactFilters ? [!explorer&&directionName, relation !== "all", ownerFilter, archiveFilter !== "false"] : []),
  ].filter(Boolean).length;

  return (
    <div className={`${styles.page} ${styles.learningPage}`}>
      {externalDeleteTarget ? (
        <AdminExternalTestDeleteDialog
          test={externalDeleteTarget}
          deleting={externalDeleting}
          deleteError={externalDeleteError}
          onCancel={closeExternalDeleteDialog}
          onConfirm={() => {
            void handleExternalDeleteConfirm();
          }}
        />
      ) : null}

      {draftsOpen ? (
        <DismissibleOverlay
          className={styles.draftsOverlay}
          onDismiss={() => setDraftsOpen(false)}
        >
          <aside
            className={styles.draftsDrawer}
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-drafts-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.draftsDrawerHead}>
              <div>
                <h2 id="admin-drafts-title">Драфты</h2>
                <p>Черновики нового редактора с автосохранением</p>
              </div>
              <button
                type="button"
                className={styles.draftsDrawerClose}
                aria-label="Закрыть"
                onClick={() => setDraftsOpen(false)}
              >
                <X size={16} aria-hidden />
              </button>
            </div>
            <div className={styles.draftsDrawerBody}>
              <div className={styles.draftsDrawerActions}>
                <EditOnly><Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    void openNewDraft();
                  }}
                >
                  <Plus size={15} aria-hidden />
                  Новый драфт
                </Button></EditOnly>
                <button
                  type="button"
                  className={styles.headerGhostBtn}
                  onClick={() => {
                    void loadDrafts();
                  }}
                >
                  Обновить
                </button>
              </div>
              {loadingDrafts ? (
                <p className={styles.panelHint}>Загрузка драфтов…</p>
              ) : drafts.length === 0 ? (
                <p className={styles.panelHint}>Активных драфтов пока нет</p>
              ) : (
                <div className={styles.draftsList}>
                  {drafts.map((draft) => (
                    <article
                      key={draft.id}
                      className={styles.draftItemCard}
                      onClick={() => {
                        setEditingDraft(draft);
                        setDraftEditorMode("draft");
                        setDraftsOpen(false);
                        setView("draftEditor");
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setEditingDraft(draft);
                          setDraftEditorMode("draft");
                          setDraftsOpen(false);
                          setView("draftEditor");
                        }
                      }}
                      role="button"
                      tabIndex={0}
                    >
                      <strong>{draft.title || "Без названия"}</strong>
                      {draft.source?.kind === "manual_cards" ? (
                        <span className={`${styles.badge} ${styles.badgeUpcoming}`}>
                          Из карточек: {draft.source.themeName || "раздел"}
                        </span>
                      ) : null}
                      <span>
                        {draft.canvas?.questions?.length ?? 0} вопросов ·{" "}
                        {draft.direction || "направление не выбрано"}
                      </span>
                      <EditOnly><button
                        type="button"
                        className={styles.draftDeleteButton}
                        aria-label="Удалить драфт"
                        disabled={deletingDraftId === draft.id}
                        onClick={(event) => {
                          event.stopPropagation();
                          void handleDeleteDraft(draft);
                        }}
                      >
                        <Trash2 size={14} />
                      </button></EditOnly>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </DismissibleOverlay>
      ) : null}

      <header className={styles.listPageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Тесты</h1>
          <p className={styles.pageDescription}>Создавайте тесты и управляйте доступом учеников.</p>
        </div>
        <div className={styles.headerActions}>
          {BFF_DEV ? <AdminTestCalculationSettings /> : null}
          <button
            type="button"
            className={styles.headerGhostBtn}
            onClick={() => {
              setDraftsOpen(true);
              void loadDrafts();
            }}
          >
            <FileStack size={15} aria-hidden />
            Драфты
            {drafts.length > 0 ? (
              <span className={styles.draftsTriggerBadge}>{drafts.length}</span>
            ) : null}
          </button>
          <EditOnly><AdminCreateTestMenu
            onCreateMulti={BFF_DEV ? () => {setEditingTest(null);setView("multitest");} : undefined}
            onCreateTest={() => {
              setEditingTest(null);
              setView("create");
            }}
            onCreateExternal={() => {
              setEditingTest(null);
              setView("createExternal");
            }}
          /></EditOnly>
        </div>
      </header>

      {BFF_DEV ? <nav className={styles.workspaceTabs} aria-label="Область тестов">
        <button type="button" className={`${styles.workspaceTab} ${catalogMode==="division"?styles.workspaceTabActive:""}`} onClick={()=>setCatalogMode("division")}>Тесты подразделения</button>
        <button type="button" className={`${styles.workspaceTab} ${catalogMode==="bank"?styles.workspaceTabActive:""}`} onClick={()=>{setFolder(undefined);setCatalogMode("bank");}}>Банк организации</button>
      </nav> : null}
      <div className={styles.toolbar}>
        <div className={styles.toolbarRow} data-compact={compactFilters}>
          {BFF_DEV ? !explorer && !compactFilters && directionField : loadingDirections ? (
            <p className={styles.panelHint}>Загрузка направлений…</p>
          ) : directions.length === 0 ? (
            <p className={styles.panelHint}>Направления не найдены</p>
          ) : (
            <AdminDirectionCombobox
              directions={directions}
              value={directionName}
              onChange={setDirectionName}
              loading={loadingDirections}
            />
          )}

          <label className={styles.searchField}>
            <Search size={18} aria-hidden />
            <span className={styles.listFieldLabel}>Поиск</span>
            <input
              type="search"
              className={styles.listSearchInput}
              placeholder={explorer?"Найти во всех направлениях":"Название теста…"} maxLength={100}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </label>

          {!compactFilters && catalogFields}
          <FilterPopover
            activeCount={activeCount}
            onReset={compactFilters ? clearCatalogFilters : clearAdditionalFilters}
          >
            {!explorer && compactFilters && directionField}
            {compactFilters && catalogFields}
            <label className={styles.dateField}>
              <span className={styles.fieldLabel}>Статус</span>
              <select
                className={styles.filterSelect}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as AdminTestStatusFilter)}
              >
                {([
                  ["all", "Все статусы"],
                  ["active", "Активные"],
                  ["upcoming", "Скоро"],
                  ["ended", "Завершённые"],
                  ...(BFF_DEV ? [["hidden", "Скрытые"], ["archived", "Архивные"], ["bank", "В банке"], ["external", "Вне системы"]] as const : [["external", "Вне системы"]] as const),
                ] as const).map(([key, label]) => (
                  <option key={key} value={key}>{label} · {countByStatus(key)}</option>
                ))}
              </select>
            </label>
            <div className={styles.filterFieldsGrid}>
              <label className={styles.listDateField}>
                <span className={styles.listFieldLabel}>С даты</span>
                <input
                  type="date"
                  className={styles.listDateInput}
                  value={dateFilter.startDate}
                  max={dateFilter.endDate || undefined}
                  onChange={(e) =>
                    setDateFilter((f) => ({ ...f, startDate: e.target.value }))
                  }
                />
              </label>
              <label className={styles.listDateField}>
                <span className={styles.listFieldLabel}>По дату</span>
                <input
                  type="date"
                  className={styles.listDateInput}
                  value={dateFilter.endDate}
                  min={dateFilter.startDate || undefined}
                  onChange={(e) =>
                    setDateFilter((f) => ({ ...f, endDate: e.target.value }))
                  }
                />
              </label>
            </div>
          </FilterPopover>
        </div>
      </div>

      {browsing&&!loadingTests&&!error&&navigation&&<>
        <CatalogFolders admin navigation={navigation} directions={catalogDirections} direction={currentDirection} folder={folder}
          filtered={!!(dateFilter.startDate||dateFilter.endDate||statusFilter!=="all"||relation!=="all"||ownerFilter)}
          onOpen={(name,next)=>{setDirectionName(name);setFolder(next);setFolderError("");mark([]);}}
          manage={allowMove?{
            onEdit:item=>{setFolderError("");setDialog({mode:item?"edit":"create",folder:item,ids:item?[]:marked});},
            onMove:(ids,id)=>void saveFolder({action:"move",folder_id:id,test_ids:ids}),
          }:undefined}/>
        {allowMove&&<p className={styles.panelHint}>{marked.length?<button type="button" onClick={()=>setDialog({mode:"move",ids:marked})}>Переместить выбранные ({marked.length})</button>:"Перетащите тест в папку или отметьте несколько тестов."}</p>}
      </>}
      {dialog&&currentDirection&&navigation?<FolderEditor dialog={dialog} error={folderError} busy={folderBusy} direction={directionName} groups={navigation.folders}
        close={()=>{setDialog(undefined);setFolderError("");}} save={c=>void saveFolder(c)}/>:folderError?<p role="alert">{folderError}</p>:null}
      {!root&&!loadingTests && !error ? <p className={styles.resultsSummary}>Найдено тестов: <strong>{totalItems}</strong></p> : null}

      {loadingTests ? (
        <LoadingState
          label="Загрузка тестов…"
          variant="block"
          className={styles.stateBox}
        />
      ) : error ? (
        <div className={styles.stateBox}>
          <p className={styles.errorText}>{error}</p>
          <Button type="button" variant="ghost" onClick={() => loadTests(directionName)}>
            Повторить
          </Button>
        </div>
      ) : root ? null : browsing&&filteredTests.length===0&&navigation ? <p className={styles.panelHint}>{folder?"В папке нет тестов по выбранным условиям.":"Вне папок нет тестов по выбранным условиям."}</p> : filteredTests.length === 0 ? (
        <div className={styles.stateBox}>
          <p>{unfilteredEmpty ? "Тестов пока нет" : "По фильтрам ничего не найдено"}</p>
          {unfilteredEmpty ? (
            <div className={styles.emptyActions}>
              <EditOnly><Button type="button" size="sm" onClick={() => setView("create")}>
                Создать первый тест
              </Button></EditOnly>
              {!BFF_DEV ? <EditOnly><button
                type="button"
                className={styles.headerGhostBtn}
                onClick={() => setView("createExternal")}
              >
                Вне системы
              </button></EditOnly> : null}
            </div>
          ) : (
            <button type="button" className={styles.listClearBtn} onClick={clearFilters}>
              Сбросить фильтры
            </button>
          )}
        </div>
      ) : (
        <>
          <div className={styles.listCardsGrid}>
            {paginatedTests.map((test) => {
              const testId = getAdminTestId(test);
              const external = isAdminExternalTest(test);
              const status = getAdminTestStatus(test);
              const published = test.published ?? true;
              const visible = test.visible ?? false;
              const multiMode = external ? undefined : test.multiMode;
              const canOpenExternal = external && BFF_DEV;
              const open = !external ? () => openWorkspace(testId) : canOpenExternal ? () => {
                setWorkspaceTestId(testId);
                setView("externalWorkspace");
              } : undefined;

              return (
                <article
                  key={testId}
                  draggable={allowMove&&!test.isArchived}
                  onDragStart={e=>{
                    if(!allowMove||test.isArchived)return;
                    e.dataTransfer.effectAllowed="move";
                    e.dataTransfer.setData(dragType,moveIDs(testId).join(","));
                  }}
                  className={`${styles.listCard} ${external ? styles.listCardExternal : ""}`}
                  data-openable={open ? "" : undefined}
                  data-multi-mode={multiMode}
                  onClick={open ? event => { if (isCardClick(event)) open(); } : undefined}
                >
                  <div className={styles.listCardHead}>
                    {allowMove&&!test.isArchived&&<MoveTest title={getAdminTestTitle(test)} selected={marked.includes(testId)}
                      select={()=>mark(prev=>prev.includes(testId)?prev.filter(id=>id!==testId):[...prev,testId])}
                      move={()=>{setFolderError("");setDialog({mode:"move",ids:moveIDs(testId)});}}/>}
                    {multiMode && <span className={styles.multiBadge}>
                      {multiMode === "complex" ? <Boxes size={15} aria-hidden /> : <Layers3 size={15} aria-hidden />}
                      {multiMode === "complex" ? "Комплексный мультитест" : "Тематический мультитест"}
                    </span>}
                    {BFF_DEV && test.directionName && !(multiMode === "complex" && test.directionName === complexTestDirection.name) ? <span className={styles.catalogDirection}>
                      <BookOpen size={14} aria-hidden />{test.directionName}{explorer&&catalogSearch&&test.folderName?" › "+test.folderName:""}
                    </span> : null}
                    <h3 className={styles.listCardTitle}>{getAdminTestTitle(test)}</h3>
                    {BFF_DEV ? <p className={styles.panelHint}>{external ? "Внешний тест выбранного подразделения" : <>Владелец: {test.ownerDivisionName}<br />{test.isArchived?"Архивирован":test.isOwner?"Свой тест":test.isAttached?"Общее подключение":"Доступен в банке"}{test.origin?" · независимая копия":""} · {test.questionLimit != null ? `выдаётся ${test.questionLimit} из ${test.questionCount}` : `${test.questionCount} вопросов`}</>}</p> : null}
                  </div>
                  <AdminTestCardSchedule
                    external={external}
                    date={test.date}
                    startDate={test.startDate}
                    endDate={test.endDate}
                    timeLimitMinutes={test.timeLimitMinutes}
                  />

                  <div className={styles.catalogAccess}>
                    <AdminTestStatusBadge status={status} />
                  {!external && (!BFF_DEV || (test.isAttached && !test.isArchived)) ? (
                    <div className={styles.togglesRow}>
                      <ReadOnlyControl><Toggle
                        id={`admin-test-published-${testId}`}
                        label="Видимость теста"
                        variant="success"
                        checked={published}
                        disabled={toggleBusy === `${testId}-published` || (BFF_DEV && !test.actions?.can_edit_settings)}
                        onChange={(checked) =>
                          handleTogglePublished(testId, checked)
                        }
                      /></ReadOnlyControl>
                      <ReadOnlyControl><Toggle
                        id={`admin-test-visible-${testId}`}
                        label="Показ ответов студентам"
                        variant="success"
                        checked={visible}
                        disabled={toggleBusy === `${testId}-visible` || (BFF_DEV && !test.actions?.can_edit_settings)}
                        onChange={(checked) =>
                          handleToggleVisible(testId, checked)
                        }
                      /></ReadOnlyControl>
                    </div>
                  ) : external ? (
                    <p className={styles.externalNotice}>
                      {BFF_DEV ? "Результаты внешнего теста хранятся в выбранном подразделении." : "Внешний тест CPM-LMS — редактирование недоступно."}
                    </p>
                  ) : null}

                  </div>
                  <div className={styles.catalogActions}>
                  <AdminTestCardActions
                    external={external}
                    canEditClassic={!BFF_DEV || Boolean(test.actions?.can_edit_metadata||test.actions?.can_edit_settings)}
                    canEditNew={!test.multiMode && (!BFF_DEV || Boolean(test.actions?.can_edit_metadata))}
                    canDelete={external && BFF_DEV ? Boolean(test.externalActions?.can_delete) : !BFF_DEV}
                    canOpenExternal={canOpenExternal}
                    onOpen={open}
                    onEditClassic={() => {
                      void openTest(testId, "edit");
                    }}
                    onEditNew={() => {
                      void openDraftFromTest(testId);
                    }}
                    onDelete={() => {
                      if (external) {
                        openExternalDeleteDialog(test);
                      } else {
                        void handleDelete(testId);
                      }
                    }}
                  />
                  {BFF_DEV ? <div className={styles.listCardActions}>
                    {test.actions?.can_attach ? <Button size="sm" variant="ghost" disabled={actionBusy===test.id} onClick={()=>void runCatalogAction(test,"attach")}>Подключить</Button> : null}
                    {test.actions?.can_copy ? <Button size="sm" variant="ghost" disabled={actionBusy===test.id} onClick={()=>void runCatalogAction(test,"copy")}>Независимая копия</Button> : null}
                    {test.actions?.can_detach ? <Button size="sm" variant="ghost" disabled={actionBusy===test.id} onClick={()=>void runCatalogAction(test,"detach")}>Снять подключение</Button> : null}
                    {test.actions?.can_manage_bank ? <Button size="sm" variant="ghost" disabled={actionBusy===test.id} onClick={()=>void runCatalogAction(test,test.bankAvailable?"bank-close":"bank-open")}>{test.bankAvailable?"Закрыть банк":"Открыть в банк"}</Button> : null}
                    {test.actions?.can_archive ? <Button size="sm" variant="ghost" disabled={actionBusy===test.id} onClick={()=>void runCatalogAction(test,test.isArchived?"restore":"archive")}>{test.isArchived?"Восстановить":"Архивировать"}</Button> : null}
                  </div> : null}
                  </div>
                </article>
              );
            })}
          </div>

          <AdminListPaginationBar
            pagination={{ page: activePage, limit: PAGE_SIZE, total: totalItems, totalPages,
              hasPrev: activePage > 1, hasNext: activePage < totalPages }}
            onPageChange={setCurrentPage}
          />
        </>
      )}
    </div>
  );
}
