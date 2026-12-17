"use client";

import { foldersEnabled, type Folder } from "@/lib/bff/test-folders";
import { CatalogFolders } from "@/components/test-folders/catalog";
import { useCabinetChrome } from "@/contexts/cabinet-chrome-context";
import { usePullToRefresh, PullRefreshIndicator } from "../shared/pull-to-refresh";
import { BFF_DEV } from "@/lib/config";
import { TestAttemptScreen } from "@/components/student/tests/attempt/test-attempt-screen";
import { TestReviewScreen } from "@/components/student/tests/review/test-review-screen";
import { Search, X } from "lucide-react";
import { TestDetailPanel } from "@/components/student/tests/test-detail-panel";
import { TestsDesktopList } from "./tests-desktop-list";
import { TestsListItem } from "@/components/student/tests/tests-list-item";
import { TestsFeedEnd } from "./tests-feed-end";
import { useTestsFeed } from "./use-tests-feed";
import { TestsPagination } from "@/components/student/tests/tests-pagination";
import styles from "@/components/student/tests/tests.module.css";
import { LoadingState } from "@/components/ui/loading-state";
import {
  buildSessionMap,
  fetchDirections,
  fetchStudentAvailableTests,
  fetchTestsWithSessions,
  filterTestsBySearch,
  getTestId,
  getTestTitle,
} from "@/lib/student/tests-api";
import type {
  Direction,
} from "@/lib/student/tests-types";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { mergeLocalAttempt } from "@/lib/student/test-attempt-catalog";
import { listV2Bundles } from "@/lib/student/test-attempt-v2-store";

type TestsViewMode = "overview" | "catalog";

