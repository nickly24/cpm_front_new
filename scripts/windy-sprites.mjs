// Original CPM pixel character. Run with Node to bake the two animation strips.
// All drawing uses integer pixel coordinates, with no resampling between frames.
import sharp from "sharp";
import { fileURLToPath } from "node:url";
const dir = fileURLToPath(new URL("../public/arts/", import.meta.url));
const size = 72;
const ink = "351e38",
  deep = "231d36",
  mid = "44345b",
  violet = "62549c",
  lav = "9685ea",
  light = "ffd260",
  cream = "fff9dd",
  white = "ffffff",
  coral = "ee6730",
  amber = "ffa12c",
  gold = "ffbc36",
  red = "b73c31",
  orange = "ff8225";
const colors = new Map();
let pixels, dx, dy;
function dot(x, y, c) {
  x += dx;
  y += dy;
  if (x < 0 || y < 0 || x >= size || y >= size) return;
  if (!colors.has(c)) colors.set(c, Buffer.from(c + "ff", "hex"));
  pixels.set(colors.get(c), (y * size + x) * 4);
}
function box(x, y, w, h, c) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) dot(i, j, c);
}
function line(x, y, xx, yy, c, w = 1) {
  const n = Math.max(Math.abs(xx - x), Math.abs(yy - y), 1);
  for (let i = 0; i <= n; i++)
    box(Math.round(x + ((xx - x) * i) / n), Math.round(y + ((yy - y) * i) / n), w, w, c);
}
function inside(x, y, X, Y, rx, ry) {
  return ((x - X) / rx) ** 2 + ((y - Y) / ry) ** 2 <= 1.015;
}
function oval(x, y, rx, ry, c) {
  for (let j = -ry; j <= ry; j++)
    for (let i = -rx; i <= rx; i++) if (inside(i, j, 0, 0, rx, ry)) dot(x + i, y + j, c);
}
function polygon(points, c) {
  const ys = points.map((p) => p[1]);
  for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
    const cross = [];
    for (let i = 0; i < points.length; i++) {
      const [x1, y1] = points[i],
        [x2, y2] = points[(i + 1) % points.length];
      if (y1 > y != y2 > y) cross.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
    }
    cross.sort((a, b) => a - b);
    for (let i = 0; i < cross.length; i += 2) line(Math.round(cross[i]), y, Math.round(cross[i + 1]), y, c);
  }
}
function sparkle(x, y, r, c) {
  line(x - r, y, x + r, y, c);
  line(x, y - r - 1, x, y + r + 1, c);
  if (r >= 2) box(x - 1, y - 1, 3, 3, c);
  dot(x, y, cream);
}
function paw(x, y, r = 5) {
  oval(x, y, r + 1, r + 1, ink);
  oval(x, y, r, r, red);
  oval(x, y - 1, r, r - 1, coral);
  oval(x - 1, y - 2, r - 1, r - 2, amber);
  line(x - 2, y - 3, x - 1, y - 3, light);
}
function body() {
  for (const x of [28, 43]) {
    oval(x, 63, 6, 6, deep);
    oval(x, 63, 4, 5, red);
    oval(x, 64, 4, 3, coral);
    box(x - 3, 63, 5, 2, amber);
    line(x - 3, 67, x + 3, 67, ink);
  }
  oval(35, 52, 15, 12, ink);
  oval(35, 52, 13, 10, red);
  oval(35, 51, 13, 9, coral);
  oval(35, 51, 12, 8, amber);
  polygon(
    [
      [26, 46],
      [44, 46],
      [35, 61],
    ],
    red,
  );
  polygon(
    [
      [29, 48],
      [41, 48],
      [35, 59],
    ],
    cream,
  );
  box(35, 55, 2, 2, mid);
  for (const x of [30, 38]) {
    box(x - 1, 48, 5, 7, ink);
    box(x, 49, 4, 5, violet);
    box(x, 49, 3, 2, lav);
  }
  box(33, 49, 5, 5, deep);
  box(34, 50, 3, 3, "9575f5");
  dot(34, 50, white);
}
function book() {
  polygon(
    [
      [12, 45],
      [25, 42],
      [30, 58],
      [29, 61],
      [16, 65],
      [13, 62],
      [10, 49],
    ],
    deep,
  );
  polygon(
    [
      [12, 47],
      [25, 44],
      [29, 58],
      [27, 60],
      [15, 63],
      [11, 49],
    ],
    "206268",
  );
  polygon(
    [
      [13, 48],
      [24, 45],
      [28, 57],
      [16, 60],
    ],
    "239490",
  );
  line(15, 60, 27, 57, deep);
  line(16, 61, 28, 58, cream);
  line(17, 62, 28, 59, "ffce86");
  line(13, 49, 15, 58, "53d7bb");
  line(14, 47, 24, 44, "84e4ba");
  line(16, 50, 23, 48, light);
  line(18, 52, 22, 51, cream);
  line(20, 64, 20, 61, red);
  line(21, 64, 21, 61, coral);
  paw(14, 55, 4);
}
function pencil(x, y, lean) {
  const ax = x + lean,
    ay = y - 19;
  const bx = x - Math.round(lean / 3),
    by = y + 5;
  line(ax - 2, ay - 2, bx - 2, by - 2, ink, 5);
  line(ax - 1, ay - 1, bx - 1, by - 1, "fc8a17", 3);
  line(ax - 1, ay, bx - 1, by, light);
  box(ax - 1, ay - 2, 3, 3, "ffe2a1");
  box(ax - 1, ay - 3, 3, 1, ink);
  dot(ax, ay - 4, ink);
  dot(ax, ay - 3, ink);
  box(bx - 1, by - 2, 3, 2, "c2eced");
  box(bx - 1, by, 3, 2, "fa6276");
}
function cap(swing) {
  // Slanted mortarboard, with the tassel behind the glasses.
  polygon(
    [
      [18, 10],
      [41, 10],
      [42, 18],
      [32, 17],
      [20, 22],
    ],
    deep,
  );
  polygon(
    [
      [20, 12],
      [38, 12],
      [39, 16],
      [29, 16],
      [21, 20],
    ],
    mid,
  );
  line(22, 17, 25, 16, violet, 2);
  polygon(
    [
      [5, 14],
      [25, 2],
      [51, 7],
      [51, 10],
      [29, 20],
      [6, 17],
    ],
    deep,
  );
  polygon(
    [
      [8, 14],
      [25, 4],
      [48, 8],
      [29, 17],
    ],
    violet,
  );
  polygon(
    [
      [9, 14],
      [30, 6],
      [47, 8],
      [29, 16],
    ],
    mid,
  );
  line(13, 11, 24, 5, lav);
  line(25, 4, 35, 6, "afa2ff");
  line(17, 16, 29, 18, violet);
  line(11, 14, 27, 9, ink, 2);
  line(11, 14, 27, 9, gold);
  oval(28, 9, 3, 2, ink);
  box(26, 8, 4, 2, light);
  dot(27, 8, cream);
  line(10, 14, 8 + swing, 22, ink, 3);
  line(11, 14, 9 + swing, 22, light);
  oval(9 + swing, 23, 3, 3, ink);
  box(7 + swing, 23, 5, 6, ink);
  box(8 + swing, 22, 3, 2, gold);
  box(8 + swing, 25, 3, 3, coral);
  box(8 + swing, 25, 1, 3, light);
}
function cloud() {
  const lobes = [
    [17, 30, 10, 10],
    [21, 36, 12, 11],
    [34, 35, 17, 13],
    [47, 36, 13, 11],
    [53, 30, 10, 10],
    [48, 23, 10, 10],
    [35, 21, 13, 11],
    [23, 24, 11, 11],
  ];
  const has = (x, y) => lobes.some((l) => inside(x, y, ...l));
  const edge = (x, y, n) => !has(x - n, y) || !has(x + n, y) || !has(x, y - n) || !has(x, y + n);
  for (let y = 9; y <= 49; y++)
    for (let x = 6; x <= 64; x++) {
      if (!has(x, y)) continue;
      let c = orange;
      if (edge(x, y, 2)) c = ink;
      else if (edge(x, y, 3)) c = y < 25 ? light : red;
      else if (!has(x + 3, y + 5)) c = coral;
      else if (!has(x - 3, y - 5)) c = light;
      else if (!has(x - 4, y - 9) || y < 30) c = amber;
      if (c !== ink && y < 25 && x > 27 && x < 44 && y > 16 && y <= 19 + (44 - x) / 5) c = orange;
      dot(x, y, c);
    }
  oval(35, 38, 10, 6, "ffb53a");
  oval(35, 39, 7, 5, "ffca52");
  box(43, 16, 5, 2, "fff29d");
  box(48, 17, 3, 2, "ffe47a");
  box(52, 19, 2, 2, light);
  box(57, 24, 2, 2, light);
  box(12, 29, 2, 3, gold);
  for (const x of [19, 51]) {
    oval(x, 39, 4, 2, "ee5b32");
    box(x - 2, 38, 5, 2, "ff8450");
    dot(x - 1, 38, "ffd087");
  }
}
function glasses(gx, gy, blink, think) {
  line(11, 29, 17, 31, ink, 2);
  line(53, 30, 58, 29, ink, 2);
  line(32, 30, 37, 30, deep, 3);
  box(34, 30, 3, 1, "65536e");
  for (const x of [24, 46]) {
    oval(x, 33, 10, 10, "dc5028");
    oval(x, 31, 10, 10, deep);
    oval(x, 31, 8, 8, "ffc47e");
    oval(x, 30, 8, 7, cream);
    for (let j = -8; j <= 8; j++)
      for (let i = -8; i <= 8; i++)
        if (inside(i, j, 0, 0, 8, 8) && !inside(i, j, 0, 0, 7, 7) && j < 0) dot(x + i, 31 + j, "efab58");
    line(x - 6, 26, x - 4, 24, white, 2);
    box(x - 6, 29, 2, 1, white);
    box(x - 3, 22, 5, 1, "716180");
    box(x - 7, 24, 2, 2, "88738c");
    const px = x + gx + (x < 35 ? 1 : -1),
      py = 31 + gy;
    if (blink) {
      line(px - 3, py, px + 2, py, ink, 2);
    } else {
      oval(px, py, 3, 5, deep);
      box(px - 2, py - 3, 5, 7, deep);
      box(px - 1, py + 2, 3, 2, "784458");
      box(px - 2, py - 3, 2, 2, white);
      dot(px + 1, py + 1, white);
    }
  }
  if (think) {
    box(34, 40, 4, 2, ink);
    box(35, 41, 2, 1, "ae4441");
  } else {
    box(32, 39, 2, 2, ink);
    box(38, 39, 2, 2, ink);
    box(33, 40, 6, 2, ink);
    box(34, 42, 4, 1, red);
  }
}
function frame(n, thinking) {
  pixels = Buffer.alloc(size * size * 4);
  dx = dy = 0;
  const phase = n % 16;
  const lift = thinking ? [0, 1, 2, 3, 4, 4, 4, 3, 4, 5, 5, 4, 4, 3, 2, 1][phase] : 0;
  const bob = thinking
    ? [0, 0, 1, 1, 0, 0, -1, -1, -1, 0, 0, 0, -1, -1, 0, 0][phase]
    : n >= 4 && n <= 10
      ? 1
      : 0;
  const blink = thinking ? phase === 2 || phase === 13 : n === 11;
  const gaze = thinking ? (phase < 3 ? 0 : phase < 8 ? -2 : phase < 14 ? 2 : 0) : 0;
  const armX = 54 - lift * 2,
    armY = 53 - lift * 2;
  body();
  line(43, 51, armX - 2, armY - 3, ink, 7);
  line(44, 52, armX - 1, armY - 2, orange, 5);
  dy = bob;
  dx = thinking && phase >= 6 && phase < 11 ? -1 : 0;
  cloud();
  cap(bob);
  glasses(gaze, thinking && lift >= 3 ? -2 : 0, blink, thinking && lift >= 2);
  dx = dy = 0;
  book();
  pencil(armX + 2, armY, thinking ? 7 + lift : 7 + (Math.floor(n / 6) % 2));
  paw(armX, armY);
  if (!thinking) {
    sparkle(60, 11, n >= 9 && n <= 12 ? 1 : 3, "ffb228");
    sparkle(5, 41, n >= 4 && n <= 7 ? 2 : 1, "ad86ed");
  } else {
    const count = phase < 2 ? 0 : phase < 6 ? 1 : phase < 10 ? 2 : phase < 14 ? 3 : 0;
    for (let i = 0; i < count; i++) {
      const x = 55 + 6 * i,
        y = 9 + (i === count - 1 && phase % 4 === 2 ? -2 : 0);
      oval(x, y, 2, 2, deep);
      box(x - 1, y - 1, 3, 3, light);
    }
    if (phase === 14 || phase === 15) sparkle(61, 10, phase === 14 ? 4 : 2, "ffa624");
  }
  return pixels;
}
for (const mode of ["idle", "think"]) {
  const frames = Array.from({ length: 17 }, (_, i) => frame(i % 16, mode === "think"));
  const sheet = Buffer.concat(
    Array.from({ length: size }, (_, y) =>
      Buffer.concat(frames.map((p) => p.subarray(y * size * 4, (y + 1) * size * 4))),
    ),
  );
  await sharp(sheet, { raw: { width: size * 17, height: size, channels: 4 } })
    .png({ palette: true })
    .toFile(dir + "windy-" + mode + ".png");
}

