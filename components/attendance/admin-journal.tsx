"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import type { VirtualItem } from "@tanstack/react-virtual";
import {
  Archive, CalendarDays, ChevronDown, Download, FileSpreadsheet, LockKeyhole,
  Palette, Pencil, Plus, RotateCcw, Search, SlidersHorizontal, Trash2, X,
} from "lucide-react";
import {
  journalTypeOptions, studentGroupLabel, studentSchoolLabel, type AttendanceType,
  type Day, type Entry, type Journal, type JournalFilters, type OwnDivision, type Student,
} from "@/lib/bff/attendance";
import { useBackdropDismiss } from "@/components/ui/dismissible-overlay";
import { todayISO } from "@/lib/schedule/utils";
import { AttendanceActivity } from "./activity";
import { Range } from "./shared";
import css from "./admin-journal.module.css";

interface Controls {
  divisions: OwnDivision[];
  division: number;
  setDivision: (value: number) => void;
  divisionLocked: boolean;
  from: string;
  to: string;
  setFrom: (value: string) => void;
  setTo: (value: string) => void;
  search: string;
  setSearch: (value: string) => void;
  filters: JournalFilters;
  setFilters: (filters: JournalFilters) => void;
  classes: number[];
  groups: Map<number, Student>;
  schools: Map<number, Student>;
  loading: boolean;
  locked: boolean;
  ready: boolean;
  edit: boolean;
  onReport?: () => void;
  onExport: () => void;
  onCreateDay: () => void;
  onTypes: () => void;
  onReload: () => void;
}

export function JournalControls(props: Controls) {
  const { filters, setFilters, search, setSearch, locked, loading } = props;
  const [expanded, setExpanded] = useState(false);
  const filterId = useId();
  const toolbarId = useId();
  const period = [props.from, props.to].map(iso => iso ? iso.split("-").reverse().join(".") : "…").join(" — ");
  const divisionName = props.divisions.find(d => d.id === props.division)?.name;
  const fields = [
    {
      key: "class", label: "Класс", all: "Все классы", none: "Класс не указан",
      options: props.classes.map(value => [String(value), String(value)] as const),
    },
    {
      key: "group", label: "Группа", all: "Все группы", none: "Без группы",
      options: [...props.groups].map(([id, s]) => [String(id), studentGroupLabel(s)] as const).sort(compareOptions),
    },
    {
      key: "school", label: "Школа", all: "Все школы", none: "Школа не указана",
      options: [...props.schools].map(([id, s]) => [String(id), studentSchoolLabel(s)] as const).sort(compareOptions),
    },
  ] as const;
  const applied = fields.filter(({ key }) => filters[key] !== "all");
  const reset = () => {
    setFilters({ class: "all", school: "all", group: "all" });
    setSearch("");
  };
  return <>
    <header className={css.header}>
      <div className={css.heading}>
        <h1>Посещаемость</h1>
        <p>Дни занятий, отметки и типы посещений подразделения</p>
      </div>
      <div className={css.actions}>
        {props.onReport && <button disabled={locked || loading} onClick={props.onReport} title="Отчёт" className={css.report}>
          <FileSpreadsheet size={17}/><span>Отчёт</span>
        </button>}
        <button disabled={!props.ready || loading} onClick={props.onExport} title="Экспорт XLSX" className={css.download}>
          <Download size={17}/><span>Экспорт XLSX</span>
        </button>
        <button disabled={loading} onClick={props.onTypes} aria-haspopup="dialog" className={css.typeButton}><Palette size={17}/>Типы посещений</button>
        {props.edit && <button disabled={locked || loading} className={css.primary} onClick={props.onCreateDay}>
          <Plus size={18}/>Создать день занятий
        </button>}
      </div>
    </header>
    <div className={css.controls}>
      <div className={css.toolbar} id={toolbarId} data-expanded={expanded}>
        <label className={css.search}>
          <Search aria-hidden size={18}/>
          <input type="search" aria-label="Поиск ученика" placeholder="Найти ученика" value={search}
            onChange={event => setSearch(event.target.value)}/>
        </label>
        <label className={css.division}>
          Подразделение журнала
          <select aria-label="Подразделение журнала" disabled={props.divisionLocked} value={props.division} onChange={e => props.setDivision(Number(e.target.value))}>
            {props.divisions.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
        <div className={css.dates}>
          <Range from={props.from} to={props.to} setFrom={props.setFrom} setTo={props.setTo} disabled={locked}/>
        </div>
        <button className={css.filterTrigger} aria-label="Фильтры" aria-expanded={expanded} aria-controls={filterId}
          onClick={() => setExpanded(current => !current)} data-active={applied.length > 0}>
          <SlidersHorizontal size={17}/>Фильтры{applied.length > 0 && <span>{applied.length}</span>}
        </button>
        <button title="Обновить журнал" aria-label="Обновить журнал" disabled={loading || locked}
          className={css.refresh} onClick={props.onReload}>
          {loading ? <AttendanceActivity label="Обновление журнала"/> : <RotateCcw size={17}/>}
        </button>
      </div>
      {!expanded && <button className={css.period} aria-controls={toolbarId} aria-expanded={false}
        title={divisionName} onClick={() => setExpanded(true)}>
        <CalendarDays size={15}/><span>{period}</span><span>{divisionName}</span><ChevronDown size={14}/>
      </button>}
      <div id={filterId} className={css.filters} hidden={!expanded}>
        {fields.map(field => <label key={field.key}>{field.label}
          <select aria-label={field.label} value={filters[field.key]} onChange={event => setFilters({ ...filters, [field.key]: event.target.value })}>
            <option value="all">{field.all}</option>
            <option value="none">{field.none}</option>
            {field.options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>)}
        <button onClick={reset}><X size={15}/>Сбросить фильтры</button>
      </div>
      {(!expanded && applied.length > 0) && <div className={css.chips} aria-label="Применённые фильтры">
        {applied.map(({ key, label, none, options }) => {
          const selected = filters[key];
          const text = selected === "none" ? none : label + " · " + (options.find(([id]) => id === selected)?.[1] ?? selected);
          return <button key={key} aria-label={`Убрать фильтр «${text}»`} onClick={() => setFilters({ ...filters, [key]: "all" })}>
            <span>{text}</span><X size={15}/>
          </button>;
        })}
        <button onClick={reset}>Сбросить фильтры</button>
      </div>}
    </div>
  </>;
}

function compareOptions(a: readonly [string, string], b: readonly [string, string]) {
  return a[1].localeCompare(b[1], "ru") || Number(a[0]) - Number(b[0]);
}

function JournalDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const backdrop = useBackdropDismiss<HTMLDialogElement>(onClose);
  const id = useId();
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (typeof node.showModal === "function") node.showModal();
    else node.open = true;
    return () => node.close?.();
  }, []);
  return <dialog className={css.dialog} ref={dialog} aria-labelledby={id} onCancel={onClose} {...backdrop}>
    <div>
      <div className={css.dialogHeader}>
        <h2 id={id}>{title}</h2>
        <button aria-label="Закрыть" onClick={onClose}><X size={19}/></button>
      </div>
      {children}
    </div>
  </dialog>;
}

