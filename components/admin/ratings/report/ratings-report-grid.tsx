"use client";

import styles from "./ratings-report.module.css";
import { ReportPicker } from "./report-picker";
import { groupColumns, organizeColumns, type GridColumn } from "./report-columns";
import type {
  RatingsReportColumn,
  RatingsReportSortDir,
  RatingsReportSortKey,
  RatingsReportStudent,
  RatingsReportValue,
} from "@/lib/admin/ratings-report-types";
import {
  formatScore,
  valueMapKey,
} from "@/lib/admin/ratings-report-utils";
import { buildReportGroupFilterOptions } from "@/lib/reports/report-group-filter";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  ArrowDown, ArrowUp, ArrowUpDown, ChartNoAxesColumn, ChevronRight, ChevronsLeftRight, ChevronsRightLeft, ClipboardList, Columns3,
  GraduationCap, NotebookPen, RotateCcw, School, Search, Users, X,
} from "lucide-react";
import {
  memo, useCallback, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore,
  type CSSProperties,
} from "react";

export interface RatingsReportGridFilterOptions {
  classes: { value: string; label: string }[];
  schools: { value: string; label: string }[];
  groups: { value: string; label: string }[];
}

interface RatingsReportGridProps {
  students: RatingsReportStudent[];
  showPlace?: boolean;
  columns: RatingsReportColumn[];
  valueMap: Map<string, RatingsReportValue>;
  sortKey: RatingsReportSortKey;
  sortDir: RatingsReportSortDir;
  onSort: (key: RatingsReportSortKey) => void;
  searchFio: string;
  onSearchFioChange: (value: string) => void;
  classFilter: string;
  onClassFilterChange: (value: string) => void;
  schoolFilter: string;
  onSchoolFilterChange: (value: string) => void;
  groupFilter: string;
  onGroupFilterChange: (value: string) => void;
  filterOptions: RatingsReportGridFilterOptions | null;
}

const sectionIcons = {
  summary: ChartNoAxesColumn, homework: NotebookPen, exam: GraduationCap,
  test: ClipboardList,
};

const narrowScreen = "(max-width: 640px)";
function watchWidth(change: () => void) {
  const query = window.matchMedia?.(narrowScreen);
  query?.addEventListener("change", change);
  return () => query?.removeEventListener("change", change);
}
const isNarrow = () => window.matchMedia?.(narrowScreen).matches ?? false;
const desktop = () => false;

const rowHeight = 44;
const detailWidth = 112;
function columnWidth(column: RatingsReportColumn) {
  if (column.key === "sum_homework") return 164;
  if (column.key === "sum_exams") return 110;
  if (column.kind === "summary") return 90;
  if (column.kind === "test_direction") return column.label.length > 24 ? 178 : 136;
  return detailWidth;
}

const shortDate = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
function subtitle(text: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const date = new Date(text);
  return Number.isNaN(date.valueOf()) ? text : shortDate.format(date);
}

function columnTitle(column: GridColumn) {
  if (column.key === "sum_homework") return "Домашние задания · Средний балл";
  if (column.key === "sum_exams") return "Экзамены · Средний балл";
  if (column.key === "sum_tests") return "Тесты · Средний балл";
  if (column.kind === "test_direction") return `${column.label} · Средний балл за тесты`;
  return [column.label, column.subtitle, column.group_label].filter(Boolean).join(" · ");
}

type Sorting = Pick<RatingsReportGridProps, "sortKey" | "sortDir" | "onSort">;
function SortButton({ field, label, sorting }: {
  field: RatingsReportSortKey;
  label: string;
  sorting: Sorting;
}) {
  const active = sorting.sortKey === field;
  const Icon = !active ? ArrowUpDown : sorting.sortDir === "asc" ? ArrowUp : ArrowDown;
  return (
    <button type="button" className={styles.sort} data-active={active} onClick={() => sorting.onSort(field)}>
      {label}<Icon size={13} aria-hidden />
    </button>
  );
}

function sortState(field: RatingsReportSortKey, sorting: Sorting) {
  if (sorting.sortKey !== field) return undefined;
  return sorting.sortDir === "asc" ? "ascending" : "descending";
}

