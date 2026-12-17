import { useEffect, useRef, useState } from "react";
import { Shuffle, Check, X, Images, Pencil } from "lucide-react";
import { packs, ink } from "./drawings";
import { colors, key, presets, pick } from "./walls";
const cache = [];
function mask(p) {
  if (cache[p]) return cache[p];
  const set = packs[p][1];
  let paths = "";
  const points = [
    [12, 17, 32, -24],
    [61, 12, 39, 18],
    [112, 16, 35, -15],
    [160, 12, 34, 15],
    [36, 63, 43, 19],
    [92, 60, 40, -16],
    [142, 62, 36, -22],
    [190, 57, 35, 18],
    [6, 105, 35, 12],
    [63, 113, 42, -25],
    [118, 104, 39, 17],
    [164, 107, 36, -18],
    [32, 158, 38, -25],
    [90, 157, 37, 16],
    [141, 158, 44, -14],
    [190, 151, 31, 21],
    [4, 204, 37, 12],
    [65, 203, 34, -26],
    [119, 205, 32, 15],
    [169, 200, 34, 20],
  ];
  for (let [i, [x, y, s, r]] of points.entries()) {
    const ix = [3, 5, 1, 4, 2, 0, 6, 7, 6, 7, 4, 2, 0, 1, 3, 5, 4, 6, 0, 1][i];
    paths +=
      '<g transform="translate(' +
      x +
      " " +
      y +
      ") rotate(" +
      r +
      ") scale(" +
      s / 24 +
      ') translate(-12 -12)">' +
      ink[set[ix]] +
      "</g>";
  }
  const extras = [
    [34, 30],
    [85, 31],
    [131, 37],
    [180, 31],
    [8, 52],
    [65, 78],
    [114, 81],
    [169, 77],
    [35, 103],
    [84, 132],
    [143, 128],
    [189, 117],
    [8, 143],
    [57, 157],
    [115, 143],
    [168, 167],
    [32, 190],
    [95, 187],
  ];
  for (let [i, [x, y]] of extras.entries())
    paths +=
      '<g transform="translate(' +
      x +
      " " +
      y +
      ") rotate(" +
      i * 28 +
      ')">' +
      [
        '<path d="M-4 0h8M0 -4v8"/>',
        '<circle r="3"/>',
        '<path d="M-6 3q3 -8 6 -3t6 -3"/>',
        '<path d="M-5 -3l2 5m3 -6 2 5"/>',
        '<path d="M0 -6Q1 0 6 0Q1 1 0 6Q-1 0 -6 0Q0 -1 0 -6Z"/>',
      ][i % 5] +
      "</g>";
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192" fill="none" stroke="black" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
    paths +
    "</svg>";
  return (cache[p] =
    'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")');
}
function bg(i) {
  const [, a, b, c, d] = colors[i];
  return {
    background:
      "radial-gradient(ellipse at 0 0," +
      b +
      ",transparent 74%),radial-gradient(ellipse at 96% 93%," +
      c +
      ",transparent 68%),linear-gradient(143deg," +
      a +
      "," +
      d +
      ")",
  };
}
function CardStack({ wall }) {
  const [, p, c] = wall.split("-");
  const [, deep, light, accent] = colors[c];
  const paint = { ...bg(c), "--doodle": mask(p) };
  return (
    <span
      className={"fan " + (colors[c][5] ? "ink" : "")}
      aria-hidden="true"
      style={{ "--light": light, "--deep": deep, "--accent": accent }}
    >
      <span className="fanBox">
        <span className="paper backPaper" style={paint} />
        <span className="paper midPaper" style={paint} />
        <span className="paper frontPaper" style={paint} />
      </span>
    </span>
  );
}
export function Art({ d }) {
  return (
    <div className="art" aria-hidden="true" data-cover={d.wall}>
      <CardStack wall={d.wall} />
    </div>
  );
}
function Gallery({ initial, apply, close }) {
  const el = useRef(null),
    [value, choose] = useState(initial);
  const [, p, c] = value.split("-").map(Number);
  useEffect(() => {
    let n = el.current,
      old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    n.showModal();
    return () => {
      n.close();
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      ref={el}
      className="wallDialog"
      aria-label="Обложка стопки"
      onCancel={close}
      onClick={(e) => {
        if (e.target === el.current) {
          let r = el.current.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
    >
      <header className="row">
        <h2>Обложка стопки</h2>
        <button className="ic" aria-label="Закрыть" onClick={close}>
          <X />
        </button>
      </header>
      <div className="wallBody">
        <aside>
          <div className="preview">
            <CardStack wall={value} />
          </div>
          <div className="row">
            <div>
              <h3>{packs[p][0]}</h3>
              <small>{colors[c][0]}</small>
            </div>
            <button
              className="ic"
              aria-label="Случайная обложка"
              title="Случайная обложка"
              onClick={() => choose(pick(value))}
            >
              <Shuffle />
            </button>
          </div>
          <div className="swatches">
            {colors.map(([name], i) => (
              <button
                key={name}
                aria-label={name}
                aria-pressed={i === c}
                title={name}
                style={bg(i)}
                onClick={() => choose(key(p, i))}
              >
                {i === c && <Check />}
              </button>
            ))}
          </div>
        </aside>
        <section className="themes">
          <div className="wallGrid">
            {packs.map(([name], i) => (
              <button
                key={name}
                aria-label={name}
                aria-pressed={i === p}
                onClick={() => choose(key(i, i === p ? c : presets[i]))}
              >
                <div className="thumb">
                  <CardStack wall={key(i, i === p ? c : presets[i])} />
                  {i === p && (
                    <span className="selected">
                      <Check />
                    </span>
                  )}
                </div>
                {name}
              </button>
            ))}
          </div>
        </section>
      </div>
      <footer>
        <button className="soft" onClick={close}>
          Отмена
        </button>
        <button className="hot" onClick={() => apply(value)}>
          Применить
        </button>
      </footer>
    </dialog>
  );
}
export function Palette({ d, patch }) {
  const [show, toggle] = useState(false);
  return (
    <div className="editorCover">
      <button
        className="editArt"
        aria-label="Выбрать обложку"
        onClick={() => toggle(true)}
      >
        <Art d={d} />
        <span>
          <Pencil />
        </span>
      </button>
      <div className="editorButtons">
        <button className="soft" onClick={() => toggle(true)}>
          <Images />
          Обложки
        </button>
        <button
          className="ic"
          title="Случайная обложка"
          aria-label="Случайная обложка"
          onClick={() => patch({ wall: pick(d.wall) })}
        >
          <Shuffle />
        </button>
      </div>
      {show && (
        <Gallery
          initial={d.wall}
          close={() => toggle(false)}
          apply={(wall) => {
            patch({ wall });
            toggle(false);
          }}
        />
      )}
    </div>
  );
}

// A seamless repeat for the wide cover, using the same artwork as the card backs.
const wideMasks = new Map();
function landscape(p) {
  if (wideMasks.has(p)) return wideMasks.get(p);
  const symbols = packs[p][1]
    .map((name, i) => '<g id="s' + i + '">' + ink[name] + "</g>")
    .join("");
  const marks = [
    '<path d="M-3 0h6M0 -3v6"/>',
    '<circle r="2.1"/>',
    '<path d="M-5 1q2 -5 5 -2t5 -2"/>',
    '<path d="M-3 -2l2 4m2 -4 2 4"/>',
    '<path d="M0 -5Q1 -1 5 0Q1 1 0 5Q-1 1 -5 0Q-1 -1 0 -5Z"/>',
    '<circle r="1" fill="black"/>',
  ];
  let paths = "",
    seed = 1604;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 16; i++) {
      const x = 12 + 48 * i + 24 * (j % 2) + rand() * 7 - 3.5,
        y = 17 + j * 41 + rand() * 8 - 4;
      const a = Math.round(rand() * 66 - 33),
        s = (25 + rand() * 13) / 24,
        k = (i * 3 + j * 2 + (i > 7 ? 1 : 0)) % 8;
      const group =
        '<use href="#s' +
        k +
        '" transform="rotate(' +
        a +
        ") scale(" +
        s +
        ') translate(-12 -12)" stroke-width="' +
        1.65 / s +
        '"/><g transform="translate(' +
        (22 + rand() * 3) +
        " " +
        (8 + rand() * 11) +
        ") rotate(" +
        Math.floor(rand() * 90) +
        ')" opacity=".85">' +
        marks[Math.floor(rand() * marks.length)] +
        "</g>";
      for (let dx of [0, x < 25 ? 768 : -768])
        for (let dy of [0, y < 25 ? 164 : -164]) {
          if (x + dx < -34 || x + dx > 796 || y + dy < -28 || y + dy > 192)
            continue;
          paths +=
            '<g transform="translate(' +
            (x + dx) +
            " " +
            (y + dy) +
            ')">' +
            group +
            "</g>";
        }
    }
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 768 164" fill="none" stroke="black" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><defs>' +
    symbols +
    "</defs>" +
    paths +
    "</svg>";
  const value = 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
  wideMasks.set(p, value);
  return value;
}
export function DeckBanner({ d }) {
  const [, p, c] = d.wall.split("-");
  return (
    <div
      className={"art deckBanner" + (colors[c][5] ? " pale" : "")}
      aria-hidden="true"
      data-cover={d.wall}
      style={{ ...bg(c), "--pattern": landscape(p) }}
    />
  );
}

export function cardTheme(wall) {
  const [, p, c] = wall.split("-"),
    [, base, light, accent, , pale] = colors[c];
  return {
    "--cover": bg(c).background,
    "--texture": landscape(p),
    "--tone": pale ? "#12243a" : "white",
    "--detail": pale ? ".34" : ".44",
    "--shade": base,
    "--accentInk": pale ? "#293344" : base,
    "--glow": light,
    "--accentEdge": accent,
  };
}
