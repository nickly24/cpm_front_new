"use client";

import Link from "next/link";
import { AdminAppearance } from "@/components/layout/admin-appearance";
import { studioReturnHref } from "@/lib/navigation/studio-return";
import { useAuth } from "@/contexts/AuthContext";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChartNoAxesColumn,
  Check,
  ClipboardList,
  Copy,
  History,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  PinOff,
  Plus,
  Search,
  Sparkles,
  Square,
  TrendingDown,
  Trophy,
  X,
} from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { studioApi, type Chat, type Message } from "./client";
import { SubmissionTable } from "./submission-table";
import { ResponseText } from "./response";
import s from "./studio.module.css";

const assistantName = "Винди 1.0";

function Windy({ thinking, time }: { thinking?: string; time?: number }) {
  return (
    <div className={s.bot}>
      <span aria-hidden className={thinking ? s.working : s.portrait} />
      <div>
        <span>{assistantName}</span>
        {time !== undefined && <time>{when(time)}</time>}
        {thinking && (
          <div role="status" className={s.thinking}>
            <span>{thinking}</span>
          </div>
        )}
      </div>
    </div>
  );
}

const prompts = [
  [ChartNoAxesColumn, "Быстрая сводка", "Дай краткую сводку по подразделению"],
  [Trophy, "Топ-10", "Покажи топ-10 учеников последнего рейтинга"],
  [TrendingDown, "Динамика", "Кто потерял больше всего мест в рейтинге?"],
  [ClipboardList, "Тесты", "Покажи последние тесты из каталога"],
] as const;

function groupOf(c: Chat) {
  if (c.pinned) return "Закреплённые";
  const day = new Date().setHours(0, 0, 0, 0);
  return c.updated >= day
    ? "Сегодня"
    : c.updated >= day - 86400000
      ? "Вчера"
      : c.updated >= day - 6 * 86400000
        ? "За неделю"
        : "Ранее";
}
const describe = (e: unknown) =>
  e instanceof Error && !(e instanceof TypeError)
    ? e.message
    : "Нет связи с AI студией. Проверьте подключение.";
const when = (at: number) => new Date(at).toLocaleTimeString("ru", { hour: "2-digit", minute: "2-digit" });

export function AIStudio() {
  const { user } = useAuth();
  if (user?.role !== "admin" || !user.context_revision) return null;
  return <Workspace key={user.context_revision} revision={user.context_revision} />;
}