// The same widths drive the colgroup, virtualized score cells and jumps.
// Keep all headings mounted so the sticky bands and table width never shift.
const GridHeader = memo(function GridHeader({
  columns, showPlace, target, expanded, onToggle, ...sorting
}: Sorting & {
  columns: GridColumn[];
  showPlace: boolean;
  target: string;
  expanded: ReadonlySet<string>;
  onToggle: (key: string) => void;
}) {
  const groups = useMemo(() => groupColumns(columns), [columns]);
  const hasTotal = columns.some(column => column.key === "sum_final");
  return (
    <thead>
      <tr>
        {showPlace && <th className={styles.place} scope="col" rowSpan={2}>Место</th>}
        <th className={styles.name} scope="col" rowSpan={2} aria-sort={sortState("fio", sorting)}>
          <SortButton field="fio" label="ФИО" sorting={sorting} />
          {!hasTotal && <SortButton field="final" label="Итог" sorting={sorting} />}
        </th>
        <th className={styles.group} scope="col" rowSpan={2} aria-sort={sortState("group", sorting)}>
          <SortButton field="group" label="Группа" sorting={sorting} />
        </th>
        <th scope="col" rowSpan={2} aria-sort={sortState("class", sorting)}>
          <SortButton field="class" label="Класс" sorting={sorting} />
        </th>
        <th className={styles.school} scope="col" rowSpan={2} aria-sort={sortState("school", sorting)}>
          <SortButton field="school" label="Школа" sorting={sorting} />
        </th>
        {groups.map(group => {
          const Icon = sectionIcons[group.kind];
          const parent = group.toggleKey;
          const caption = <><Icon size={15} aria-hidden /><span>{group.label}</span></>;
          return (
            <th key={group.firstColumnKey} scope="colgroup" colSpan={group.count}
              className={styles.band} data-kind={group.kind} title={group.label}>
              {parent ? (
                <button type="button" onClick={() => onToggle(parent)} aria-expanded={expanded.has(parent)}
                  title={`${expanded.has(parent) ? "Свернуть" : "Развернуть"} · ${group.label}`}>
                  {caption}{expanded.has(parent) && <ChevronsRightLeft size={14} aria-hidden />}
                </button>
              ) : <span>{caption}</span>}
            </th>
          );
        })}
      </tr>
      <tr>
        {columns.map((column, index) => (
          <th key={column.key} data-index={index} scope="col" title={columnTitle(column)}
            className={styles.column} data-target={target === column.key}
            data-band={column.band} data-open={expanded.has(column.key)}
            aria-sort={column.key === "sum_final" ? sortState("final", sorting) : undefined}>
            {column.fold ? (
              <button className={styles.fold} type="button" onClick={() => onToggle(column.key)}
                aria-expanded={expanded.has(column.key)} aria-label={`${column.fold.name} · Средний балл`}
                title={`${expanded.has(column.key) ? "Свернуть" : "Развернуть"} · ${column.fold.name} (${column.fold.count})`}>
                <span>{column.label}</span>
                <span className={styles.count}>{column.fold.count}<ChevronRight size={13} aria-hidden /></span>
              </button>
            ) : column.key === "sum_final" ? (
              <SortButton field="final" label={column.label} sorting={sorting} />
            ) : (
              <>
                <span>{column.label}</span>
                {column.subtitle && <small>{subtitle(column.subtitle)}</small>}
              </>
            )}
          </th>
        ))}
      </tr>
    </thead>
  );
});

