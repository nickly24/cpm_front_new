"use client";
import { pick as randomWall } from "./walls";
import { useState, useEffect, useRef } from "react";
import {
  filterStudyCards,
  trainingStats,
  studyBatches,
} from "@/lib/training/exam-training";
import { shuffleCards } from "@/lib/training/training-utils";
import {
  CornerDownRight,
  Plus,
  Check,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Settings2,
  Funnel,
  Search,
  X,
  Pencil,
  Trash2,
  Share2,
  Send,
  Play,
  RotateCcw,
  Undo2,
  LockKeyhole,
  Layers,
  Library,
  ClipboardList,
  GraduationCap,
  Users,
  CheckCheck,
  CircleCheck,
  BookOpenCheck,
  MessageCircle,
  Clock3,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  SquareStack,
  Rotate3D,
  UserRound,
  ArrowUpRight,
} from "lucide-react";
const types = {
  manual: "Учебные",
  test: "Из теста",
  exam: "Из экзамена",
  student: "От учеников",
  own: "Мои стопки",
};
const modes = {
  unlearned: "Невыученные",
  all: "Все карточки",
  learned: "Повторить выученные",
  stale: "Новый ответ",
};
const status = {
  pending: "На проверке",
  revise: "Нужны правки",
  live: "Опубликовано",
  private: "Только мне",
  closed: "Отозвано",
};
const num = (n) =>
  n +
  " " +
  (n % 100 > 10 && n % 100 < 15
    ? "карточек"
    : n % 10 === 1
      ? "карточка"
      : [2, 3, 4].includes(n % 10)
        ? "карточки"
        : "карточек");

const getReq = (d) =>
  d.request_id
    ? {
        state: d.request_state,
        id: d.request_id,
        revision: d.request_revision,
        reason: d.reason,
        dir: d.published_in,
        publicId: d.request_id,
      }
    : null;
const info = (d) =>
  d.kind === "own"
    ? status[getReq(d)?.state || "private"]
    : d.kind === "student"
      ? d.author
        ? "Автор стопки · " + d.author
        : "Стопка от ученика"
      : types[d.kind];