function Workspace({ revision }: { revision: string }) {
  const [name, setName] = useState("");
  const [returnHref] = useState(studioReturnHref);
  const api = useMemo(() => studioApi(revision), [revision]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");
  const [partial, setPartial] = useState("");
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [away, setAway] = useState(false);
  const [copied, setCopied] = useState(0);
  const [reload, setReload] = useState(0);
  const feed = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const anchor = useRef<number | null>(null);
  const follow = useRef(true);
  const pending = useRef<AbortController | null>(null);
  const life = useRef<AbortController | null>(null);
  const selected = chats.find((c) => c.id === active);
  const empty = !messages.length && !sending && !loading;
  const busy = sending || loading;
  const buckets = Object.groupBy(
    chats.filter((c) => c.title.toLowerCase().includes(query.trim().toLowerCase())),
    groupOf,
  );

  useEffect(() => {
    const ctl = new AbortController();
    life.current = ctl;
    api
      .list(ctl.signal)
      .then(({ chats, firstName }) => {
        setName(firstName);
        setChats(chats);
        setReady(true);
      })
      .catch((e) => {
        if (!ctl.signal.aborted) setError(describe(e));
      });
    return () => {
      ctl.abort();
      pending.current?.abort();
    };
  }, [api, reload]);

  useLayoutEffect(() => {
    const el = feed.current;
    if (!el) return;
    if (anchor.current !== null) {
      el.scrollTop = el.scrollHeight - anchor.current;
      anchor.current = null;
    } else if (follow.current) el.scrollTop = el.scrollHeight;
  }, [messages, partial, status, sending]);
  useLayoutEffect(() => {
    const el = input.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = Math.min(el.scrollHeight, 145) + "px";
    }
  }, [draft, empty]);

  function remember(chat: Chat) {
    setChats((prev) =>
      [chat, ...prev.filter((c) => c.id !== chat.id)].sort(
        (a, b) => b.pinned - a.pinned || b.updated - a.updated,
      ),
    );
  }
  function bottom() {
    follow.current = true;
    setAway(false);
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }
  async function pin(chat: Chat) {
    try {
      remember(await api.pin(chat, life.current!.signal));
    } catch (e) {
      setError(describe(e));
    }
  }
  async function open(id?: string, older = false) {
    if (busy || pending.current) return;
    const ctl = new AbortController();
    pending.current = ctl;
    setLoading(true);
    setError("");
    if (!older) {
      setDrawer(false);
      setMessages([]);
      setMore(false);
      setDraft("");
      setActive(id || "");
      bottom();
    }
    try {
      if (!id) {
        const c = await api.create(ctl.signal);
        remember(c);
        setQuery("");
        setActive(c.id);
      } else {
        const page = await api.page(id, ctl.signal, older ? messages[0]?.id : undefined);
        if (older && feed.current) anchor.current = feed.current.scrollHeight - feed.current.scrollTop;
        setMessages((prev) => (older ? [...page.messages, ...prev] : page.messages));
        setMore(page.more);
      }
    } catch (e) {
      if (!ctl.signal.aborted) setError(describe(e));
    } finally {
      setLoading(false);
      pending.current = null;
      if (!older) input.current?.focus();
    }
  }
  async function send(raw: string) {
    const text = raw.trim();
    if (!text || busy || pending.current || !ready) return;
    const ctl = new AbortController();
    pending.current = ctl;
    const signal = ctl.signal;
    setError("");
    setSending(true);
    setDraft("");
    setStatus("Разбираю запрос");
    setPartial("");
    bottom();
    setMessages((prev) => [
      ...prev,
      { id: -1, content: text, role: "user", created: Date.now(), sources: [] },
    ]);
    let persisted = false,
      buffer = "",
      visible = "",
      final: Message | undefined;
    const pump = setInterval(() => {
      if (!buffer) return;
      const n = Math.max(3, Math.ceil(buffer.length / 10));
      visible += buffer.slice(0, n);
      buffer = buffer.slice(n);
      setPartial(visible);
    }, 22);
    try {
      let id = active;
      if (!id) {
        const c = await api.create(signal);
        remember(c);
        setActive(c.id);
        id = c.id;
        setQuery("");
      }
      await api.send(id, text, signal, (event) => {
        if (event.chat) remember(event.chat);
        if (event.user) {
          persisted = true;
          setMessages((prev) => [...prev.slice(0, -1), event.user!]);
        }
        if (event.status) setStatus(event.status);
        if (event.delta) buffer += event.delta;
        if (event.done) final = event.done;
      });
      while (buffer && !signal.aborted && !document.hidden) await new Promise((r) => setTimeout(r, 25));
      if (final) setMessages((prev) => [...prev, final!]);
    } catch (e) {
      if (!persisted) {
        setMessages((prev) => prev.filter((m) => m.id !== -1));
        setDraft(text);
      }
      setError(signal.aborted ? "Ответ остановлен" : describe(e));
    } finally {
      clearInterval(pump);
      pending.current = null;
      setSending(false);
      setStatus("");
      setPartial("");
    }
  }
  async function copy(m: Message) {
    try {
      await navigator.clipboard.writeText(m.content);
      setCopied(m.id);
      setTimeout(() => setCopied(0), 1500);
    } catch {
      setError("Не удалось скопировать ответ");
    }
  }
  return (
    <section
      className={s.studio}
      data-collapsed={collapsed}
      data-drawer={drawer}
      aria-label="AI студия"
      onKeyDown={(e) => {
        if (e.key === "Escape") setDrawer(false);
      }}
    >
      {drawer && <button className={s.shade} aria-label="Закрыть историю" onClick={() => setDrawer(false)} />}
      <aside className={s.history}>
        <div className={s.heading}>
          <Sparkles size={19} /> AI студия{" "}
          <button className={s.mobile} aria-label="Скрыть историю" onClick={() => setDrawer(false)}>
            <X size={18} />
          </button>
        </div>
        <button className={s.newChat} disabled={busy || !ready} onClick={() => open()}>
          <Plus size={17} />
          Новый чат
        </button>
        <label className={s.search}>
          <Search size={16} />
          <input
            type="search"
            placeholder="Поиск чатов"
            aria-label="Поиск чатов"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className={s.conversations}>
          {Object.entries(buckets).map(([title, items]) => (
            <section key={title}>
              <h2>{title}</h2>
              {items?.map((c) => (
                <div key={c.id} className={s.item} data-current={active === c.id}>
                  <button
                    title={c.title}
                    aria-label={"Открыть чат «" + c.title + "»"}
                    disabled={busy}
                    onClick={() => open(c.id)}
                  >
                    {c.title}
                  </button>
                  <button
                    onClick={() => pin(c)}
                    title={c.pinned ? "Открепить" : "Закрепить"}
                    aria-label={(c.pinned ? "Открепить " : "Закрепить ") + c.title}
                    data-pin={!!c.pinned}
                  >
                    {c.pinned ? (
                      <>
                        <Pin size={14} />
                        <PinOff size={14} />
                      </>
                    ) : (
                      <Pin size={14} />
                    )}
                  </button>
                </div>
              ))}
            </section>
          ))}
          {!Object.keys(buckets).length && (
            <div className={s.blank}>
              <MessageCircle size={21} />
              {query ? "Чаты не найдены" : ready ? "Здесь появятся ваши чаты" : "Загружаю чаты…"}
            </div>
          )}
        </div>
      </aside>
      <div className={s.main}>
        <header className={s.bar}>
          <button
            className={s.desktop}
            aria-label={collapsed ? "Показать чаты" : "Скрыть чаты"}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <button className={s.mobile} aria-label="История чатов" onClick={() => setDrawer(true)}>
            <History size={19} />
          </button>
          <span>{selected?.title || (collapsed ? "AI студия" : "")}</span>
          <div className={s.appearance}>
            <AdminAppearance />
          </div>
          <Link href={returnHref} className={s.back} prefetch={false} replace>
            <ArrowLeft size={16} aria-hidden /> Назад в кабинет
          </Link>
          <button
            className={s.plus}
            aria-label="Создать чат"
            disabled={busy || !ready}
            onClick={() => open()}
          >
            <Plus size={20} />
          </button>
        </header>
        {empty ? (
          <div className={s.hero}>
            <div className={s.mascot} role="img" aria-label="Винди в круглых очках с книгой и карандашом" />
            <h1>
              Здравствуйте{name ? ", " + name : ""}!<br />
              <span>Что разберём сегодня?</span>
            </h1>
          </div>
        ) : (
          <div
            className={s.feed}
            ref={feed}
            onScroll={(e) => {
              const el = e.currentTarget;
              follow.current = el.scrollHeight - el.clientHeight - el.scrollTop < 64;
              setAway(!follow.current);
              if (el.scrollTop < 36 && more && !busy && !error) void open(active, true);
            }}
          >
            <div className={s.thread}>
              {(more || loading) && (
                <button className={s.earlier} disabled={busy} onClick={() => open(active, true)}>
                  {loading ? "Загружаю…" : "Предыдущие сообщения"}
                </button>
              )}
              {messages.map((m) =>
                m.role === "user" ? (
                  <div className={s.user} key={m.id}>
                    {m.content}
                  </div>
                ) : (
                  <article className={s.answer} key={m.id}>
                    <Windy time={m.created} />
                    <div className={s.prose}>
                      <ResponseText text={m.content} />
                    </div>
                    {!!m.hasReport && <SubmissionTable message={m} chat={active} api={api} />}
                    <footer>
                      <button title="Скопировать" aria-label="Скопировать ответ" onClick={() => copy(m)}>
                        {copied === m.id ? <Check size={15} /> : <Copy size={15} />}
                      </button>
                      {m.sources.map((t) => (
                        <a
                          key={t}
                          href={
                            "/cabinet/admin/" +
                            (t === "Тесты" ? "tests" : t === "Рейтинг" ? "ratings" : "users")
                          }
                        >
                          {t}
                        </a>
                      ))}
                    </footer>
                  </article>
                ),
              )}
              {sending && (
                <article className={s.answer}>
                  <Windy thinking={partial ? undefined : status || "Обдумываю вопрос"} />
                  {partial && (
                    <div className={s.prose} data-stream>
                      <ResponseText text={partial} />
                    </div>
                  )}
                </article>
              )}
            </div>
          </div>
        )}
        <div className={s.controls} data-welcome={empty}>
          {away && !empty && (
            <button className={s.bottom} onClick={bottom} aria-label="К последнему сообщению">
              <ArrowDown size={16} />
            </button>
          )}
          {error && (
            <div className={s.error} role="alert">
              {error}
              {!ready ? (
                <button
                  onClick={() => {
                    setError("");
                    setReload(reload + 1);
                  }}
                >
                  Подключиться
                </button>
              ) : (
                messages.at(-1)?.role === "user" && (
                  <button
                    onClick={() => {
                      setDraft(messages.at(-1)!.content);
                      setError("");
                      input.current?.focus();
                    }}
                  >
                    Вернуть вопрос
                  </button>
                )
              )}
              <button aria-label="Закрыть" onClick={() => setError("")}>
                <X size={14} />
              </button>
            </div>
          )}
          <div className={s.composer}>
            <textarea
              ref={input}
              rows={1}
              maxLength={3500}
              aria-label="Сообщение"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Спросите об учениках, рейтинге или тестах…"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send(draft);
                }
              }}
            />
            <div>
              <span>
                <span className={s.portrait} aria-hidden />
                {assistantName}
              </span>
              {sending ? (
                <button
                  className={s.send}
                  aria-label="Остановить ответ"
                  onClick={() => pending.current?.abort()}
                >
                  <Square size={14} fill="currentColor" />
                </button>
              ) : (
                <button
                  className={s.send}
                  aria-label="Отправить"
                  disabled={!draft.trim() || !ready || loading}
                  onClick={() => send(draft)}
                >
                  <ArrowUp size={20} />
                </button>
              )}
            </div>
          </div>
          {empty && (
            <div className={s.prompts}>
              {prompts.map(([Icon, label, text]) => (
                <button key={label} title={text} disabled={!ready} onClick={() => send(text)}>
                  <Icon size={15} />
                  {label}
                </button>
              ))}
            </div>
          )}
          {empty && (
            <p className={s.notice}>
              Запросы обрабатывает AITUNNEL. Не отправляйте пароли и конфиденциальные данные.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