export function StudentTestsSection() {
  const feedScroll = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLElement>(null);
  const { setImmersive } = useCabinetChrome();
  const returnPosition = useRef<number | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchButton = useRef<HTMLButtonElement>(null);
  const [viewMode, setViewMode] = useState<TestsViewMode>("overview");
  const [ready,setReady]=useState(!foldersEnabled);
  useEffect(()=>{
    if(!foldersEnabled)return;
    const timer=window.setTimeout(()=>{
      if(new URLSearchParams(window.location.search).get("catalog")==="all")setViewMode("catalog");
      setReady(true);
    },0);
    return ()=>window.clearTimeout(timer);
  },[]);
  const [directions, setDirections] = useState<Direction[]>([]);
  const [directionName, setDirectionName] = useState("");
  const [folder,setFolder]=useState<Folder>();
  const [page, setPage] = useState(1);
  const [loadingDirections, setLoadingDirections] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setSearchQuery(searchTerm.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);
  const [selectedTestId, setSelectedTestId] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [attemptLaunch, setAttemptLaunch] = useState<{
    testId: string;
    testTitle: string;
    timeLimitMinutes?: number | null;
    resumeAttemptId?: string;
    isPractice?: boolean;
  } | null>(null);
  const [reviewLaunch, setReviewLaunch] = useState<{
    sessionId: string;
    testTitle: string;
  } | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const desktop = useMediaQuery("(min-width: 1024px)");
  const [desktopDetailOpen, setDesktopDetailOpen] = useState(false);
  const isMobileLayout = useMediaQuery("(max-width: 768px)");
  const fullScreen = Boolean(attemptLaunch || reviewLaunch || mobileSheetOpen && isMobileLayout);
  useEffect(() => {
    if (!fullScreen) return;
    setImmersive(true);
    return () => setImmersive(false);
  }, [fullScreen, setImmersive]);

  useEffect(() => {
    if (viewMode !== "catalog") {
      return;
    }

    let cancelled = false;

    async function loadDirections() {
      setLoadingDirections(true);
      setError(null);

      try {
        const data = await fetchDirections();
        if (cancelled) {
          return;
        }

        const list = Array.isArray(data) ? data : [];
        setDirections(list);

        if (list.length > 0) {
          setDirectionName((current) => current || list[0].name);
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
        if (!cancelled) {
          setLoadingDirections(false);
        }
      }
    }

    void loadDirections();

    return () => {
      cancelled = true;
    };
  }, [viewMode]);

  const explorer=BFF_DEV && foldersEnabled && viewMode==="catalog";
  const selectedDirection=directions.find(d=>d.id!==0&&d.name===directionName);
  const browsing=explorer&&!searchQuery.trim();
  const showFoldersOnly = browsing && !folder;
  const directionId=browsing?selectedDirection?.id:undefined;
  const folderId=directionId?folder?.id:undefined;
  const loadPage = useCallback(async (requestedPage: number, signal: AbortSignal) => {
    const limit = showFoldersOnly ? 1 : desktop ? 12 : isMobileLayout ? 6 : undefined;
    const filters = { signal, search: searchQuery, ...(explorer ? {folders:true,folderId,directionId} : {}) };
    const response = viewMode === "overview"
      ? await fetchStudentAvailableTests(requestedPage, limit, filters)
      : await fetchTestsWithSessions(explorer&&!browsing?"Все направления":directionName, requestedPage, limit, filters);
    signal.throwIfAborted();
    if(showFoldersOnly&&response.navigation) return {...response,tests:[],sessions:[],pagination:undefined};
    let loadedTests = Array.isArray(response.tests) ? response.tests : [];
    const localBundles = await listV2Bundles().catch(() => []);
    signal.throwIfAborted();
    const byTest = new Map(localBundles.map(bundle => [bundle.testId, bundle]));
    loadedTests = loadedTests.map(test => {
      const local = byTest.get(String(test.id));
      // Local delivery state must not reopen access revoked by the owner.
      if (!local || (BFF_DEV && (test.activeAttempt?.id !== local.attemptId || (!test.canResume && !test.canSubmitExpired && !test.canRequestHelp)))) return test;
      return mergeLocalAttempt(test, local);
    });
    if (viewMode === "overview" && !BFF_DEV && requestedPage === 1) {
      const ids = new Set(loadedTests.map(test => String(test.id)));
      for (const local of localBundles) {
        if (!ids.has(local.testId) && local.localStatus !== "uploaded") loadedTests.push(mergeLocalAttempt({ id: local.testId, title: local.testTitle, status: "running" }, local));
      }
    }
    if ((!isMobileLayout||explorer) && response.pagination?.total_pages && requestedPage > response.pagination.total_pages) setPage(response.pagination.total_pages);
    return { ...response, tests: loadedTests, sessions: Array.isArray(response.sessions) ? response.sessions : [] };
  }, [viewMode, directionName, isMobileLayout, desktop, searchQuery, explorer,browsing,folderId,directionId,showFoldersOnly]);
  const { tests, sessions, pagination, navigation, loading: loadingTests, error: testsError, hasNext, loadNext, retry, refreshChecking } = useTestsFeed({
    queryKey: JSON.stringify([desktop ? "desktop" : "compact", viewMode, viewMode === "catalog" ? directionName : "", searchQuery, folderId]),
    mobile: isMobileLayout && !explorer, page, enabled: ready && (viewMode === "overview" || Boolean(directionName)), revision: reloadToken, loadPage,
  });

  const refreshFeed = useCallback(() => setReloadToken(value => value + 1), []);
  const pullDistance = usePullToRefresh(feedScroll, { loading: loadingTests, disabled: desktop || Boolean(searchOpen || mobileSheetOpen || attemptLaunch || reviewLaunch), onRefresh: refreshFeed });

  const awaitingCalculation = tests.some(test => test.status === "checking");
  useEffect(() => {
    if (!BFF_DEV || !awaitingCalculation || attemptLaunch || reviewLaunch || mobileSheetOpen) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refreshChecking();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [awaitingCalculation, attemptLaunch, reviewLaunch, mobileSheetOpen, refreshChecking]);

  const sessionMap = useMemo(() => buildSessionMap(sessions), [sessions]);

  const filteredTests = useMemo(() => {
    if (BFF_DEV) return tests;
    return filterTestsBySearch(tests, searchTerm);
  }, [tests, searchTerm]);

  const effectiveSelectedTestId = filteredTests.some(test => getTestId(test) === selectedTestId)
    ? selectedTestId : filteredTests[0] ? getTestId(filteredTests[0]) : null;

  const resetFilters = useCallback(() => {
    setFolder(undefined);setSearchOpen(false);
    setSearchTerm(""); setSearchQuery("");
    setSelectedTestId(null); setPage(1);
  }, []);

  const selectedTest = useMemo(
    () =>
      filteredTests.find((test) => getTestId(test) === effectiveSelectedTestId) ?? null,
    [filteredTests, effectiveSelectedTestId],
  );

  const selectedSession = useMemo(() => {
    if (!selectedTest) {
      return null;
    }

    return sessionMap.get(getTestId(selectedTest)) ?? null;
  }, [selectedTest, sessionMap]);

  useEffect(() => {
    if (!isMobileLayout || !mobileSheetOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMobileLayout, mobileSheetOpen]);

  useEffect(() => {
    if (isMobileLayout) return;
    const timer = window.setTimeout(() => setMobileSheetOpen(false), 0);
    return () => window.clearTimeout(timer);
  }, [isMobileLayout]);

  const closeMobileSheet = useCallback(() => {
    setMobileSheetOpen(false);
  }, []);

  useEffect(() => {
    if (desktopDetailOpen || mobileSheetOpen || attemptLaunch || reviewLaunch || returnPosition.current === null) return;
    const top = returnPosition.current;
    returnPosition.current = null;
    if (!desktop && feedScroll.current) feedScroll.current.scrollTop = top; else window.scrollTo({ top, behavior: "instant" });
    // Repeat after overflow/focus cleanup so the browser cannot anchor us to the overlay.
    const frame = window.requestAnimationFrame?.(() => { if (!desktop && feedScroll.current) feedScroll.current.scrollTop = top; else window.scrollTo({ top, behavior: "instant" }); });
    return () => { if (frame !== undefined) window.cancelAnimationFrame(frame); };
  }, [desktop, desktopDetailOpen, mobileSheetOpen, attemptLaunch, reviewLaunch]);

  const handleSelectTest = useCallback(
    (testId: string) => {
      setSelectedTestId(testId);
      if (desktop) {
        returnPosition.current = window.scrollY;
        setDesktopDetailOpen(true);
        window.scrollTo({ top: 0, behavior: "instant" });
      } else if (isMobileLayout) {
        returnPosition.current = desktop ? window.scrollY : (feedScroll.current?.scrollTop ?? window.scrollY);
        setMobileSheetOpen(true);
      }
    },
    [desktop, isMobileLayout],
  );

  const handleStartTest = useCallback(
    (testId: string) => {
      const test = tests.find((item) => getTestId(item) === testId);
      if (!test) {
        return;
      }

      if (returnPosition.current === null) returnPosition.current = desktop ? window.scrollY : (feedScroll.current?.scrollTop ?? window.scrollY);
      setMobileSheetOpen(false);
      setAttemptLaunch({
        testId,
        testTitle: getTestTitle(test),
        timeLimitMinutes: test.timeLimitMinutes,
      });
    },
    [desktop, tests],
  );

  const handleResumeTest = useCallback(
    (testId: string, attemptId: string) => {
      const test = tests.find((item) => getTestId(item) === testId);
      if (!test) {
        return;
      }

      if (returnPosition.current === null) returnPosition.current = desktop ? window.scrollY : (feedScroll.current?.scrollTop ?? window.scrollY);
      setMobileSheetOpen(false);
      setAttemptLaunch({
        testId,
        testTitle: getTestTitle(test),
        timeLimitMinutes: test.timeLimitMinutes,
        resumeAttemptId: attemptId,
      });
    },
    [desktop, tests],
  );

  const handlePractice = useCallback(
    (testId: string) => {
      const test = tests.find((item) => getTestId(item) === testId);
      if (!test) {
        return;
      }

      if (returnPosition.current === null) returnPosition.current = desktop ? window.scrollY : (feedScroll.current?.scrollTop ?? window.scrollY);
      setMobileSheetOpen(false);
      setAttemptLaunch({
        testId,
        testTitle: getTestTitle(test),
        timeLimitMinutes: test.timeLimitMinutes,
        isPractice: true,
      });
    },
    [desktop, tests],
  );

  const handleViewAnswers = useCallback(
    (testId: string, sessionId: string) => {
      const test = tests.find((item) => getTestId(item) === testId);
      if (!test) {
        return;
      }

      if (returnPosition.current === null) returnPosition.current = desktop ? window.scrollY : (feedScroll.current?.scrollTop ?? window.scrollY);
      setMobileSheetOpen(false);
      setReviewLaunch({
        sessionId,
        testTitle: getTestTitle(test),
      });
    },
    [desktop, tests],
  );

  const openCatalog = useCallback(() => {
    setDesktopDetailOpen(false); resetFilters(); if(foldersEnabled&&BFF_DEV)setDirectionName("Все направления"); setViewMode("catalog");
  }, [resetFilters]);

  const backToOverview = useCallback(() => {
    setDesktopDetailOpen(false); resetFilters(); setViewMode("overview");
    setDirectionName("");
    setDirections([]);
  }, [resetFilters]);

  const handlePageChange = useCallback((nextPage: number) => {
    setPage(nextPage);
    if (feedScroll.current) feedScroll.current.scrollTop=0;
    setSelectedTestId(null);
    setMobileSheetOpen(false);
    if (desktop) window.scrollTo({ top: 0, behavior: "instant" }); else listRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [desktop]);

  const isOverview = viewMode === "overview";
  function changeSearch(value: string) {
    setSearchTerm(value);
    if (!value.trim()) setSearchQuery("");
    setPage(1);
    setSelectedTestId(null);
    if (feedScroll.current) feedScroll.current.scrollTop = 0;
  }
  function closeSearch() {
    changeSearch("");
    setSearchOpen(false);
    searchButton.current?.focus({ preventScroll: true });
  }
  return (
    <>
      {reviewLaunch ? (
        <TestReviewScreen
          sessionId={reviewLaunch.sessionId}
          testTitle={reviewLaunch.testTitle}
          onExit={() => setReviewLaunch(null)}
        />
      ) : null}

      {attemptLaunch ? (
        <TestAttemptScreen
          testId={attemptLaunch.testId}
          testTitle={attemptLaunch.testTitle}
          timeLimitMinutes={attemptLaunch.timeLimitMinutes}
          resumeAttemptId={attemptLaunch.resumeAttemptId}
          isPractice={attemptLaunch.isPractice}
          onExit={() => { setAttemptLaunch(null); setReloadToken(value => value + 1); }}
          onCompleted={() => {
            setAttemptLaunch(null);
            if (!attemptLaunch.isPractice) {
              setReloadToken((value) => value + 1);
            }
          }}
        />
      ) : null}

      <div className={styles.page} data-desktop-detail={desktop && desktopDetailOpen ? "true" : undefined} inert={Boolean(attemptLaunch || reviewLaunch)}>
        {!(desktop && desktopDetailOpen) && (
          <div className={styles.catalogHeader} data-open={searchOpen}>
            <nav className={desktop ? styles.desktopTabs : styles.viewTabs} aria-label="Каталог тестов" inert={searchOpen && !desktop || undefined}>
              <button type="button" aria-current={isOverview ? "page" : undefined} onClick={backToOverview}>Доступные</button>
              <button type="button" aria-current={!isOverview ? "page" : undefined} onClick={openCatalog}>Все тесты</button>
            </nav>
            <button type="button" className={styles.findToggle} ref={searchButton}
              aria-expanded={searchOpen} aria-label={searchOpen ? "Закрыть поиск" : "Поиск по названию"}
              onClick={() => searchOpen ? closeSearch() : setSearchOpen(true)}>
              {searchOpen ? <X size={21}/> : <Search size={21}/>}
            </button>
            {searchOpen && (
              <label className={styles.titleSearch}>
                <Search size={19} aria-hidden="true"/>
                <input type="search" autoFocus maxLength={100} enterKeyHint="search"
                  aria-label="Название теста" placeholder="Название теста" value={searchTerm}
                  onChange={event => changeSearch(event.target.value)}
                  onKeyDown={event => {
                    if (event.nativeEvent.isComposing) return;
                    if (event.key === "Escape") { event.preventDefault(); closeSearch(); }
                    if (event.key === "Enter") event.currentTarget.blur();
                  }}/>
              </label>
            )}
          </div>
        )}

        {error || testsError ? <div className={styles.alert} role="alert">{error || testsError}{(explorer||!isMobileLayout) && testsError ? <button type="button" onClick={retry}>Повторить загрузку</button> : null}</div> : null}
        {loadingDirections ? <LoadingState label="Загрузка направлений…" variant="inline" /> : null}
        {!isOverview && !loadingDirections && !directions.length && !error ? <p className={styles.listEmptyText}>Направления не найдены</p> : null}

        {!isMobileLayout && loadingTests ? (
          <LoadingState label="Загрузка тестов…" variant="inline" />
        ) : null}

        <div className={styles.layout}>
          <section className={styles.listPane} hidden={desktop && desktopDetailOpen} ref={listRef} aria-label="Список тестов" aria-busy={loadingTests}>
            {!isMobileLayout && !desktop ? <TestsPagination pagination={pagination} onPageChange={handlePageChange} disabled={loadingTests} /> : null}


            <div ref={feedScroll} className={styles.feedScroll} role="region" aria-label="Лента тестов" tabIndex={0}>

            <PullRefreshIndicator distance={pullDistance} loading={loadingTests && filteredTests.length > 0 && pullDistance > 0}/>
            {browsing&&navigation&&<CatalogFolders navigation={navigation} directions={directions} direction={selectedDirection} folder={folder}
              onOpen={(name,next)=>{setDirectionName(name||"Все направления");setFolder(next);handlePageChange(1);if(feedScroll.current)feedScroll.current.scrollTop=0;}}/>}
            {showFoldersOnly ? null : filteredTests.length > 0 ? (
              desktop ? <TestsDesktopList tests={filteredTests} sessions={sessionMap} onSelect={handleSelectTest}/> : <div className={styles.list} data-layout={isOverview ? "cards" : "rows"}>
                {filteredTests.map((test) => (
                  <TestsListItem
                    key={getTestId(test)}
                    test={test}
                    selected={(!isMobileLayout || mobileSheetOpen) && getTestId(test) === effectiveSelectedTestId}
                    onSelect={handleSelectTest}
                    showDirection
                  />
                ))}
              </div>
            ) : !loadingTests && !loadingDirections && (isOverview || directionName) ? (
              <div className={styles.listEmpty}>
                <p className={styles.listEmptyTitle}>
                  {isOverview && !searchQuery.trim()
                    ? "Сейчас нет доступных тестов"
                    : "Тесты не найдены"}
                </p>
                <p className={styles.listEmptyText}>
                  {isOverview && !searchQuery.trim()
                    ? "Когда откроется окно сдачи или останется незавершённая попытка, тест появится здесь."
                    : "Проверьте название или сократите запрос."}
                </p>
              </div>
            ) : null}

            {showFoldersOnly||browsing&&!filteredTests.length?null:isMobileLayout&&!explorer ? <TestsFeedEnd hasNext={hasNext} loading={loadingTests} error={testsError} paused={Boolean(mobileSheetOpen || attemptLaunch || reviewLaunch)} count={filteredTests.length} onLoad={loadNext} onRetry={retry} /> : (desktop||explorer) && pagination && pagination.total_pages <= 1 ? <p className={styles.desktopCount}>Тестов: {pagination.total_items}</p> : <TestsPagination pagination={pagination} onPageChange={handlePageChange} disabled={loadingTests} />}

            </div>
          </section>

          {!showFoldersOnly && !isMobileLayout && (!desktop || desktopDetailOpen) ? (
            <TestDetailPanel
              variant={desktop ? "page" : "inline"}
              onClose={() => setDesktopDetailOpen(false)}
              test={selectedTest}
              session={selectedSession}
              onStartTest={handleStartTest}
              onResumeTest={handleResumeTest}
              onPractice={handlePractice}
              onViewAnswers={handleViewAnswers}
            />
          ) : null}
        </div>

        {isMobileLayout && mobileSheetOpen && selectedTest ? (
          <>
            <button
              type="button"
              className={styles.mobileSheetOverlay}
              aria-label="Закрыть карточку теста"
              onClick={closeMobileSheet}
            />
            <TestDetailPanel
              variant="sheet"
              test={selectedTest}
              session={selectedSession}
              onClose={closeMobileSheet}
              onStartTest={handleStartTest}
              onResumeTest={handleResumeTest}
              onPractice={handlePractice}
              onViewAnswers={handleViewAnswers}
            />
          </>
        ) : null}
      </div>
    </>
  );
}
