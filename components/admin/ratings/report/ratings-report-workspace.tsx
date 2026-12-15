"use client";

import ratingReportStyles from "@/components/admin/ratings/report/ratings-report.module.css";
import { RatingsReportGrid } from "@/components/admin/ratings/report/ratings-report-grid";
import { RatingsReportToolbar } from "@/components/admin/ratings/report/ratings-report-toolbar";
import styles from "@/components/admin/tests/admin-tests.module.css";
import { LoadingState } from "@/components/ui/loading-state";
import { useCabinetChrome } from "@/contexts/cabinet-chrome-context";
import { fetchAdminRatingFreshness } from "@/lib/admin/admin-ratings-api";
import { fetchRatingsReport } from "@/lib/admin/ratings-report-api";
import { exportRatingsReportExcel } from "@/lib/admin/ratings-report-export";
import type {
  RatingsReportData,
  RatingsReportSortDir,
  RatingsReportSortKey,
} from "@/lib/admin/ratings-report-types";
import {
  buildValueMap,
  filterReportStudents,
  formatReportPeriod,
  sortReportStudents,
  uniqueFilterOptions,
} from "@/lib/admin/ratings-report-utils";
import type { ReportPeriodSelection } from "@/components/admin/attendance/report/period-modal";
import type { RatingsReportColumnKind } from "@/lib/admin/ratings-report-types";
import {
  filterRatingsColumns,
  filterRatingsValues,
  formatSupervisorPeriodLabel,
} from "@/lib/supervisor/supervisor-report-utils";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

interface RatingsReportWorkspaceProps {
  onBack: () => void;
  version?: string;
  title?: string;
  fileNamePrefix?: string;
  columnKinds?: RatingsReportColumnKind[];
  summaryKeys?: string[];
  periodSelection?: ReportPeriodSelection | null;
}