function Icon({ i: I, t, on, c = "", off = false }) {
  return (
    <button
      className={"ic " + c}
      type="button"
      aria-label={t}
      title={t}
      disabled={off}
      onClick={on}
    >
      <I />
    </button>
  );
}
function SourceIcon({ d, author = false }) {
  const I =
    {
      manual: Layers,
      exam: GraduationCap,
      test: ClipboardList,
      student: author ? UserRound : Users,
      own:
        { pending: Clock3, revise: MessageCircle, live: CheckCheck }[
          getReq(d)?.state
        ] || LockKeyhole,
    }[d.kind] || Layers;
  return <I aria-hidden="true" />;
}
function Badge({ d }) {
  return (
    <small className={"tag " + d.kind + " " + getReq(d)?.state}>
      <SourceIcon d={d} />
      {info(d)}
    </small>
  );
}
function Bar({ s }) {
  return (
    <div className="meter" title={s.progress_percent + "%"}>
      <i style={{ width: s.progress_percent + "%" }} />
    </div>
  );
}
function Modal({ title, close, children, wide = false }) {
  let el = useRef();
  useEffect(() => {
    let n = el.current;
    n.showModal();
    let old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      n.close();
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      ref={el}
      aria-label={title}
      className={"panel " + (wide ? "wide" : "")}
      onClick={(e) => {
        if (e.target === el.current) {
          let r = e.target.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientY < r.top ||
            e.clientX > r.right ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
      onCancel={close}
    >
      <div className="row">
        <h2>{title}</h2>
        <Icon i={X} t="Закрыть" on={close} />
      </div>
      {children}
    </dialog>
  );
}
import { Art, Palette, DeckBanner, cardTheme } from "./covers";
function Select({ title, val, opts, on, cls = "" }) {
  return (
    <label className={"select " + cls}>
      <select
        aria-label={title}
        value={val}
        onChange={(e) => on(e.target.value)}
      >
        {Object.entries(opts).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      <ChevronDown />
    </label>
  );
}
function Searchbox({ v, on, text, inputRef, onDismiss }) {
  return (
    <label className="find">
      <Search />
      <input
        ref={inputRef}
        aria-label={text}
        enterKeyHint={onDismiss ? "search" : undefined}
        onKeyDown={(e) => {
          if (!onDismiss || e.nativeEvent.isComposing) return;
          if (e.key === "Escape") onDismiss();
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        placeholder={text}
        value={v}
        onChange={(e) => on(e.target.value)}
      />
      {v && (
        <Icon
          i={X}
          t="Очистить"
          on={() => {
            on("");
            inputRef?.current?.focus();
          }}
        />
      )}
    </label>
  );
}
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { FolderIcon } from "@/components/test-folders/catalog";
import { useContext, useLayoutEffect } from "react";
import { CollapseDeck, DeckLayer } from "./layer";
const kinds = {
  all: "Все",
  manual: "Учебные",
  test: "Из тестов",
  exam: "Из экзаменов",
  student: "От учеников",
};

import { createPortal } from "react-dom";
import { useCallback } from "react";
import {
  cardsCatalogDirections,
  cardsCatalogPage,
  cardsRequest,
  cardsCommand,
} from "@/lib/bff/cards";
import { getIdentity } from "@/lib/bff/client";
import { useContextGuard } from "@/lib/bff/use-context-guard";
import { CardsCommandRecovery } from "@/components/training/cards-command-recovery";
import { AdminTrainingSection } from "@/components/admin/training/admin-training-section";
import {
  fetchSectionStudyView,
  fetchExamTrainingSelection,
  updateSectionStudySettings,
  markCardLearned,
  unmarkCardLearned,
} from "@/lib/training/training-api";
import { trainingError, examPeriod } from "@/lib/training/exam-training";
import { wallFor } from "./walls";
import "./decks.css";
const asDeck = (d) => ({
  ...d,
  kind: d.state === "private" ? "own" : "student",
});
const apiKind = (d) => (["own", "student"].includes(d.kind) ? "deck" : d.kind);
const withCards = (d, cards) => ({
  ...d,
  cards,
  stats: trainingStats(cards),
  batches: studyBatches(cards, d.settings.batch_size),
});
const code = (d) => d.kind + "-" + d.id;
function useLibrary(admin, hasDivision) {
  const [library, store] = useState({ decks: [], dirs: [], can_edit: false });
  const [error, fail] = useState(""),
    [version, bump] = useState(0),
    [loading, wait] = useState(true);
  const refresh = useCallback(() => bump((n) => n + 1), []);
  useEffect(() => {
    const controller = new AbortController(),
      signal = controller.signal;
    async function load() {
      try {
        const [dirs, extra] = await Promise.allSettled([
          admin ? [] : cardsCatalogDirections(signal),
          admin || hasDivision
            ? cardsRequest("/decks", { signal })
            : { decks: [] },
        ]);
        if (signal.aborted) return;
        const list = extra.value;
        store({
          dirs:
            (admin ? list?.directions : dirs.value) || list?.directions || [],
          decks: list?.decks?.map(asDeck) || [],
          can_edit: list?.can_edit,
        });
        const problem = extra.reason || dirs.reason;
        fail(problem ? trainingError(problem) : "");
      } finally {
        if (!signal.aborted) wait(false);
      }
    }
    load();
    return () => controller.abort();
  }, [admin, version, hasDivision]);
  return { library, refresh, loading, error };
}
const kindIcons = {
  all: SquareStack,
  manual: Layers,
  test: ClipboardList,
  exam: GraduationCap,
  student: Users,
};

function CatalogRow({ deck, stats, direction, open }) {
  const { learned, total, answer_changed: changed } = stats;
  const student = deck.kind === "student";
  const source = student ? deck.author || "От учеников" : info(deck);
  const kind =
    deck.kind === "own" ? getReq(deck)?.state || "private" : deck.kind;
  return (
    <button className="tile catalogRow" onClick={() => open(deck)}>
      <Art d={deck} />
      <div className="tBody">
        <h3>{deck.name}</h3>
        <div className="rowSource" data-kind={kind}>
          <SourceIcon d={deck} author={!!deck.author} />
          <span>
            <span className="sourceName">{source}</span>
            {direction && " · " + direction}
            {changed > 0 && " · Обновлено " + changed}
          </span>
          <span className="rowCount">
            <span className="sr-only">Выучено </span>
            {learned} из {total}
          </span>
        </div>
        <Bar s={stats} />
      </div>
    </button>
  );
}

function Catalog({
  dirs,
  decks,
  open,
  create,
  tab,
  setTab,
  stats,
  org,
  hasDivision,
}) {
  const mine = tab === "mine",
    dir = dirs.find((x) => x.id === tab),
    root = !mine && !dir;
  const [input, search] = useState(""),
    [q, query] = useState(""),
    [kind, select] = useState("all"),
    [shown, show] = useState(12);
  const [page, next] = useState(1),
    [result, assign] = useState({ items: [], more: false }),
    [retry, reload] = useState(0);
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  const mobile = useMediaQuery("(max-width: 700px)");
  const [searchOpen, setSearchOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const searchInput = useRef(null);
  const searchButton = useRef(null);
  const type = mine ? "all" : kind;
  const options = Object.entries(kinds).filter(
    ([k]) => k !== "student" || hasDivision,
  );
  const showSearch = !mobile || (!mine && (searchOpen || !!input));

  useLayoutEffect(() => {
    if (searchOpen) searchInput.current?.focus();
  }, [searchOpen]);

  // Don't carry a hidden search or open sheet across a layout change.
  if (!mobile && (filtersOpen || searchOpen)) {
    setFiltersOpen(false);
    setSearchOpen(false);
  }
  if (mobile && mine && (input || q)) {
    search("");
    query("");
  }

  const reset = () => {
    show(12);
    next(1);
    assign({ items: [], more: false });
    fail("");
  };
  function chooseKind(k) {
    if (k !== type) {
      reset();
      select(k);
    }
    setFiltersOpen(false);
  }
  function dismissSearch() {
    setSearchOpen(false);
    search("");
    if (q) {
      query("");
      reset();
    }
    searchButton.current?.focus({ preventScroll: true });
  }
  function folder(id) {
    setSearchOpen(false);
    reset();
    search("");
    query("");
    setTab(id);
  }
  useEffect(() => {
    const term = input.trim().toLowerCase();
    // An unchanged search won't refetch the folder after a reset.
    if (term === q) return;
    const timer = setTimeout(() => {
      query(term);
      reset();
    }, 300);
    return () => clearTimeout(timer);
  }, [input, q]);
  useEffect(() => {
    if (mine || type === "student" || (!dir && !q)) return;
    const controller = new AbortController(),
      signal = controller.signal;
    async function fetchPage() {
      wait(true);
      try {
        const targets = dir ? [dir] : dirs;
        const responses = [];
        // Limit cross-folder search concurrency and cancel superseded queries.
        let cursor = 0;
        async function worker() {
          while (cursor < targets.length && !signal.aborted) {
            const i = cursor++,
              x = targets[i];
            const data = await cardsCatalogPage(
              x.id,
              { page, limit: 12, kind: type, search: q },
              signal,
            );
            responses[i] = {
              more: data.pagination.has_next,
              items: data.sections.map((item) => ({
                ...item,
                id: item.refId,
                direction_id: x.id,
                wall: wallFor(org, item.kind, item.refId),
              })),
            };
          }
        }
        await Promise.all([worker(), worker()]);
        if (signal.aborted) return;
        const items = responses.flatMap((x) => x.items);
        assign((old) => ({
          items: [
            ...new Map(
              [...(page > 1 ? old.items : []), ...items].map((d) => [
                code(d),
                d,
              ]),
            ).values(),
          ],
          more: responses.some((x) => x.more),
        }));
        fail("");
      } catch (e) {
        if (!signal.aborted) fail(trainingError(e));
      } finally {
        if (!signal.aborted) wait(false);
      }
    }
    fetchPage();
    return () => {
      controller.abort();
      wait(false);
    };
  }, [dir, dirs, mine, type, q, page, retry, org]);
  const matches = (name) => name.toLowerCase().includes(q);
  const own = decks.filter((d) => d.kind === "own" && matches(d.name));
  const live = decks.filter(
    (d) =>
      d.kind === "student" &&
      (!dir || d.direction_id === dir.id) &&
      matches(d.name),
  );
  const groups = root
    ? dirs.filter(
        (x) =>
          matches(x.name) &&
          (type !== "student" ||
            decks.some((d) => d.direction_id === x.id && d.kind === "student")),
      )
    : [];
  const list = mine
    ? own
    : root && !q
      ? []
      : [
          ...(["student", "all"].includes(type) ? live : []),
          ...(type !== "student" ? result.items : []),
        ];
  const more = !mine && (!root || q) && type !== "student" && result.more;
  return (
    <div className={"neo " + (mine ? "mine" : "catalog")}>
      <div className="wrap">
        <div className="nav">
          <button className={!mine ? "sel" : ""} onClick={() => folder("root")}>
            <Library />
            Каталог
          </button>
          {hasDivision && (
            <button
              className={mine ? "sel" : ""}
              onClick={() => folder("mine")}
            >
              <SquareStack />
              Мои стопки
            </button>
          )}
          {mobile && !mine && (
            <div className="catalogActions">
              <button
                className="ic"
                aria-label={showSearch ? "Закрыть поиск" : "Поиск"}
                aria-expanded={showSearch}
                ref={searchButton}
                onClick={() =>
                  showSearch ? dismissSearch() : setSearchOpen(true)
                }
              >
                {showSearch ? <X /> : <Search />}
              </button>
              <button
                className="ic"
                aria-label={"Фильтр: " + kinds[type]}
                aria-haspopup="dialog"
                aria-expanded={filtersOpen}
                data-active={type !== "all"}
                onClick={() => setFiltersOpen(true)}
              >
                <Funnel />
              </button>
            </div>
          )}
          {hasDivision && (
            <Icon
              c="hot"
              i={Plus}
              t="Создать стопку"
              on={() => {
                folder("mine");
                create();
              }}
            />
          )}
        </div>
        {!hasDivision && (
          <p className="muted intro">
            Выбери кабинет в меню, чтобы создавать свои стопки и видеть
            публикации учеников.
          </p>
        )}
        {dir && (
          <nav className="folderPath" aria-label="Путь в каталоге">
            <button
              onClick={() => folder("root")}
              aria-label={mobile ? "К направлениям" : undefined}
            >
              {mobile ? <ArrowLeft /> : "Направления"}
            </button>
            {!mobile && <ChevronRight />}
            <b aria-current="page">{dir.name}</b>
          </nav>
        )}
        {showSearch && (
          <div className="tools">
            <Searchbox
              inputRef={mobile ? searchInput : undefined}
              onDismiss={mobile ? dismissSearch : undefined}
              v={input}
              text={root ? "Поиск по всем направлениям" : "Найти стопку"}
              on={search}
            />
          </div>
        )}
        {mine ? (
          <p className="muted intro">
            <LockKeyhole />
            Личные стопки видишь только ты. Для публикации отправь копию на
            проверку.
          </p>
        ) : mobile ? (
          filtersOpen && (
            <Modal
              title="Источник карточек"
              close={() => setFiltersOpen(false)}
            >
              <div className="catalogKinds">
                {options.map(([k, label]) => {
                  const KindIcon = kindIcons[k];
                  return (
                    <button
                      key={k}
                      aria-pressed={type === k}
                      onClick={() => chooseKind(k)}
                    >
                      <KindIcon />
                      {label}
                      {type === k && <Check />}
                    </button>
                  );
                })}
              </div>
            </Modal>
          )
        ) : (
          <div className="pills">
            {options.map(([k, label]) => (
              <button
                key={k}
                className={type === k ? "sel" : ""}
                aria-pressed={type === k}
                onClick={(e) => {
                  chooseKind(k);
                  e.currentTarget.scrollIntoView({
                    block: "nearest",
                    inline: "nearest",
                  });
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {!!groups.length && (
          <section className="folders">
            {!mobile && (
              <div className="row">
                <h2>Направления</h2>
              </div>
            )}
            <div className="folderGrid">
              {groups.map((x, i) => (
                <button
                  key={x.id}
                  className="folder"
                  onClick={() => folder(x.id)}
                >
                  <FolderIcon color={i % 5} />
                  <span>
                    <b>{x.name}</b>
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </div>
          </section>
        )}
        {root && !!list.length && <h2 className="searchTitle">Стопки</h2>}
        <div className="tiles">
          {list.slice(0, shown).map((d) => {
            const s = stats[code(d)] || d.stats;
            if (mobile)
              return (
                <CatalogRow
                  key={code(d)}
                  deck={d}
                  stats={s}
                  open={open}
                  direction={
                    root && dirs.find((x) => x.id === d.direction_id)?.name
                  }
                />
              );
            return (
              <button key={code(d)} className="tile" onClick={() => open(d)}>
                <Art d={d} />
                <div className="tBody">
                  <Badge d={d} />
                  <h3>{d.name}</h3>
                  <div className="tiny">
                    {root &&
                      dirs.find((x) => x.id === d.direction_id)?.name + " · "}
                    {s.learned} из {s.total} выучено{" "}
                    {s.answer_changed > 0 && (
                      <span> · Обновлено {s.answer_changed}</span>
                    )}
                  </div>
                  <Bar s={s} />
                </div>
                <ChevronRight />
              </button>
            );
          })}
        </div>
        {busy ? (
          <p className="deckLoading" role="status">
            Загрузка…
          </p>
        ) : error ? (
          <button className="soft" onClick={() => reload((n) => n + 1)}>
            {error} · Повторить
          </button>
        ) : !groups.length && !list.length ? (
          <div className="empty">
            <SquareStack />
            <h3>
              {mine && !q ? "Создай свою первую стопку" : "Стопок пока нет"}
            </h3>
            {mine && !q ? (
              <button className="hot" onClick={create}>
                <Plus />
                Создать
              </button>
            ) : (
              <button
                className="soft"
                onClick={() => {
                  search("");
                  query("");
                  select("all");
                  reset();
                }}
              >
                Показать все
              </button>
            )}
          </div>
        ) : null}
        {!busy && !error && (shown < list.length || more) && (
          <button
            className="more soft"
            onClick={() => {
              if (shown >= list.length) next(page + 1);
              show(shown + 12);
            }}
          >
            Показать ещё <ChevronDown />
          </button>
        )}
      </div>
    </div>
  );
}
async function readStudy(d, r, account, signal) {
  if (d.kind !== "exam")
    return fetchSectionStudyView(account, apiKind(d), r, signal);
  const view = await fetchExamTrainingSelection(
    account,
    r,
    { page: 1, limit: 200 },
    false,
    signal,
  );
  for (let page = 2; view.cards.length < view.stats.total; page++) {
    const more = await fetchExamTrainingSelection(
      account,
      r,
      { page, limit: 200 },
      false,
      signal,
    );
    if (!more.cards.length || more.stats.total !== view.stats.total)
      throw Error("Список изменился. Открой экзамен заново");
    view.cards.push(...more.cards);
  }
  return view;
}
export default function DeckWorkspace({ admin }) {
  const identity = getIdentity(),
    user = identity?.user;
  const unitName = (id) =>
    identity?.organizations
      .find((x) => x.id === user.organization_id)
      ?.divisions.find((x) => x.id === id)?.name || "№ " + id;
  const { library, refresh, error, loading } = useLibrary(
    admin,
    !!user?.division_id,
  );
  const { dirs, decks } = library;
  const [opening, fetching] = useState(false);
  const [tab, setTab] = useState("root"),
    [mod, moderate] = useState(false),
    [deck, setDeck] = useState(null),
    [screen, navigate] = useState(""),
    [busy, wait] = useState(false),
    [problem, fail] = useState(""),
    [stats, update] = useState({});
  const target = useRef(),
    lock = useRef(false),
    controller = useRef();
  const dismiss = useCallback(() => {
    if (lock.current) return;
    controller.current?.abort();
    setDeck(null);
    fetching(false);
    navigate("");
    fail("");
    requestAnimationFrame(() => target.current?.focus({ preventScroll: true }));
  }, []);
  useContextGuard(screen === "edit" || screen === "add" || busy);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    function sync() {
      if (!screen && !document.hidden) refresh();
    }
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [screen, refresh]);
  const n = decks.filter((d) => d.state === "pending").length;
  const covered = !!screen;
  function change(view) {
    fail("");
    navigate(view);
  }
  async function open(d, r = String(d.id)) {
    if (!screen) target.current = document.activeElement;
    controller.current?.abort();
    const request = new AbortController(),
      signal = request.signal;
    controller.current = request;
    fetching(true);
    fail("");
    try {
      let next;
      if (admin) next = await cardsRequest("/decks/" + d.id, { signal });
      else {
        const view = await readStudy(d, r, user.account_id, signal);
        next = {
          ...d,
          ...view,
          overall: r.includes(":") ? d.overall : view.stats,
        };
        if (
          next.settings.last_batch_index != null &&
          !next.batches[next.settings.last_batch_index]
        )
          next.settings = { ...next.settings, last_batch_index: null };
      }
      if (signal.aborted) return;
      next.cards = (next.cards || []).map((c, i) => ({
        ...c,
        id: c.card_ref,
        sort_order: i,
      }));
      setDeck(next);
      change("detail");
    } catch (e) {
      if (!signal.aborted) fail(trainingError(e));
    } finally {
      if (!signal.aborted) fetching(false);
    }
  }
  async function guarded(task) {
    if (lock.current) return false;
    lock.current = true;
    wait(true);
    fail("");
    try {
      await task();
      return true;
    } catch (e) {
      fail(trainingError(e));
      return false;
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  function mark(c, yes) {
    return guarded(async () => {
      const kind = apiKind(deck),
        ref = deck.section_ref_id;
      if (yes)
        await markCardLearned({
          student_id: user.account_id,
          section_kind: kind,
          section_ref_id: ref,
          card_ref: c.card_ref,
          content_fingerprint: c.content_fingerprint,
        });
      else await unmarkCardLearned(user.account_id, c.card_ref, { kind, ref });
      const fresh = withCards(
        deck,
        deck.cards.map((k) =>
          k.id === c.id ? { ...k, status: yes ? "learned" : "unlearned" } : k,
        ),
      );
      const overall = deck.part_id
        ? { ...deck.overall, learned: deck.overall.learned + (yes ? 1 : -1) }
        : fresh.stats;
      overall.progress_percent = Math.round(
        (100 * overall.learned) / Math.max(overall.total, 1),
      );
      setDeck({
        ...fresh,
        overall,
        parts: deck.parts?.map((p) => ({
          ...p,
          stats: trainingStats(
            fresh.cards.filter((k) => k.part_id === p.part_id),
          )?.total
            ? trainingStats(fresh.cards.filter((k) => k.part_id === p.part_id))
            : p.stats,
        })),
      });
      update((old) => ({ ...old, [code(deck)]: overall }));
    });
  }
  function saveSettings(patch, done) {
    guarded(async () => {
      const payload = {
        ...patch,
        last_batch_index:
          patch.last_batch_index < 0 && deck.kind !== "exam"
            ? null
            : patch.last_batch_index,
        ...(deck.kind === "exam" ? { last_part_id: deck.part_id } : {}),
      };
      await updateSectionStudySettings(
        user.account_id,
        apiKind(deck),
        deck.section_ref_id,
        payload,
      );
      setDeck(
        withCards(
          { ...deck, settings: { ...deck.settings, ...payload } },
          deck.cards,
        ),
      );
      done();
    });
  }
  function command(action, d, values = {}, done) {
    guarded(async () => {
      const result = await cardsCommand("/decks", "POST", {
        action,
        ...(d ? { id: d.id, expected_revision: d.revision } : {}),
        ...values,
      });
      done?.();
      refresh();
      if (action === "delete" || admin) {
        setDeck(null);
        change("");
        return;
      }
      const id = action === "create" ? result.id : deck.id;
      let fresh;
      try {
        fresh = asDeck(await cardsRequest("/decks/" + id));
      } catch (e) {
        change("");
        throw e;
      }
      update((old) => ({ ...old, [code(fresh)]: fresh.stats }));
      change("");
      await open(fresh);
    });
  }
  const recover = () => {
    dismiss();
    refresh();
  };
  const footer = problem ? (
    <div role="alert" className="deckError">
      {problem}{" "}
      <button aria-label="Закрыть сообщение" onClick={() => fail("")}>
        <X size={16} />
      </button>
    </div>
  ) : null;
  const detail = screen === "detail" && deck;
  const isEditor = screen === "edit" || screen === "add";
  const panel =
    screen === "play" ? (
      <CardsCommandRecovery compact onRecovered={recover}>
        {footer}
      </CardsCommandRecovery>
    ) : (
      <>
        {problem && covered && document.querySelector(".neo dialog[open]")
          ? createPortal(footer, document.querySelector(".neo dialog[open]"))
          : footer}
        <CardsCommandRecovery onRecovered={recover} />
      </>
    );
  return (
    <>
      {opening && (
        <div
          role="status"
          aria-label="Открываем стопку"
          className="deckFetching"
        />
      )}
      <div inert={covered || undefined}>
        {error && <button onClick={refresh}>{error} · Повторить</button>}
        {!covered && (admin && !mod ? footer : panel)}
        {admin ? (
          <div className="adminFrame">
            <div className="neo adminTitle">
              <header className="row head">
                <h1>Карточки</h1>
              </header>
              <nav className="nav" aria-label="Карточки администратора">
                <button
                  className={mod ? "" : "sel"}
                  onClick={() => moderate(false)}
                >
                  <Library />
                  Направления
                </button>
                <button
                  className={mod ? "sel" : ""}
                  onClick={() => {
                    moderate(true);
                    refresh();
                  }}
                >
                  <ClipboardList />
                  Модерация{!!n && <b className="count">{n}</b>}
                </button>
              </nav>
            </div>
            {mod ? (
              <Queue
                requests={decks}
                selected={covered}
                open={open}
                unitName={unitName}
              />
            ) : (
              <div className="admins">
                <AdminTrainingSection
                  publications={decks.filter((d) => d.state === "live")}
                  divisionName={unitName}
                  onPublication={(d) => open(d)}
                />
              </div>
            )}
          </div>
        ) : loading ? (
          <p>Загрузка карточек…</p>
        ) : (
          <Catalog
            {...library}
            open={open}
            org={user?.organization_id}
            stats={stats}
            tab={tab}
            setTab={(id) => {
              controller.current?.abort();
              fetching(false);
              setTab(id);
            }}
            hasDivision={!!user?.division_id}
            create={() => {
              target.current = document.activeElement;
              controller.current?.abort();
              fetching(false);
              setDeck(null);
              change("edit");
            }}
          />
        )}
      </div>
      {covered &&
        createPortal(
          detail ? (
            <DeckLayer
              label={deck.name}
              route={deck.section_ref_id || deck.id}
              onDismiss={dismiss}
              busy={busy}
            >
              <>
                {panel}
                {admin ? (
                  <Review
                    s={deck}
                    command={command}
                    dirs={dirs}
                    unit={unitName(deck.division_id)}
                    canEdit={library.can_edit}
                  />
                ) : (
                  <Detail
                    key={apiKind(deck) + deck.section_ref_id}
                    d={deck}
                    r={deck.section_ref_id}
                    dirs={dirs}
                    unit={unitName(user.division_id)}
                    goTo={(r) => open(deck, r)}
                    openLive={(id) => {
                      const d = decks.find((x) => x.id === id);
                      if (d) open(d);
                      else fail("Публикация недоступна");
                    }}
                    edit={(add) => change(add ? "add" : "edit")}
                    play={() => change("play")}
                    mark={mark}
                    saveSettings={saveSettings}
                    command={command}
                  />
                )}
              </>
            </DeckLayer>
          ) : (
            <div
              className={isEditor ? "neo deckView" : "neo deckView lessonView"}
              role="dialog"
              aria-modal="true"
              aria-label={isEditor ? "Редактор стопки" : "Занятие"}
            >
              <div className="wrap">
                {panel}
                {isEditor ? (
                  <Editor
                    d={deck}
                    add={screen === "add"}
                    command={command}
                    cancel={() => (deck ? change("detail") : dismiss())}
                  />
                ) : (
                  <PlayPage
                    d={deck}
                    mark={mark}
                    back={() => {
                      if (!lock.current) change("detail");
                    }}
                  />
                )}
              </div>
            </div>
          ),
          document.body,
        )}
    </>
  );
}
function Detail({
  d,
  r,
  edit,
  play,
  command,
  unit,
  dirs,
  goTo,
  saveSettings,
  mark,
  openLive,
}) {
  const dismiss = useContext(CollapseDeck);
  let [hidden, hide] = useState(d.kind === "exam"),
    [modal, show] = useState(""),
    [q, search] = useState(""),
    [filter, pick] = useState("all"),
    [pos, move] = useState(0),
    [flip, turn] = useState(false),
    [by, sign] = useState(false);
  let [searching, setSearching] = useState(false);
  function dismissSearch() {
    search("");
    setSearching(false);
  }
  let req = getReq(d),
    cfg = d.settings,
    v = d,
    s = v.stats,
    own = d.kind === "own",
    exam = d.kind === "exam",
    part = r.includes(":"),
    sel = cfg.last_batch_index ?? -1;
  if (!v.batches[sel]) sel = -1;
  let range =
    sel === -1
      ? v.cards
      : v.cards.slice(sel * cfg.batch_size, (sel + 1) * cfg.batch_size);
  let lesson = filterStudyCards(range, cfg.study_mode);
  let rows = filterStudyCards(range, filter).filter((c) =>
    (c.question + " " + c.answer)
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );

  const dirName = (i) => dirs.find((x) => x.id === i)?.name || "Направление";
  function toggle(c) {
    mark(c, c.status !== "learned");
  }
  function close() {
    show("");
  }
  function start() {
    if (!lesson.length) return show("empty");
    play();
  }
  function send() {
    command("submit", d, { signed: by }, close);
  }
  const previewControl = useRef();
  const browse = (forward) => previewControl.current?.choose(!forward);
  function peek(i) {
    move(i);
    turn(false);
    show("peek");
  }
  let card = rows[pos];
  useEffect(() => {
    if (exam) {
      let el = document.querySelector(".neo.deck .pills .sel");
      if (el) el.parentElement.scrollLeft = Math.max(0, el.offsetLeft - 125);
    }
  }, [exam]);
  useEffect(() => {
    if (modal !== "peek") return;
    let key = (e) => {
      if (e.key === "ArrowLeft" && pos > 0) browse(false);
      if (e.key === "ArrowRight" && pos < rows.length - 1) browse(true);
      if (e.code === "Space") {
        e.preventDefault();
        turn((a) => !a);
      }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [modal, pos, rows.length]);
  return (
    <>
      <DeckBanner d={d} />
      <div className="grip" aria-hidden="true" />
      <nav className="deckNav">
        <Icon i={ChevronDown} t="Свернуть стопку" on={dismiss} />
      </nav>
      {exam && (
        <>
          <div className="row examtop">
            <span>
              Экзамен №{d.id} · {dirName(d.direction_id)} ·{" "}
              {examPeriod(v.exam?.startAt, v.exam?.endAt)}
            </span>
          </div>
          <div className="pills">
            {[
              [String(d.id), "Весь экзамен", d.overall],
              ...v.parts.map((p) => [p.refId, p.name, p.stats]),
            ].map(([id, name, st]) => (
              <button
                key={id}
                className={String(id) === r ? "sel" : ""}
                onClick={() => goTo(id)}
              >
                {name} · {st.learned}/{st.total}
              </button>
            ))}
          </div>
        </>
      )}
      <header className="deckProfile">
        <h1>
          {d.name}
          {part && " · " + v.section_name}
        </h1>
        {d.kind === "student" && <Badge d={d} />}
        <div
          className="deckProgress"
          role="progressbar"
          aria-label="Выучено"
          aria-valuenow={s.learned}
          aria-valuemin={0}
          aria-valuemax={s.total}
          aria-valuetext={s.learned + " из " + s.total}
        >
          <span>
            Выучено {s.learned} из {s.total}
          </span>
          {s.total > 1 && s.total <= 16 ? (
            <div className="steps" aria-hidden="true">
              {Array.from({ length: s.total }, (_, n) => (
                <i key={n} className={n < s.learned ? "done" : ""} />
              ))}
            </div>
          ) : (
            <Bar s={s} />
          )}
        </div>
      </header>
      <footer className="playerBar">
        <div
          className={"deckActions" + (own ? "" : " compact")}
          role="group"
          aria-label="Действия со стопкой"
        >
          {own && <Icon i={Pencil} t="Редактировать" on={() => edit(false)} />}
          <Icon
            i={hidden ? EyeOff : Eye}
            t={hidden ? "Показать ответы" : "Скрыть ответы"}
            on={() => hide(!hidden)}
          />
          <Icon
            i={Play}
            c="listen"
            t="Начать занятие"
            on={start}
            off={!s.total}
          />
          <Icon
            i={Settings2}
            t="Настройки обучения"
            on={() => show("settings")}
          />
          {own &&
            (!req || req.state === "revise" ? (
              <Icon
                i={Share2}
                t={req ? "Отправить снова" : "Поделиться"}
                on={() => show("share")}
              />
            ) : req.state === "live" ? (
              <Icon
                i={ArrowUpRight}
                t="Открыть опубликованную стопку"
                on={() => openLive(req.publicId)}
              />
            ) : (
              <Icon
                i={Clock3}
                t="Статус заявки"
                on={() => {
                  let note = document.getElementById("requestState");
                  note.focus({ preventScroll: true });
                  note.scrollIntoView({ block: "center" });
                }}
              />
            ))}
        </div>
      </footer>
      {own && req && (
        <div id="requestState" tabIndex={-1} className={"notice " + req.state}>
          <b>
            {req.state === "pending"
              ? "Администратор проверяет копию"
              : req.state === "revise"
                ? "Комментарий администратора"
                : "В каталоге «" + unit + "» · " + dirName(req.dir)}
          </b>
          <p>
            {req.state === "revise"
              ? req.reason
              : "Изменения в личной стопке видишь только ты."}
          </p>
          <button
            className="link"
            onClick={() => {
              if (req.state === "pending") {
                command("withdraw", req);
              } else if (req.state === "revise") edit(false);
              else openLive(req.publicId);
            }}
          >
            {req.state === "pending"
              ? "Отозвать заявку"
              : req.state === "revise"
                ? "Исправить"
                : "Открыть публикацию"}{" "}
            <ArrowUpRight />
          </button>
        </div>
      )}
      <div className="deckTools">
        {searching ? (
          <label
            className="find"
            onKeyDown={(e) => {
              if (e.key === "Escape") dismissSearch();
            }}
          >
            <Search />
            <input
              autoFocus
              aria-label="Вопрос или ответ"
              placeholder="Вопрос или ответ"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <Icon i={X} t="Закрыть поиск" on={dismissSearch} />
          </label>
        ) : (
          <>
            <h2>{sel === -1 ? "Карточки" : "Набор " + (sel + 1)}</h2>
            <Icon
              i={Search}
              t="Поиск по карточкам"
              on={() => setSearching(true)}
            />
            {own && (
              <Icon
                i={Plus}
                off={d.cards.length >= 500}
                t="Добавить карточку"
                on={() => edit(true)}
              />
            )}
          </>
        )}
      </div>
      {filter !== "all" && (
        <button
          className="clearStatus"
          onClick={() => {
            pick("all");
          }}
          aria-label="Сбросить фильтр списка"
        >
          {listModes[filter]} <X />
        </button>
      )}
      <section
        className={"studyList" + (hidden ? " answersOff" : "")}
        aria-label="Карточки стопки"
      >
        {rows.map((c, i) => (
          <article className="item" key={c.id}>
            <button
              className="readCard"
              onClick={() => {
                peek(i);
                turn(hidden);
              }}
            >
              <span className="number">
                {String(c.sort_order + 1).padStart(2, "0")}
              </span>
              <div className="prompt">
                {c.status === "answer_changed" && <small>Новый ответ</small>}
                <h3>{c.question}</h3>
              </div>
              {hidden ? (
                <p className="reveal">Показать ответ</p>
              ) : (
                <p className="answer">
                  <CornerDownRight />
                  <span>{c.answer}</span>
                </p>
              )}
            </button>
            <Icon
              t={
                c.status === "learned"
                  ? "Снять отметку"
                  : "Отметить как выученное"
              }
              c={c.status === "learned" ? "yes" : ""}
              i={Check}
              on={() => toggle(c)}
            />
          </article>
        ))}
        {!rows.length && <p className="empty">По этим условиям карточек нет</p>}
      </section>

      {(modal === "settings" || modal === "empty") && (
        <Settings
          cfg={cfg}
          cards={v.cards}
          index={sel}
          filter={filter}
          empty={modal === "empty"}
          close={close}
          save={(patch, status) => {
            saveSettings(patch, () => {
              pick(status);
              close();
              if (modal === "empty") play();
            });
          }}
        />
      )}
      {modal === "peek" && card && (
        <Modal
          title={"Карточка " + (pos + 1) + " из " + rows.length}
          close={close}
          wide
        >
          <Flip
            controller={previewControl}
            key={card.id}
            d={d}
            next={rows[pos + 1]}
            prev={rows[pos - 1]}
            c={card}
            flip={flip}
            turn={() => turn(!flip)}
            onPrev={pos > 0 ? () => peek(pos - 1) : null}
            onNext={pos < rows.length - 1 ? () => peek(pos + 1) : null}
          />
          <div className="row">
            <Icon
              i={ChevronLeft}
              on={() => browse(false)}
              off={!pos}
              t="Предыдущая"
            />
            <button
              className={card.status === "learned" ? "soft" : "hot"}
              onClick={() => {
                toggle(card);
                if (filter !== "all") close();
              }}
            >
              <Check />
              {card.status === "learned" ? "Снять отметку" : "Выучено"}
            </button>
            <Icon
              i={ChevronRight}
              on={() => browse(true)}
              off={pos >= rows.length - 1}
              t="Следующая"
            />
          </div>
        </Modal>
      )}
      {modal === "share" && (
        <Modal title={"Опубликовать в «" + unit + "»?"} close={close}>
          <div className="summary">
            <Art d={d} />
            <div>
              <b>{d.name}</b>
              <p>{num(d.cards.length)}</p>
            </div>
          </div>
          <p>
            Администратор проверит копию. После одобрения её увидят ученики «
            {unit}».
          </p>
          <label className="check">
            <input
              type="checkbox"
              checked={by}
              onChange={(e) => sign(e.target.checked)}
            />
            Указать моё имя в каталоге
          </label>
          <small className="tag student">
            <GraduationCap />
            {by ? "С подписью автора" : "Стопка от ученика"}
          </small>
          <button className="hot full" onClick={send}>
            <Send />
            Отправить на проверку
          </button>
        </Modal>
      )}
    </>
  );
}
const listModes = {
  all: "Все карточки",
  unlearned: "Невыученные",
  learned: "Выученные",
  stale: "С новым ответом",
};
function Settings({ cfg, close, save, cards, index, filter, empty }) {
  let [size, choose] = useState(cfg.batch_size),
    [mode, pick] = useState(cfg.study_mode),
    [batch, setBatch] = useState(index),
    [status, setStatus] = useState(filter),
    [list, setList] = useState(false);
  const groups = studyBatches(cards, size);
  const range =
    batch === -1 ? cards : cards.slice(batch * size, (batch + 1) * size);
  const count = (k) => filterStudyCards(range, k).length;
  const selected = list ? status : mode;
  return (
    <Modal title="Настройки" close={close}>
      {cards.length > 10 && (
        <>
          <h3>Размер набора</h3>
          <div className="prefTabs" role="group" aria-label="Размер набора">
            {[10, 20, 30].map((n) => (
              <button
                key={n}
                aria-pressed={size === n}
                onClick={() => {
                  if (n !== size) {
                    choose(n);
                    setBatch(-1);
                  }
                }}
              >
                {n}
              </button>
            ))}
          </div>
          {groups.length > 1 && (
            <div className="batchPick">
              <Select
                title="Набор карточек"
                opts={{
                  all: "Вся стопка (" + cards.length + ")",
                  ...Object.fromEntries(
                    groups.map((b) => [
                      "b" + b.index,
                      "Набор " + (b.index + 1) + " · " + b.from + "–" + b.to,
                    ]),
                  ),
                }}
                val={batch < 0 ? "all" : "b" + batch}
                on={(n) => setBatch(n === "all" ? -1 : Number(n.slice(1)))}
              />
            </div>
          )}
        </>
      )}
      {!empty && (
        <div className="prefTabs" role="group" aria-label="Настройки">
          <button aria-pressed={!list} onClick={() => setList(false)}>
            Занятие
          </button>
          <button aria-pressed={list} onClick={() => setList(true)}>
            Список
          </button>
        </div>
      )}
      <h3>{list ? "Что показывать в списке" : "Какие карточки учить"}</h3>
      {Object.entries(list ? listModes : modes).map(([k, v]) => (
        <button
          key={k}
          aria-pressed={selected === k}
          disabled={!list && !count(k)}
          className="choice prefChoice"
          onClick={() => (list ? setStatus(k) : pick(k))}
        >
          <span>{v}</span>
          <small>{count(k)}</small>
          {selected === k && <Check />}
        </button>
      ))}
      {!list && !count(mode) && (
        <p role="status">
          {mode === "unlearned" && range.length
            ? "Все карточки выучены. Выбери другой режим для повторения."
            : "В этом режиме пока нет карточек. Выбери другой режим."}
        </p>
      )}
      <button
        className="hot full"
        disabled={empty && !count(mode)}
        onClick={() =>
          save(
            { batch_size: size, study_mode: mode, last_batch_index: batch },
            status,
          )
        }
      >
        {empty ? "Начать занятие" : "Сохранить"}
      </button>
    </Modal>
  );
}
function CardSide({ c, answer = false }) {
  return (
    <div className={"studyFace " + (answer ? "reverse themed" : "question")}>
      <div className="whiteFrame">
        <small>
          {answer ? "Ответ" : "Вопрос"}
          {c.part_code ? " · Часть " + c.part_code : ""}
        </small>
        <strong>{answer ? c.answer : c.question}</strong>
        <span>
          <Rotate3D />
          {answer ? "К вопросу" : "Показать ответ"}
        </span>
      </div>
    </div>
  );
}
function Flip({
  c,
  d,
  flip,
  turn,
  swipe,
  next,
  prev,
  onPrev,
  onNext,
  controller,
}) {
  const front = useRef(),
    under = useRef(),
    surface = useRef(),
    gesture = useRef(null),
    block = useRef(false),
    skip = useRef(false),
    animation = useRef(null),
    rise = useRef(null);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [direction, show] = useState(0);
  const can = (sign) => !!swipe || !!(sign > 0 ? onPrev : onNext);
  const pose = (x, w) =>
    "translate3d(" +
    x +
    "px," +
    -Math.min(Math.abs(x) / w, 1) * 11 +
    "px,0) rotate(" +
    (reduced ? 0 : Math.max(-9, Math.min(9, (x / w) * 10))) +
    "deg)";
  const ready = (n) =>
    "translate3d(0," +
    (1 - n) * 14 +
    "px,0) scale(" +
    (0.958 + 0.042 * n) +
    ")";
  function paint(x, w) {
    front.current.style.transform = pose(x, w);
    const t = Math.min(1, Math.abs(x) / (0.52 * w));
    if (under.current) {
      under.current.style.opacity = Math.min(1, t * 1.55);
      under.current.style.transform = ready(t);
    }
  }
  function settle(sign = 0, speed = 0) {
    if (block.current || !front.current) return;
    const el = front.current,
      stack = under.current,
      w = surface.current.clientWidth;
    const exit = !!sign && can(sign);
    if (exit) block.current = true;
    gesture.current = null;
    const endX = exit ? sign * (swipe ? (innerWidth + w) / 2 + 60 : w + 60) : 0;
    const t = {
      duration: reduced
        ? 1
        : exit
          ? Math.max(190, Math.min(320, 320 - 65 * Math.abs(speed)))
          : 255,
      easing: exit
        ? "cubic-bezier(.22,.48,.46,1)"
        : "cubic-bezier(.2,.82,.24,1)",
      fill: "forwards",
    };
    const start = getComputedStyle(el).transform;
    animation.current?.cancel();
    rise.current?.cancel();
    animation.current = el.animate(
      [
        { transform: start, opacity: 1 },
        { transform: pose(endX, w), opacity: 1 },
      ],
      t,
    );
    if (stack)
      rise.current = stack.animate(
        [
          {
            opacity: getComputedStyle(stack).opacity,
            transform: getComputedStyle(stack).transform,
          },
          { opacity: exit ? 1 : 0, transform: ready(exit ? 1 : 0) },
        ],
        t,
      );
    animation.current.onfinish = () => {
      if (!front.current) return;
      if (exit) {
        if (swipe) swipe(sign > 0);
        else (sign > 0 ? onPrev : onNext)();
      } else {
        paint(0, w);
        animation.current?.cancel();
        rise.current?.cancel();
      }
    };
  }
  function begin(e) {
    if (block.current || !e.isPrimary || e.button !== 0) return;
    skip.current = false;
    const w = surface.current.clientWidth,
      x = new DOMMatrixReadOnly(getComputedStyle(front.current).transform).m41;
    animation.current?.cancel();
    rise.current?.cancel();
    paint(x, w);
    gesture.current = {
      w,
      x,
      from: e.clientX,
      y: e.clientY,
      last: e.clientX,
      time: e.timeStamp,
      v: 0,
      id: e.pointerId,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e) {
    const g = gesture.current;
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.from;
    if (!g.drag && Math.abs(dx) < 6) return;
    if (!g.drag && Math.abs(e.clientY - g.y) > Math.abs(dx)) {
      cancel();
      return;
    }
    g.drag = true;
    skip.current = true;
    const dt = e.timeStamp - g.time;
    if (dt > 0) g.v = 0.35 * g.v + (0.65 * (e.clientX - g.last)) / dt;
    g.last = e.clientX;
    g.time = e.timeStamp;
    const offset = g.x + dx,
      sign = Math.sign(offset),
      valid = can(sign);
    if (!swipe && direction !== sign) show(sign);
    paint(
      valid
        ? offset
        : Math.sign(offset) * Math.min(38, Math.abs(offset) * 0.15),
      g.w,
    );
    if (swipe)
      surface.current.dataset.intent =
        Math.abs(offset) > g.w * 0.12 ? (sign > 0 ? "know" : "again") : "";
  }
  function release(e) {
    const g = gesture.current;
    if (!g || e.pointerId !== g.id) return;
    delete surface.current.dataset.intent;
    gesture.current = null;
    if (!g.drag) {
      paint(0, g.w);
      return;
    }
    const x = e.clientX - g.from + g.x,
      v = e.timeStamp - g.time > 100 ? 0 : g.v;
    const commit =
      Math.abs(x) > Math.min(126, g.w * 0.26) ||
      (Math.abs(x) > 26 && Math.abs(v) > 0.55 && v * x > 0);
    settle(commit ? Math.sign(x) : 0, v);
  }
  function cancel() {
    if (!gesture.current) return;
    delete surface.current.dataset.intent;
    skip.current = true;
    settle();
  }
  useLayoutEffect(() => {
    if (controller)
      controller.current = {
        choose: (yes) => {
          if (!gesture.current && !block.current) {
            if (!swipe) show(yes ? 1 : -1);
            settle(yes ? 1 : -1);
          }
        },
        busy: () => block.current,
      };
    return () => {
      if (controller) controller.current = null;
    };
  });
  useLayoutEffect(
    () => () => {
      animation.current?.cancel();
      rise.current?.cancel();
    },
    [],
  );
  const incoming = swipe ? next : direction > 0 ? prev : next;
  return (
    <button
      type="button"
      className="scene"
      data-cover={d.wall}
      ref={surface}
      style={cardTheme(d.wall)}
      aria-label={flip ? "Показать вопрос" : "Показать ответ"}
      onPointerDown={begin}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onClick={(e) => {
        if (!block.current && (!skip.current || !e.detail)) turn();
        skip.current = false;
      }}
    >
      <div className="underCard far themed" aria-hidden="true" />
      <div className="underCard near themed" aria-hidden="true" />
      <div className="incoming" ref={under} aria-hidden="true">
        {incoming ? (
          <CardSide c={incoming} />
        ) : (
          <div className="studyFace themed" />
        )}
      </div>
      <div className="motionCard" ref={front}>
        <div className={"flipper " + (flip ? "turn" : "")}>
          <CardSide c={c} />
          <CardSide c={c} answer />
        </div>
      </div>
    </button>
  );
}
function PlayPage({ d, back, mark }) {
  let cfg = d.settings,
    v = d,
    size = cfg.batch_size,
    a = cfg.last_batch_index ?? -1;
  let [start] = useState(() =>
      shuffleCards(
        filterStudyCards(
          a === -1 ? v.cards : v.cards.slice(a * size, a * size + size),
          cfg.study_mode,
        ),
      ),
    ),
    [cards, set] = useState(start),
    [flip, turn] = useState(false),
    [moves, history] = useState([]),
    [att, attempt] = useState(0);
  let c = cards[0],
    done = start.length - cards.length;
  const controller = useRef();
  const player = useRef(null);
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const root = player.current.closest(".lessonView");
    const meta = document.querySelector('meta[name="theme-color"]');
    const previous = meta?.content;
    const fit = () => {
      if (viewport && viewport.scale === 1) {
        root.style.setProperty("--lesson-height", viewport.height + "px");
      }
    };
    fit();
    viewport?.addEventListener("resize", fit);
    if (meta) meta.content = getComputedStyle(root).backgroundColor;
    player.current.querySelector("button")?.focus({ preventScroll: true });
    return () => {
      viewport?.removeEventListener("resize", fit);
      if (meta) meta.content = previous;
    };
  }, []);
  async function answer(yes) {
    if (!c) return;
    if (yes && c.status !== "learned" && !(await mark(c, true))) {
      attempt(att + 1);
      return;
    }
    history([...moves.slice(-49), { cards, yes, status: c.status }]);
    set(yes ? cards.slice(1) : [...cards.slice(1), c]);
    turn(false);
    attempt(att + 1);
  }
  const choose = (yes) => controller.current?.choose(yes);
  async function undo() {
    let step = moves.at(-1);
    if (!step || controller.current?.busy()) return;
    if (
      step.yes &&
      step.status !== "learned" &&
      !(await mark(step.cards[0], false))
    )
      return;
    set(step.cards);
    turn(false);
    history(moves.slice(0, -1));
    attempt(att + 1);
  }
  useEffect(() => {
    const key = (e) => {
      if (e.repeat) return;
      if (e.key === "Escape") back();
      if (e.key === "Backspace") {
        e.preventDefault();
        undo();
      }
      if (!c || controller.current?.busy()) return;
      if (e.code === "Space") {
        e.preventDefault();
        turn(!flip);
      }
      if (e.key === "ArrowLeft") choose(false);
      if (e.key === "ArrowRight") choose(true);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });
  return (
    <div ref={player} className="practice" style={cardTheme(d.wall)}>
      <div className="row">
        <Icon i={ArrowLeft} t="Назад к разделу" on={back} />
        <h3>{d.name}</h3>
        <Icon
          i={Undo2}
          t="Отменить последнее действие"
          on={undo}
          off={!moves.length}
        />
      </div>
      {c ? (
        <>
          <div className="row playmeta">
            <span>
              {done} из {start.length} пройдено
            </span>
            <span>{Math.round((done * 100) / start.length)}%</span>
          </div>
          <Bar s={{ progress_percent: (100 * done) / start.length }} />
          <Flip
            d={d}
            c={c}
            next={cards[1] || c}
            flip={flip}
            turn={() => turn(!flip)}
            swipe={answer}
            key={att}
            controller={controller}
          />
          <div className="decision">
            <button className="soft" onClick={() => choose(false)}>
              <RotateCcw />
              Повторить
            </button>
            <button className="hot" onClick={() => choose(true)}>
              <Check />
              Знаю
            </button>
          </div>
          <small className="keyhelp">
            Пробел переворачивает карточку. Стрелки выбирают ответ.
          </small>
        </>
      ) : (
        <div className="finish">
          <CircleCheck />
          <h1>
            {start.length ? "Занятие завершено" : "В этом режиме нет карточек"}
          </h1>
          <p>
            Выучено {v.stats.learned} из {v.stats.total} ·{" "}
            {v.stats.progress_percent}%
          </p>
          <Bar s={v.stats} />
          <button className="hot full" onClick={back}>
            К разделу
          </button>
          {!!start.length && (
            <button
              className="soft full"
              onClick={() => {
                set(
                  shuffleCards(
                    start.map((t) => v.cards.find((k) => k.id === t.id)),
                  ),
                );
                history([]);
                attempt(att + 1);
              }}
            >
              <RotateCcw />
              Пройти ещё раз
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const blank = () => ({ question: "", answer: "", status: "unlearned" });
function Editor({ d, add, command, cancel }) {
  let [draft, set] = useState(() => {
    let obj = d
      ? structuredClone(d)
      : {
          name: "",
          direction_id: 0,
          kind: "own",
          wall: randomWall(),
          cards: [],
        };
    if (!d || add) obj.cards.push(blank());
    return obj;
  });
  let [ask, show] = useState(""),
    complete =
      draft.name.trim() &&
      draft.cards.every((c) => c.question.trim() && c.answer.trim());
  const pos = (i) =>
    setTimeout(
      () => document.querySelectorAll(".entry textarea")[i * 2]?.focus(),
      60,
    );
  useEffect(() => {
    if (add) pos(d.cards.length);
  }, [add, d]);
  function patch(p) {
    set({ ...draft, ...p });
  }
  function change(i, p) {
    let items = draft.cards.slice();
    items[i] = { ...items[i], ...p };
    patch({ cards: items });
  }
  function adjust(i, j) {
    let a = draft.cards.slice();
    let [el] = a.splice(i, 1);
    if (j != null) a.splice(j, 0, el);
    patch({ cards: a });
  }

  function save() {
    command(d ? "save" : "create", d, {
      name: draft.name.trim(),
      wall: draft.wall,
      cards: draft.cards.map((c) => ({
        id: c.card_id || 0,
        question: c.question.trim(),
        answer: c.answer.trim(),
      })),
    });
  }
  function remove() {
    command("delete", d);
  }
  return (
    <div className="edit">
      <div className="row top">
        <button className="back" onClick={() => show("cancel")}>
          <X />
          Отмена
        </button>
        <button className="hot" disabled={!complete} onClick={save}>
          <Check />
          Сохранить
        </button>
      </div>
      <h1>{d ? "Изменить стопку" : "Новая стопка"}</h1>
      <div className="editHero">
        <Palette d={draft} patch={patch} />
        <label>
          Название стопки
          <input
            value={draft.name}
            maxLength={160}
            placeholder="Например, Вписанные углы"
            onChange={(e) => patch({ name: e.target.value })}
          />
        </label>
      </div>
      {d && getReq(d)?.state === "revise" && (
        <p className="notice">{getReq(d).reason}</p>
      )}
      {draft.cards.map((c, i) => (
        <div className="entry" key={i}>
          <div className="row">
            <b>Карточка {i + 1}</b>
            <div className="row left">
              <Icon i={ArrowUp} on={() => adjust(i, i - 1)} off={!i} t="Выше" />
              <Icon
                i={ArrowDown}
                on={() => adjust(i, i + 1)}
                off={i === draft.cards.length - 1}
                t="Ниже"
              />
              <Icon
                i={Trash2}
                on={() => adjust(i, null)}
                off={draft.cards.length === 1}
                t="Удалить карточку"
              />
            </div>
          </div>
          <div className="pair">
            {["question", "answer"].map((key, j) => (
              <label key={key}>
                {j ? "Ответ" : "Вопрос"}
                <textarea
                  maxLength={j ? 8000 : 4000}
                  value={c[key]}
                  rows={3}
                  onChange={(e) => change(i, { [key]: e.target.value })}
                  placeholder={j ? "Напиши ответ" : "Что хочешь запомнить?"}
                />
              </label>
            ))}
          </div>
        </div>
      ))}
      <Icon
        i={Plus}
        off={draft.cards.length >= 500}
        c="hot add"
        t="Добавить карточку"
        on={() => {
          pos(draft.cards.length);
          patch({ cards: [...draft.cards, blank()] });
        }}
      />
      {d && (
        <button className="danger" onClick={() => show("delete")}>
          <Trash2 />
          Удалить стопку
        </button>
      )}
      {ask && (
        <Modal
          title={
            ask === "delete"
              ? "Удалить личную стопку?"
              : "Выйти без сохранения?"
          }
          close={() => show("")}
        >
          <p>
            {ask === "delete"
              ? "Личные карточки и прогресс исчезнут. Опубликованная копия останется в каталоге."
              : "Несохранённые изменения исчезнут."}
          </p>
          <button
            className="hot full"
            onClick={() => (ask === "delete" ? remove() : cancel())}
          >
            {ask === "delete" ? "Удалить" : "Выйти"}
          </button>
        </Modal>
      )}
    </div>
  );
}
const applicant = (s) => s.sender || "Ученик";
const stamp = (s) =>
  new Date(s.sent).toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
export function Queue({ requests, selected, open, unitName }) {
  const [archive, change] = useState(false),
    [q, search] = useState("");

  const items = requests.filter(
    (s) =>
      (archive
        ? ["live", "revise"].includes(s.state)
        : s.state === "pending") &&
      (s.name + " " + applicant(s))
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const target = useRef();
  useLayoutEffect(() => {
    if (!selected) target.current?.focus({ preventScroll: true });
  }, [selected]);
  return (
    <>
      <div
        className="neo moderation"
        inert={selected ? true : undefined}
        aria-hidden={selected ? true : undefined}
      >
        <div className="wrap">
          <div className="tools">
            <Searchbox v={q} on={search} text="Найти стопку или ученика" />
          </div>
          <div className="pills">
            {["На проверке", "Решения"].map((label, i) => (
              <button
                key={label}
                className={archive === !!i ? "sel" : ""}
                aria-pressed={archive === !!i}
                onClick={() => {
                  change(!!i);
                  search("");
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="tiles">
            {items.map((s) => (
              <button
                className="tile"
                key={s.id}
                onClick={(e) => {
                  target.current = e.currentTarget;
                  open(s);
                }}
              >
                <Art d={s} />
                <div className="tBody">
                  <small className={"tag " + s.state}>
                    {archive ? (
                      s.state === "live" ? (
                        <CheckCheck />
                      ) : (
                        <MessageCircle />
                      )
                    ) : (
                      <UserRound />
                    )}
                    {archive ? status[s.state] : applicant(s)}
                  </small>
                  <h3>{s.name}</h3>
                  <div className="tiny">
                    {unitName(s.division_id) + " · " + num(s.stats.total)} ·{" "}
                    {archive ? applicant(s) : stamp(s)}
                  </div>
                </div>
                <ChevronRight />
              </button>
            ))}
          </div>
          {!items.length && (
            <div className="empty">
              <BookOpenCheck />
              <h2>
                {q
                  ? "Ничего не найдено"
                  : archive
                    ? "Решений пока нет"
                    : "Все заявки проверены"}
              </h2>
              {q ? (
                <button className="soft" onClick={() => search("")}>
                  Очистить поиск
                </button>
              ) : (
                <button className="soft" onClick={() => change(!archive)}>
                  {archive ? "К заявкам" : "Посмотреть решения"}
                  <ArrowRight />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
function Review({ s, command, dirs, unit, canEdit }) {
  const dismiss = useContext(CollapseDeck);
  const d = s,
    [modal, show] = useState(""),
    [dir, set] = useState(""),
    [reason, type] = useState(""),
    [pos, move] = useState(0),
    [flip, turn] = useState(false),
    [q, search] = useState(""),
    [searching, expand] = useState(false);
  const rows = d.cards
    .map((c, i) => ({ ...c, index: i }))
    .filter((c) =>
      (c.question + " " + c.answer)
        .toLowerCase()
        .includes(q.toLowerCase().trim()),
    );
  const card = rows[pos],
    pending = s.state === "pending",
    published = s.state === "live";
  function close() {
    show("");
  }
  const previewControl = useRef();
  const browse = (forward) => previewControl.current?.choose(!forward);
  function peek(i) {
    move(i);
    turn(false);
    show("peek");
  }

  function decide() {
    if (!pending || !canEdit) return;
    command(
      modal,
      s,
      modal === "publish" ? { direction_id: +dir } : { reason: reason.trim() },
      close,
    );
  }
  const dirName = (id) => dirs.find((x) => x.id === id)?.name || "Направление";
  function clear() {
    search("");
    expand(false);
  }
  useEffect(() => {
    if (modal !== "peek") return;
    function key(e) {
      if (e.key === "ArrowLeft" && pos > 0) browse(false);
      if (e.key === "ArrowRight" && pos < rows.length - 1) browse(true);
      if (e.code === "Space") {
        e.preventDefault();
        turn((a) => !a);
      }
    }
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [modal, pos, rows.length]);
  return (
    <div className="reviewDeck">
      <DeckBanner d={d} />
      <div className="grip" aria-hidden="true" />
      <nav className="deckNav">
        <Icon i={ChevronDown} t="Свернуть стопку" on={dismiss} />
      </nav>
      <header className="deckProfile">
        <h1>{d.name}</h1>
        <p className="sender">
          {applicant(s)} · {unit} · {num(d.cards.length)} · {stamp(s)}
        </p>
        <small className={"tag " + s.state}>
          {pending ? (
            <>
              <UserRound />
              {s.author ? "С подписью автора" : "Публикация без имени"}
            </>
          ) : published ? (
            <>
              <CheckCheck />
              Опубликовано · {dirName(s.direction_id)}
            </>
          ) : (
            <>
              <MessageCircle />
              На доработке
            </>
          )}
        </small>
      </header>
      {s.state === "revise" && (
        <div className="notice revise">
          <b>Комментарий ученику</b>
          <p>{s.reason}</p>
        </div>
      )}
      <div className="deckTools">
        {searching ? (
          <label
            className="find"
            onKeyDown={(e) => {
              if (e.key === "Escape") clear();
            }}
          >
            <Search />
            <input
              autoFocus
              aria-label="Вопрос или ответ"
              placeholder="Вопрос или ответ"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <Icon i={X} t="Закрыть поиск" on={clear} />
          </label>
        ) : (
          <>
            <h2>Карточки</h2>
            <Icon i={Search} t="Поиск по карточкам" on={() => expand(true)} />
          </>
        )}
      </div>
      <section className="studyList" aria-label="Карточки стопки">
        {rows.map((c, i) => (
          <article className="item" key={c.id}>
            <button className="readCard" onClick={() => peek(i)}>
              <span className="number">
                {String(c.index + 1).padStart(2, "0")}
              </span>
              <div className="prompt">
                <h3>{c.question}</h3>
              </div>
              <p className="answer">
                <CornerDownRight />
                <span>{c.answer}</span>
              </p>
            </button>
          </article>
        ))}
        {!rows.length && <p className="empty">Ничего не найдено</p>}
      </section>
      <footer className="playerBar">
        <div className="reviewActions">
          {pending && canEdit ? (
            <>
              <button onClick={() => show("revise")}>На доработку</button>
              <button className="hot" onClick={() => show("publish")}>
                Опубликовать
              </button>
            </>
          ) : (
            <button onClick={dismiss}>К списку стопок</button>
          )}
        </div>
      </footer>
      {modal === "peek" && card && (
        <Modal
          title={"Карточка " + (pos + 1) + " из " + rows.length}
          close={close}
          wide
        >
          <Flip
            controller={previewControl}
            key={card.id}
            d={d}
            next={rows[pos + 1]}
            prev={rows[pos - 1]}
            c={card}
            flip={flip}
            turn={() => turn(!flip)}
            onNext={pos < rows.length - 1 ? () => peek(pos + 1) : null}
            onPrev={pos > 0 ? () => peek(pos - 1) : null}
          />
          <div className="row">
            <Icon
              i={ChevronLeft}
              t="Предыдущая"
              off={!pos}
              on={() => browse(false)}
            />
            <button className="soft" onClick={() => turn(!flip)}>
              <Rotate3D />
              Перевернуть
            </button>
            <Icon
              i={ChevronRight}
              t="Следующая"
              off={pos >= rows.length - 1}
              on={() => browse(true)}
            />
          </div>
        </Modal>
      )}
      {(modal === "publish" || modal === "revise") && (
        <Modal
          title={
            modal === "publish"
              ? "Публикация в «" + unit + "»"
              : "Вернуть на доработку"
          }
          close={close}
        >
          <div className="summary">
            <Art d={d} />
            <div>
              <b>{d.name}</b>
              <p>
                {modal === "publish"
                  ? s.author
                    ? "Автор стопки · " + applicant(s)
                    : "Стопка от ученика"
                  : applicant(s)}
              </p>
            </div>
          </div>
          {modal === "publish" ? (
            <>
              <h3>Направление</h3>
              <div
                className="publishDirs"
                role="group"
                aria-label="Направление"
              >
                {dirs.map((x, i) => (
                  <button
                    key={x.id}
                    className="choice"
                    aria-pressed={dir === x.id}
                    onClick={() => set(x.id)}
                  >
                    <FolderIcon color={i} />
                    {x.name}
                    {dir === x.id && <Check />}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <label>
              Что нужно исправить?
              <textarea
                maxLength={1500}
                rows="4"
                value={reason}
                onChange={(e) => type(e.target.value)}
                placeholder="Укажите номер карточки и поясните правку"
              />
            </label>
          )}
          <button
            className="hot full"
            onClick={decide}
            disabled={modal === "publish" ? !dir : !reason.trim()}
          >
            {modal === "publish" ? "Опубликовать" : "Вернуть автору"}
          </button>
        </Modal>
      )}
    </div>
  );
}
