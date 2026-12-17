import { packs } from "./drawings";
export const colors = [
  ["Космос", "#171946", "#4962b6", "#1581ad", "#041f4e"],
  ["Лазурь", "#1e64db", "#10aed0", "#1268b2", "#0936a2"],
  ["Мята", "#75dcb2", "#c1e28a", "#52bbba", "#f4e284", 1],
  ["Графит", "#141a24", "#4e586b", "#222633", "#141722"],
  ["Лагуна", "#044558", "#008f8e", "#2cbbb1", "#105167"],
  ["Плазма", "#4b2bb7", "#8473fa", "#365de0", "#41248a"],
  ["Пламя", "#ae3126", "#f99b2d", "#f26031", "#c52e25"],
  ["Лёд", "#78bdf1", "#a6dfec", "#8fa8fa", "#97dfc8", 1],
  ["Мёд", "#fba550", "#ffe267", "#ffc74e", "#ff925c", 1],
  ["Хаки", "#132e30", "#668332", "#629353", "#183e34"],
  ["Сумерки", "#262039", "#6c4f80", "#b66245", "#4b3448"],
  ["Неон", "#29397e", "#038fa0", "#4f44b0", "#151951"],
  ["Сталь", "#91a2b5", "#e1e7ee", "#a4bed0", "#c0cbe4", 1],
  ["Рубин", "#7d1930", "#ea5345", "#ac2943", "#610d29"],
  ["Лайм", "#98dd82", "#d5f558", "#8addad", "#c6dc63", 1],
  ["Индиго", "#28266e", "#4a42e1", "#8160bd", "#17398b"],
];
export const key = (p, c) => "w1-" + p + "-" + c;
export const presets = [
  0, 5, 9, 11, 4, 3, 6, 7, 8, 13, 10, 14, 1, 2, 12, 15, 4, 3, 6, 11, 8, 0, 9, 5,
];
const all = packs.flatMap((_, p) => colors.map((_, c) => key(p, c)));
export const pick = (previous) => {
  let next;
  do {
    next = all[Math.floor(Math.random() * all.length)];
  } while (next === previous);
  return next;
};
// Version 1 uses immutable identifiers. No rewrites of legacy themes,
// test projections, exam references or student progress are required.
export function wallFor(org, kind, id) {
  let hash = 2166136261;
  for (const c of [org, kind, id].join("/"))
    hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return all[((hash ^ (hash >>> 16)) >>> 0) % all.length];
}
