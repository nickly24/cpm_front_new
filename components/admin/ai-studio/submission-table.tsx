import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Table2,
  Search,
  ChevronDown,
} from "lucide-react";
import type { Message, studioApi } from "./client";
import s from "./submission-table.module.css";

const pageSize = 10;
const format = new Intl.DateTimeFormat("ru-RU", {
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Moscow",
});
const statusLabels: Record<string, string> = {
  queued: "В очереди",
  processing: "Расчёт",
  retrying: "Повтор",
  failed: "Ошибка",
};
type Props = { message: Message; chat: string; api: ReturnType<typeof studioApi> };

export function SubmissionTable({ message, chat, api }: Props) {
  const [rows, setRows] = useState(message.rows);
  const [open, setOpen] = useState(!!message.rows);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [asc, setAsc] = useState(false);
  const [page, setPage] = useState(0);
  const pending = useRef<AbortController | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    const matches = (rows ?? []).filter((r) => r.name.toLowerCase().includes(q));
    if (asc) matches.sort((a, b) => (a.score ?? Infinity) - (b.score ?? Infinity));
    return matches;
  }, [asc, query, rows]);
  const last = Math.max(0, Math.ceil(filtered.length / pageSize) - 1);
  const start = page * pageSize;
  function go(value: number) {
    setPage(value);
    if (scroller.current) scroller.current.scrollTop = 0;
  }
  async function toggle() {
    if (rows) {
      setOpen(!open);
      return;
    }
    const ctl = new AbortController();
    pending.current = ctl;
    setLoading(true);
    setError("");
    try {
      const current = await api.submissions(chat, message.id, ctl.signal);
      setRows(current.rows);
      setOpen(true);
    } catch (e) {
      if (!ctl.signal.aborted) setError(e instanceof Error ? e.message : "Не удалось открыть сдачи");
    } finally {
      setLoading(false);
    }
  }
  return (
    <section className={s.panel} aria-label="Сдачи теста">
      <button className={s.toggle} onClick={toggle} disabled={loading} aria-expanded={open}>
        <Table2 size={16} />
        {loading ? "Загружаю все сдачи…" : rows ? "Все сдачи · " + rows.length : "Показать все сдачи"}
        <ChevronDown size={16} />
      </button>
      {error && <div role="alert">{error}</div>}
      {open && rows && (
        <>
          <div className={s.bar}>
            <label>
              <Search size={15} />
              <input
                type="search"
                aria-label="Поиск среди всех сдач"
                placeholder="Найти ученика"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  go(0);
                }}
              />
            </label>
            <span>{message.rows ? "На момент ответа" : "На момент открытия"}</span>
          </div>
          <div className={s.list} ref={scroller}>
            <table>
              <thead>
                <tr>
                  <th>Ученик</th>
                  <th aria-sort={asc ? "ascending" : "descending"}>
                    <button
                      onClick={() => {
                        setAsc(!asc);
                        go(0);
                      }}
                    >
                      Балл {asc ? <ArrowUp size={13} /> : <ArrowDown size={13} />}
                    </button>
                  </th>
                  <th>Сдано, МСК</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(start, start + pageSize).map((r, i) => (
                  <tr key={i}>
                    <td>{r.name}</td>
                    <td>{r.score === null ? (statusLabels[r.status] ?? "Нет оценки") : r.score + "%"}</td>
                    <td>{r.at ? format.format(new Date(r.at)) : "—"}</td>
                  </tr>
                ))}
                {!filtered.length && (
                  <tr>
                    <td colSpan={3}>{rows.length ? "Совпадений нет" : "Сдач пока нет"}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {!!filtered.length && (
            <div className={s.pager}>
              <span aria-live="polite">
                {start + 1}–{Math.min(start + pageSize, filtered.length)} из {filtered.length}
              </span>
              <button aria-label="Первые сдачи" disabled={page === 0} onClick={() => go(0)}>
                <ChevronsLeft size={16} />
              </button>
              <button
                aria-label="Предыдущая страница сдач"
                disabled={page === 0}
                onClick={() => go(page - 1)}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                aria-label="Следующая страница сдач"
                disabled={page === last}
                onClick={() => go(page + 1)}
              >
                <ChevronRight size={16} />
              </button>
              <button aria-label="Последняя страница сдач" disabled={page === last} onClick={() => go(last)}>
                <ChevronsRight size={16} />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