// Separately drawn 28px portrait. Fine details of the full figure would be
// less than one pixel wide at composer size.
pixels = Buffer.alloc(size * size * 4);
dx = dy = 0;
oval(14, 14, 12, 9, deep);
oval(14, 14, 11, 8, red);
oval(14, 13, 11, 8, orange);
oval(14, 12, 10, 6, amber);
oval(14, 18, 4, 3, light);
box(3, 13, 23, 2, deep);
for (const x of [9, 19]) {
  oval(x, 14, 5, 5, deep);
  oval(x, 14, 4, 4, cream);
  box(x - 1, 12, 3, 5, deep);
  dot(x - 1, 12, white);
  dot(x + 1, 16, "854032");
  box(x - 2, 10, 2, 1, white);
}
box(13, 18, 3, 1, deep);
dot(12, 17, deep);
dot(16, 17, deep);
polygon(
  [
    [0, 6],
    [9, 0],
    [22, 2],
    [22, 4],
    [12, 9],
    [8, 10],
    [1, 8],
  ],
  deep,
);
polygon(
  [
    [2, 6],
    [9, 1],
    [19, 3],
    [10, 8],
  ],
  mid,
);
line(4, 5, 9, 2, lav);
line(1, 6, 1, 11, deep, 2);
line(2, 6, 9, 4, light);
box(1, 10, 2, 3, gold);
box(19, 7, 3, 1, light);
await sharp(pixels, { raw: { width: size, height: size, channels: 4 } })
  .extract({ left: 0, top: 0, width: 28, height: 24 })
  .png({ palette: true })
  .toFile(dir + "windy-face.png");