function color(type: AttendanceType): CSSProperties {
  return { "--mark": type.color } as CSSProperties;
}

export function JournalTypes({ types, edit, disabled, onClose, onEdit, onArchive, children }: {
  types: AttendanceType[];
  edit: boolean;
  disabled: boolean;
  onClose: () => void;
  onEdit: (type?: AttendanceType) => void;
  onArchive: (type: AttendanceType) => void;
  children: ReactNode;
}) {
  const active = types.filter(t => t.is_active);
  const archive = types.filter(t => !t.is_active);
  const row = (t: AttendanceType) => <li key={t.id}>
    <span className={css.typeMark} style={color(t)}>{t.mark || t.name.slice(0, 1)}</span>
    <div>
      <strong>{t.name}{!t.is_active && " · архив"}</strong>
      <small>
        {t.counts_as_present ? "Присутствие" : t.counts_as_absent ? "Отсутствие" : "Без подсчёта присутствия"}
        {t.is_excused && " · уважительная причина"}{t.scan_default && " · для сканирования"}{t.zap_default && " · для отгулов"}
      </small>
    </div>
    {edit && <div className={css.typeActions}>
      <button aria-label="Изменить тип" title="Изменить тип" disabled={disabled} onClick={() => onEdit(t)}><Pencil size={16}/></button>
      {t.is_active && <button aria-label="Архивировать тип" title="Архивировать тип" disabled={disabled}
        onClick={() => onArchive(t)}><Archive size={16}/></button>}
    </div>}
  </li>;
  return <JournalDialog title="Типы посещений" onClose={onClose}>
    {edit && <button className={css.primary} disabled={disabled} onClick={() => onEdit()}><Plus size={17}/>Создать тип посещения</button>}
    {children}
    {active.length > 0 ? <ul className={css.types}>{active.map(row)}</ul> : <p>Нет активных типов посещений.</p>}
    {archive.length > 0 && <details className={css.archive}>
      <summary>Архив · {archive.length}</summary>
      <ul className={css.types}>{archive.map(row)}</ul>
    </details>}
  </JournalDialog>;
}

interface GridProps {
  journal: Journal;
  types: AttendanceType[];
  students: Student[];
  rosterCount: number;
  edit: boolean;
  mark: boolean;
  disabled: boolean;
  entry: (day: number, student: number) => Entry | undefined;
  onMark: (day: number, student: number, type: number) => void;
  onEdit: (day: Day) => void;
  onDelete: (day: Day) => void;
  scrollRef: RefObject<HTMLDivElement | null>;
  rows: VirtualItem[];
  measure: (node: HTMLTableRowElement | null) => void;
  paddingTop: number;
  paddingBottom: number;
}