export function RatingsReportGrid({
  students, showPlace = students.some(student => student.place !== undefined), columns: source, valueMap,
  sortKey, sortDir, onSort, searchFio, onSearchFioChange, classFilter, onClassFilterChange,
  schoolFilter, onSchoolFilterChange, groupFilter, onGroupFilterChange, filterOptions,
}: RatingsReportGridProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const narrow = useSyncExternalStore(watchWidth, isNarrow, desktop);
  const placeWidth = showPlace ? (narrow ? 44 : 54) : 0;
  const nameWidth = narrow ? 142 : 240;
  const pinnedWidth = placeWidth + nameWidth;
  const groupWidth = 118;
  const classWidth = 70;
  const schoolWidth = 116;
  const profileWidth = pinnedWidth + groupWidth + classWidth + schoolWidth;
  const [target, setTarget] = useState("all");
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
  const allColumns = useMemo(() => organizeColumns(source), [source]);
  const columns = useMemo(() => allColumns.filter(column =>
    !column.parentKey || expanded.has(column.parentKey)
  ), [allColumns, expanded]);
  const foldKeys = useMemo(() => allColumns.filter(column => column.fold).map(column => column.key), [allColumns]);
  const anyExpanded = foldKeys.some(key => expanded.has(key));
  const foldLabel = anyExpanded ? "Свернуть всё" : "Развернуть всё";
  const FoldIcon = anyExpanded ? ChevronsRightLeft : ChevronsLeftRight;

  const filters = useMemo(() => {
    const groups = buildReportGroupFilterOptions(filterOptions?.groups ?? []);
    groups[0].label = "Все группы";
    return {
      groups,
      classes: [{ value: "all", label: "Все классы" }, ...(filterOptions?.classes ?? [])],
      schools: [{ value: "all", label: "Все школы" }, ...(filterOptions?.schools ?? [])],
    };
  }, [filterOptions]);
  const jumpOptions = useMemo(() => [
    { value: "all", label: "В начало таблицы" },
    ...allColumns.map(column => ({ value: column.key, label: columnTitle(column) })),
  ], [allColumns]);
  const filtered = Boolean(searchFio) || groupFilter !== "all" || classFilter !== "all" || schoolFilter !== "all";
  function resetFilters() {
    onSearchFioChange("");
    onGroupFilterChange("all");
    onClassFilterChange("all");
    onSchoolFilterChange("all");
  }

  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [searchFio, classFilter, schoolFilter, groupFilter, sortKey, sortDir]);

  const rows = useVirtualizer({
    count: students.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 12,
  });
  const getColumnKey = useCallback((index: number) => columns[index].key, [columns]);
  const scores = useVirtualizer({
    horizontal: true,
    count: columns.length,
    getScrollElement: () => scrollRef.current,
    getItemKey: getColumnKey,
    paddingStart: profileWidth,
    estimateSize: index => columnWidth(columns[index]),
    overscan: 5,
  });
  // A jump may first have to mount a collapsed column. Measure only once
  // the matching headings and virtualizer are using the same column list.
  const [jump, setJump] = useState<{ key: string; toggle?: boolean } | null>(null);
  const handledJump = useRef<typeof jump>(null);
  useLayoutEffect(() => {
    const pane = scrollRef.current;
    if (!pane || !jump || handledJump.current === jump) return;
    handledJump.current = jump;
    const index = columns.findIndex(c => c.key === jump.key);
    const header = pane.querySelector<HTMLElement>(`th[data-index="${index}"]`);
    if (!header) {
      pane.scrollLeft = 0;
      return;
    }
    const start = header.offsetLeft - pinnedWidth;
    if (!jump.toggle) {
      pane.scrollLeft = start;
      return;
    }
    // Keep the average in view and reveal up to three adjacent results.
    // On a phone there may only be room for a single result under the sticky band.
    const opening = expanded.has(jump.key);
    const details = opening ? Math.min(3, columns[index].fold?.count ?? 0) : 0;
    const room = pane.clientWidth - pinnedWidth;
    const first = header.offsetLeft + header.offsetWidth;
    if (details && room < header.offsetWidth + detailWidth) {
      pane.scrollLeft = first - pinnedWidth;
    } else {
      const reveal = first + details * detailWidth - pane.clientWidth;
      pane.scrollLeft = Math.min(start, Math.max(pane.scrollLeft, reveal));
    }
  }, [jump, columns, expanded, pinnedWidth]);

  function jumpToColumn(key: string) {
    const parent = allColumns.find(column => column.key === key)?.parentKey;
    if (parent) setExpanded(previous => new Set(previous).add(parent));
    setTarget(key);
    setJump({ key });
  }

  const toggle = useCallback((key: string) => {
    const next = new Set(expanded);
    if (next.has(key)) {
      next.delete(key);
      if (allColumns.find(column => column.key === target)?.parentKey === key) setTarget(key);
    } else {
      next.add(key);
    }
    setJump({ key, toggle: true });
    setExpanded(next);
  }, [expanded, allColumns, target]);

  function toggleAll() {
    setExpanded(new Set(anyExpanded ? [] : foldKeys));
    setTarget("all");
    setJump({ key: "all" });
  }

  const virtualColumns = scores.getVirtualItems();
  const startColumn = virtualColumns[0]?.index ?? 0;
  const endColumn = (virtualColumns.at(-1)?.index ?? -1) + 1;
  const visibleColumns = columns.slice(startColumn, endColumn);
  const virtualRows = rows.getVirtualItems();
  const paddingTop = virtualRows[0]?.start ?? 0;
  const paddingBottom = rows.getTotalSize() - (virtualRows.at(-1)?.end ?? 0);
  const colSpan = (showPlace ? 5 : 4) + columns.length;

  return (
    <>
      <div role="group" aria-label="Фильтры отчёта" className={styles.filters}>
        <div className={styles.search}>
          <Search size={17} aria-hidden />
          <input type="text" aria-label="Поиск по ФИО" placeholder={narrow ? "ФИО или ID" : "Поиск по ФИО или ID"}
            value={searchFio} onChange={event => onSearchFioChange(event.target.value)} />
          {searchFio && (
            <button type="button" aria-label="Очистить поиск" onClick={() => onSearchFioChange("")}>
              <X size={16} aria-hidden />
            </button>
          )}
        </div>
        <div className={styles.selects}>
          <ReportPicker label="Фильтр по группе" icon={Users} options={filters.groups}
            value={groupFilter} onChange={onGroupFilterChange} />
          <ReportPicker label="Фильтр по классу" icon={GraduationCap} options={filters.classes}
            value={classFilter} onChange={onClassFilterChange} />
          <ReportPicker label="Фильтр по школе" icon={School} options={filters.schools}
            value={schoolFilter} onChange={onSchoolFilterChange} />
        </div>
        <button type="button" className={styles.iconButton} title="Сбросить фильтры" aria-label="Сбросить фильтры"
          onClick={resetFilters} disabled={!filtered}>
          <RotateCcw size={16} aria-hidden />
        </button>
        <div className={styles.jump}>
          {foldKeys.length > 0 && (
            <button type="button" className={styles.iconButton} aria-label={foldLabel} title={foldLabel} onClick={toggleAll}>
              <FoldIcon size={18} aria-hidden />
            </button>
          )}
          <ReportPicker label="Перейти к столбцу" placeholder="К столбцу" icon={Columns3}
            options={jumpOptions} value={target} onChange={jumpToColumn} />
        </div>
      </div>
      <div ref={scrollRef} className={styles.viewport} tabIndex={0} role="region" aria-label="Результаты учеников"
        style={{ "--place": `${placeWidth}px`, "--pinned": `${pinnedWidth}px`, "--row": `${rowHeight}px` } as CSSProperties}>
        <table className={styles.grid} style={{ width: scores.getTotalSize() || profileWidth }}>
          <colgroup>
            {showPlace && <col style={{ width: placeWidth }} />}
            <col style={{ width: nameWidth }} />
            <col style={{ width: groupWidth }} />
            <col style={{ width: classWidth }} />
            <col style={{ width: schoolWidth }} />
            {columns.map(column => <col key={column.key} style={{ width: columnWidth(column) }} />)}
          </colgroup>
          <GridHeader columns={columns} showPlace={showPlace} sortKey={sortKey} sortDir={sortDir}
            onSort={onSort} target={target} expanded={expanded} onToggle={toggle} />
          <tbody>
            {paddingTop > 0 && (
              <tr aria-hidden><td colSpan={colSpan} style={{ height: paddingTop }} /></tr>
            )}
            {virtualRows.map(row => {
              const student = students[row.index];
              const school = student.school_short_name ?? student.school_name;
              return (
                <tr key={student.student_id} data-index={row.index}>
                  {showPlace && (
                    <td className={styles.place}><span data-place={student.place}>{student.place ?? "—"}</span></td>
                  )}
                  <td className={styles.name} title={student.full_name}><span>{student.full_name}</span></td>
                  <td className={styles.group}><span title={student.group_name ?? undefined}>{student.group_name ?? "—"}</span></td>
                  <td>{student.class ?? "—"}</td>
                  <td className={styles.school}><span title={student.school_name ?? school ?? undefined}>{school ?? "—"}</span></td>
                  {startColumn > 0 && <td aria-hidden colSpan={startColumn} />}
                  {visibleColumns.map(column => {
                    const cell = valueMap.get(valueMapKey(student.student_id, column.key));
                    const label = formatScore(cell?.score);
                    return (
                      <td key={column.key} title={cell?.status ? `${label} · ${cell.status}` : label}
                        data-kind={column.key === "sum_final" ? "final" : column.kind} data-target={target === column.key}
                        data-open={expanded.has(column.key)} data-band={column.band} data-empty={cell?.score == null} data-zero={cell?.score === 0}>
                        <div>{label}</div>
                      </td>
                    );
                  })}
                  {endColumn < columns.length && <td aria-hidden colSpan={columns.length - endColumn} />}
                </tr>
              );
            })}
            {paddingBottom > 0 && (
              <tr aria-hidden><td colSpan={colSpan} style={{ height: paddingBottom }} /></tr>
            )}
          </tbody>
        </table>
        {students.length === 0 && (
          <div className={styles.emptyReport} role="status">Нет учеников по выбранным фильтрам</div>
        )}
      </div>
    </>
  );
}