export function RatingsReportWorkspace({
  onBack,
  version,
  title,
  fileNamePrefix = "reyting",
  columnKinds,
  summaryKeys,
  periodSelection = null,
}: RatingsReportWorkspaceProps) {
  const { setImmersive } = useCabinetChrome();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<RatingsReportData | null>(null);
  const currentRequest = useRef<AbortController | null>(null);

  const [searchFio, setSearchFio] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [schoolFilter, setSchoolFilter] = useState("all");
  const [groupFilter, setGroupFilter] = useState("all");
  const [sortKey, setSortKey] = useState<RatingsReportSortKey>("final");
  const [sortDir, setSortDir] = useState<RatingsReportSortDir>("desc");

  useEffect(() => {
    setImmersive(true);
    return () => setImmersive(false);
  }, [setImmersive]);

  const loadReport = useCallback(async (silent = false) => {
    currentRequest.current?.abort();
    const controller = new AbortController();
    currentRequest.current = controller;
    const { signal } = controller;
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const response = await fetchRatingsReport(version, signal);
      if (signal.aborted) return;
      if (!response.status) throw new Error(response.error ?? "Не удалось загрузить отчёт");
      const allColumns = response.columns ?? [];
      const columns = filterRatingsColumns(allColumns, { kinds: columnKinds, summaryKeys, period: periodSelection });
      const values = response.values ?? [];
      const { versionId, revision } = response;
      setReport({
        versionId, revision, ratingFreshness: response.ratingFreshness, period: response.period ?? null,
        students: response.students ?? [], columns, message: response.message,
        values: columns.length === allColumns.length ? values : filterRatingsValues(values, columns),
      });

      // The live source check is independent of the immutable scores. Never
      // let a late result affect a new request or hide a successfully loaded grid.
      if (versionId && !response.ratingFreshness) {
        void fetchAdminRatingFreshness(versionId, signal).then(freshness => {
          if (!signal.aborted && freshness) setReport(prev => prev?.versionId === versionId
            ? { ...prev, ratingFreshness: freshness } : prev);
        }).catch(() => {
          if (!signal.aborted) setReport(prev => prev?.versionId === versionId ? {
            ...prev, ratingFreshness: {
              scope: "ratings", versionId, activeJobId: null, isStale: true, reason: "source_unavailable",
            },
          } : prev);
        });
      }
    } catch (err) {
      if (signal.aborted) return;
      if (!silent || [401, 403, 404, 409].includes((err as { status?: number })?.status ?? 0)) setReport(null);
      setError(err instanceof Error ? err.message : "Ошибка загрузки отчёта");
    } finally {
      if (!signal.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [columnKinds, periodSelection, summaryKeys, version]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadReport(), 0);
    return () => {
      window.clearTimeout(timer);
      currentRequest.current?.abort();
    };
  }, [loadReport]);

  const values = report?.values;
  const valueMap = useMemo(() => buildValueMap(values ?? []), [values]);
  const students = report?.students;
  const filterOptions = useMemo(
    () => (students ? uniqueFilterOptions(students) : null),
    [students],
  );

  const filteredStudents = useMemo(() => {
    if (!students) {
      return [];
    }
    const filtered = filterReportStudents(students, {
      searchFio,
      classFilter,
      schoolFilter,
      groupFilter,
    });
    return sortReportStudents(filtered, sortKey, sortDir);
  }, [students, searchFio, classFilter, schoolFilter, groupFilter, sortKey, sortDir]);

  const periodLabel = periodSelection
    ? formatSupervisorPeriodLabel(periodSelection)
    : formatReportPeriod(report?.period ?? null);
  const fileName = periodSelection
    ? `${fileNamePrefix}_${periodSelection.dateFrom}_${periodSelection.dateTo}.xlsx`
    : report?.period
      ? `${fileNamePrefix}_${report.period.date_from}_${report.period.date_to}.xlsx`
      : `${fileNamePrefix}_snapshot.xlsx`;

  const handleSort = (key: RatingsReportSortKey) => {
    if (sortKey === key) {
      setSortDir((value) => (value === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir(key === "fio" ? "asc" : "desc");
  };

  const handleExport = () => {
    if (!report) {
      return;
    }
    setExporting(true);
    try {
      exportRatingsReportExcel(report, filteredStudents, valueMap, fileName);
    } finally {
      window.setTimeout(() => setExporting(false), 300);
    }
  };

  if (loading) {
    return (
      <div className={ratingReportStyles.workspace}>
        <LoadingState label="Загрузка отчёта по рейтингу…" variant="panel" />
      </div>
    );
  }

  return (
    <div className={ratingReportStyles.workspace}>
      <RatingsReportToolbar
        onBack={onBack}
        title={title}
        periodLabel={periodLabel}
        fileName={fileName}
        freshness={report?.ratingFreshness}
        checking={Boolean(report?.versionId && !report.ratingFreshness && !error)}
        studentTotal={students?.length}
        rowCountLabel={String(filteredStudents.length)}
        columnCountLabel={String(report?.columns.length ?? 0)}
        onExport={handleExport}
        onRefresh={() => void loadReport(true)}
        exporting={exporting}
        refreshing={refreshing}
      />

      {error ? <p className={styles.errorText}>{error}</p> : null}

      {!error && report && report.students.length === 0 ? (
        <div className={ratingReportStyles.emptyReport}>
          <p>{report.message ?? "Рейтинг ещё не рассчитан за выбранный период."}</p>
        </div>
      ) : null}

      {report && report.students.length > 0 ? (
        <RatingsReportGrid
          showPlace={report.students.some(student => student.place !== undefined)}
          students={filteredStudents}
          columns={report.columns}
          valueMap={valueMap}
          sortKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
          searchFio={searchFio}
          onSearchFioChange={setSearchFio}
          classFilter={classFilter}
          onClassFilterChange={setClassFilter}
          schoolFilter={schoolFilter}
          onSchoolFilterChange={setSchoolFilter}
          groupFilter={groupFilter}
          onGroupFilterChange={setGroupFilter}
          filterOptions={filterOptions}
        />
      ) : null}
    </div>
  );
}