function humanDate(iso: string) {
  return new Date(iso + "T12:00:00").toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}

export function JournalGrid({ scrollRef, ...props }: GridProps) {
  const { journal, students, types, rows, edit, disabled, mark, entry, onMark } = props;
  const [day, setDay] = useState<Day | null>(null);
  const today = todayISO();
  const legend = new Map<string, AttendanceType>();
  for (const { type } of journal.entries) legend.set(`${type.id}/${type.name}/${type.color}/${type.mark}`, type);
  const spacer = (height: number) => height > 0 && <tr aria-hidden="true"><td colSpan={1 + journal.days.length} style={{ height }}/></tr>;
  return <>
    <div className={css.meta}>
      <span aria-live="polite">Показано <strong>{students.length}</strong> из {props.rosterCount} учеников</span>
      {journal.days.length > 0 && <div className={css.legend} aria-label="Обозначения">
        {[...legend].map(([key, type]) => <span key={key}>
          <b style={color(type)}>{type.mark || type.name.slice(0, 1)}</b>{type.name}
        </span>)}
        <span><b>—</b>Не отмечен</span>
      </div>}
    </div>
    {!journal.days.length ? <div className={css.empty}>
      <CalendarDays size={28}/>
      <h2>В выбранном периоде нет дней занятий</h2>
      <p>{edit ? "Выберите другой период или создайте день занятий." : "Выберите другой период."}</p>
    </div> : <div className={css.scroll} ref={scrollRef} role="region" aria-label="Журнал посещаемости" tabIndex={0}>
      <table className={css.table}>
        <thead><tr>
          <th scope="col"><strong>Ученик</strong><small>Класс · Группа · Школа</small></th>
          {journal.days.map(d => {
            const date = new Date(d.date + "T12:00:00");
            const dateLabel = <>
              <span>{date.toLocaleDateString("ru-RU", { weekday: "short" })}</span>
              <strong>{date.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" })}{edit && <ChevronDown size={13}/>}</strong>
            </>;
            return <th key={d.id} scope="col" aria-label={d.date} data-today={d.date === today} title={humanDate(d.date)}>
              {edit ? <button disabled={disabled} aria-haspopup="dialog" aria-label={`День занятий, ${humanDate(d.date)}`}
                onClick={() => setDay(d)}>{dateLabel}</button> : dateLabel}
            </th>;
          })}
        </tr></thead>
        <tbody>
          {spacer(props.paddingTop)}
          {rows.map(row => {
            const student = students[row.index];
            const info = [student.class ?? "—", studentGroupLabel(student), studentSchoolLabel(student)].join(" · ");
            return <tr data-index={row.index} ref={props.measure} key={student.account_id}>
              <th scope="row">
                <strong>{student.full_name}</strong>
                <small title={student.school_name ?? undefined}>{info}</small>
              </th>
              {journal.days.map(d => {
                const item = entry(d.id, student.account_id);
                const linked = item?.zap_id != null;
                const label = (item?.type.name || "Не отмечен") + (linked ? " · отгул" : "");
                return <td key={d.id} data-today={d.date === today}>
                  <div className={css.cell} title={label} style={item ? color(item.type) : undefined} data-marked={Boolean(item)}>
                    <span>{item ? item.type.mark || item.type.name.slice(0, 1) : "—"}</span>
                    {linked && <LockKeyhole size={12} aria-label="Отгул"/>}
                    {mark ? <select aria-label={`Отметка ${student.full_name} ${d.date}`} value={item?.type.id ?? ""}
                      disabled={disabled || linked} title={label} onChange={e => onMark(d.id, student.account_id, Number(e.target.value))}>
                      <option value="">Не отмечен</option>
                      {journalTypeOptions(types, item).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select> : <span className={css.sr}>{label}</span>}
                  </div>
                </td>;
              })}
            </tr>;
          })}
          {spacer(props.paddingBottom)}
        </tbody>
      </table>
      {!students.length && <p className={css.noMatch}>{props.rosterCount ? "По выбранным фильтрам учеников нет." : "Доступных учеников пока нет."}</p>}
    </div>}
    {edit && day && <JournalDialog title={humanDate(day.date)} onClose={() => setDay(null)}>
      {day.comment && <p>{day.comment}</p>}
      <div className={css.dayActions}>
        <button className={css.primary} disabled={disabled} onClick={() => { setDay(null); props.onEdit(day); }}>
          <Pencil size={16}/>Изменить день
        </button>
        <button disabled={disabled || day.has_history} title={day.has_history ? "У дня сохранена история" : "Удалить пустой день"}
          onClick={() => { setDay(null); props.onDelete(day); }}><Trash2 size={16}/>Удалить день</button>
      </div>
      {day.has_history && <p>У дня сохранена история посещений. Удаление недоступно.</p>}
    </JournalDialog>}
  </>;
}
