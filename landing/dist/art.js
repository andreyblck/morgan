const computer = document.createElement("canvas");
computer.width = 180;
computer.height = 146;
const ctx = computer.getContext("2d");
const ink = "#0c0b0e",
  deep = "#4e2d22",
  brown = "#8a4727",
  rust = "#be6128",
  gold = "#ed8932",
  sun = "#ffad48",
  light = "#ffcd78",
  white = "#ffe5ad";
function dot(x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}
function line(x, y, u, v, c, t = 1) {
  let n = Math.max(Math.abs(x - u), Math.abs(y - v), 1);
  for (let i = 0; i <= n; i++) dot(x + ((u - x) * i) / n, y + ((v - y) * i) / n, c, t, t);
}
function poly(c, ...p) {
  for (let y = Math.min(...p.map((a) => a[1])); y <= Math.max(...p.map((a) => a[1])); y++) {
    let xs = [];
    p.forEach(([x1, y1], i) => {
      let [x2, y2] = p[(i + 1) % p.length];
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y))
        xs.push(Math.round(x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)));
    });
    xs.sort((a, b) => a - b);
    for (let i = 0; i < xs.length; i += 2) dot(xs[i], y, c, xs[i + 1] - xs[i] + 1);
  }
}
function chain(c, t, ...points) {
  points.slice(1).forEach((p, i) => line(...points[i], ...p, c, t));
}
function star(x, y, s) {
  for (let i = -s; i <= s; i++) {
    let w = Math.floor(((s - Math.abs(i)) ** 2 / s) * 0.52);
    dot(x - w, y + i, s > 3 ? sun : light, w * 2 + 1);
  }
  line(x - s, y, x + s, y, sun);
  dot(x, y, white);
}
const cable = [
  [120, 92],
  [145, 89],
  [151, 91],
  [153, 96],
  [150, 100],
  [137, 103],
  [133, 108],
  [133, 114],
];
chain(ink, 4, ...cable);
chain(brown, 2, ...cable);
function box(x, y, w, h, d, front, side, top) {
  let a = [x, y],
    b = [x + w, y + Math.round(w * 0.12)],
    c = [b[0] + d, b[1] - Math.round(d * 0.45)],
    e = [x + d, y - Math.round(d * 0.45)],
    f = [x, y + h],
    g = [b[0], b[1] + h],
    j = [c[0], c[1] + h];
  poly(top, a, b, c, e);
  poly(side, b, c, j, g);
  poly(front, a, b, g, f);
  chain(ink, 2, a, e, c, j, g, f, a, b, c);
  chain(ink, 2, b, g);
  chain(light, 1, [x + 2, y + 2], [b[0] - 1, b[1] + 2]);
}
box(39, 81, 68, 17, 28, gold, brown, sun);
for (let i = 0; i < 7; i++) line(112 + i * 3, 94 - i, 112 + i * 3, 101 - i, deep);
line(45, 87, 102, 94, light);
line(46, 89, 72, 92, deep, 2);
line(79, 93, 99, 95, ink, 2);
dot(96, 100, white, 4, 2);
box(48, 76, 51, 7, 24, rust, deep, brown);
box(38, 24, 70, 56, 27, sun, rust, light);
chain(white, 1, [40, 23], [65, 12], [132, 20]);
line(110, 34, 133, 24, sun, 2);
for (let i = 0; i < 10; i++) {
  line(113 + i * 2, 43 - i, 113 + i * 2, 62 - i, deep);
  line(113 + i * 2, 64 - i, 113 + i * 2, 66 - i, brown);
}
for (let i = 0; i < 7; i++)
  line(76 + i * 4, 16 + Math.round(i * 0.5), 66 + i * 4, 20 + Math.round(i * 0.5), brown);
for (let y = 0; y < 13; y++)
  for (let x = 0; x < 23; x++)
    if ((x + y) % 2 === 0) dot(111 + x, 74 + y - Math.round(x * 0.45), brown);
function bezel(x, y, w, h, r, c) {
  for (let i = 0; i < w; i++) {
    let k = Math.min(i, w - i - 1),
      off = k < r ? Math.round(r - Math.sqrt(r * r - (r - k) ** 2)) : 0;
    dot(x + i, y + off + i * 0.12, c, 1, h - 2 * off);
  }
}
bezel(42, 29, 64, 44, 5, white);
bezel(42, 28, 64, 44, 5, brown);
bezel(44, 30, 60, 40, 6, deep);
bezel(46, 32, 57, 37, 6, ink);
bezel(48, 34, 53, 33, 6, "#211b19");
for (let i = 0; i < 11; i++) line(51, 36 + i * 3, 97, 42 + i * 3, "#30221a");
chain("#64412b", 1, [50, 44], [50, 40], [53, 37], [67, 39]);
chain(gold, 4, [60, 43], [68, 51], [60, 57]);
line(74, 59, 87, 60, gold, 3);
chain(light, 3, [60, 43], [68, 51], [60, 57]);
line(74, 59, 87, 60, light, 2);
for (let i = 0; i < 6; i++) dot(45 + i * 3, 74 + Math.round(i * 0.36), brown, 2, 3);
dot(94, 80, deep, 8, 4);
dot(95, 81, white, 5, 2);
box(22, 118, 76, 5, 17, sun, brown, light);
for (let r = 0; r < 4; r++)
  for (let i = 0; i < 13; i++) {
    let x = 26 + 3 * r + 5 * i,
      y = 117 - r * 3 + Math.round(i * 0.62);
    if (r === 0 && i > 2 && i < 9) continue;
    let w = r === 0 && i === 2 ? 34 : 4;
    line(x, y, x + w - 1, y + Math.floor(w * 0.12), deep, 2);
    line(x + 1, y - 1, x + w - 1, y - 1 + Math.floor(w * 0.12), i === 12 ? gold : white);
  }
poly(
  brown,
  [121, 117],
  [132, 111],
  [141, 113],
  [145, 119],
  [143, 123],
  [134, 129],
  [124, 128],
  [120, 124]
);
poly(sun, [121, 117], [132, 111], [140, 113], [142, 119], [133, 125], [123, 124], [120, 122]);
chain(light, 2, [121, 118], [132, 112], [138, 113]);
line(129, 113, 140, 117, brown);
line(138, 112, 134, 115, ink, 2);

// Draw the skyline once, then composite the actors at native pixel resolution.
const world = document.querySelector("#world");
const scene = world.getContext("2d");
scene.imageSmoothingEnabled = false;
const sky = document.createElement("canvas");
sky.width = world.width;
sky.height = world.height;
const bg = sky.getContext("2d");
function pixel(g, x, y, c, w = 1, h = 1) {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}
let seed = 413;
function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
const halo = bg.createRadialGradient(194, 85, 8, 194, 85, 187);
halo.addColorStop(0, "#ec8735");
halo.addColorStop(0.33, "#753513");
halo.addColorStop(0.65, "#251919");
halo.addColorStop(1, "#0e0f11");
bg.fillStyle = halo;
bg.fillRect(0, 0, 396, 102);
for (let i = 0; i < 3900; i++) {
  const x = random() * 396,
    y = random() * 103;
  if ((Math.floor(x) + Math.floor(y)) % 2)
    pixel(bg, x, y, random() > 0.5 ? "#ffb23418" : "#00000030");
}
for (let y = -61; y <= 24; y++) {
  const radius = Math.round(Math.sqrt(61 * 61 - y * y));
  if (y > -18 && (y + 18) % 7 <= Math.floor((y + 18) / 10)) continue;
  pixel(
    bg,
    193 - radius,
    75 + y,
    "hsl(" + (34 - y * 0.21) + " 97% " + (58 - y * 0.32) + "%)",
    radius * 2
  );
}
for (const [ground, color, glint] of [
  [91, "#723c27", "#dc8244"],
  [96, "#402621", "#ab5926"],
  [102, "#1a191e", "#df8237"],
]) {
  for (let x = 0; x < 396; ) {
    const w = Math.floor(5 + random() * 14),
      h = Math.floor(5 + random() ** 2 * 34),
      y = ground - h;
    pixel(bg, x, y, color, w, h);
    if (random() < 0.42) {
      pixel(bg, x + 2, y - 4, color, w - 4, 4);
      pixel(bg, x + 3, y - 12, color, 1, 8);
      pixel(bg, x + 3, y - 13, glint);
    }
    for (let j = 2; j < h; j += 4)
      for (let i = 2; i < w - 1; i += 3) if (random() < 0.3) pixel(bg, x + i, y + j, glint, 1, 2);
    x += w;
  }
}
pixel(bg, 0, 102, "#121216", 396, 42);
pixel(bg, 0, 102, "#e68134", 396);
for (let y = 1; y < 42; y++) {
  for (let x = -14; x < 15; x++)
    pixel(bg, 196 + x * (9 + y * 1.8), 102 + y, "#64331d", 1 + Math.floor(Math.abs(x) * 0.25));
  if ([3, 7, 13, 22, 35].includes(y)) pixel(bg, 0, 102 + y, "#61351e", 396);
}
const stars = Array.from({ length: 76 }, () => [random() * 396, random() * 62, random() * 10]);
const frame = ctx.getImageData(0, 0, 180, 146);
let gazeX = 0,
  gazeY = 0;
world.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" || reduced.matches) return;
  gazeX = Math.round((event.offsetX / world.clientWidth - 0.5) * 10);
  gazeY = Math.round((event.offsetY / world.clientHeight - 0.5) * 6);
});
world.addEventListener("pointerleave", () => {
  gazeX = 0;
  gazeY = 0;
});
function drawFace(mood, t) {
  ctx.putImageData(frame, 0, 0);
  bezel(48, 34, 53, 33, 6, mood === "sleep" ? "#151217" : "#261a18");
  for (let i = 0; i < 10; i++) line(51, 36 + i * 3, 97, 42 + i * 3, "#38211b");
  const color = mood === "done" ? "#ffdf90" : light;
  if (mood === "sleep") {
    line(59, 52, 67, 53, brown, 2);
    line(81, 54, 89, 55, brown, 2);
  } else if (mood === "working") {
    for (let i = 0; i < 3; i++)
      dot(61 + i * 11, 50 + i - (Math.floor(t * 4) % 3 === i ? 4 : 0), color, 5, 5);
  } else {
    for (const x of [59, 82]) {
      const y = x === 59 ? 44 : 46;
      if (mood === "done") chain(color, 3, [x, y + 4], [x + 4, y], [x + 8, y + 5]);
      else if (t % 3.8 > 3.62) dot(x, y + 5, color, 7, 2);
      else dot(x + 2 + (t ? gazeX : 0), y + (t ? gazeY : 0), color, 5, 10);
    }
    chain(color, 2, [68, 55], [71, 58], [77, 59], [80, 56]);
    dot(56, 54, rust, 7, 2);
    dot(86, 57, rust, 7, 2);
  }
}
function sparkle(x, y, r, c) {
  pixel(scene, x - r, y, c, 2 * r + 1);
  pixel(scene, x, y - r, c, 1, 2 * r + 1);
  if (r > 2) pixel(scene, x - 1, y - 1, c, 3, 3);
}
let sceneState = { mood: "idle", agents: [], focus: -1 };
let lastTime = 0,
  lastFrame = 0,
  celebrateUntil = 0;
function drawScene(t) {
  const { mood, agents, focus } = sceneState;
  scene.drawImage(sky, 0, 0);
  for (const [x, y, offset] of stars) {
    if (Math.abs(193 - x) < 62 || Math.sin(t + offset) < -0.63) continue;
    sparkle(Math.round(x), Math.round(y), offset > 9.2 ? 2 : 0, offset > 8 ? light : "#9b6944");
  }
  // A single streak crosses alternating sides of the skyline.
  const elapsed = (t + 5) % 7;
  if (elapsed < 0.95) {
    const left = Math.floor((t + 5) / 7) % 2 === 0;
    const x = Math.round(left ? 136 - elapsed * 108 : 356 - elapsed * 108);
    const y = Math.round(6 + elapsed * 41);
    for (let i = 1; i < 24; i++)
      pixel(scene, x + i, y - i * 0.38, i < 6 ? sun : i < 14 ? rust : brown);
    sparkle(x, y, elapsed < 0.72 ? 2 : 1, white);
  }
  const success = mood === "done";
  drawFace(mood, t);
  pixel(scene, 137, 117, "#100f13", 106, 9);
  scene.drawImage(ctx.canvas, 111, 0);
  agents.forEach((index, i) => {
    const [, , , , color, rows] = team[index];
    const active = index === focus;
    const x = [97, 274, 44, 326][i];
    const y =
      [88, 81, 76, 90][i] +
      Math.round(Math.sin(i * 2 + t * 2) * (active ? 4 : 2)) -
      (success ? 4 : 0);
    const dir = x < 190 ? 1 : -1;
    const target = dir === 1 ? 155 : 235;
    const start = x + 10;
    pixel(scene, Math.min(target, start), 111, "#b8783980", Math.abs(target - start));
    const phase = Math.floor((t * 28) % Math.abs(target - start));
    pixel(scene, start + phase * dir, 111, color, 4);
    pixel(scene, x, 114, "#251919", 22, 2);
    pixel(scene, x + 4, 115, color, 14, 1);
    if (active) {
      for (let k = 0; k < 5; k++)
        pixel(scene, x + 4 * k, 111 - ((Math.floor(t * 14) + k * 5) % 22), color, 1, 2);
      sparkle(x + 26, y - 3, 3, white);
    }
    rows.forEach((row, r) =>
      [...row].forEach((v, c) => {
        if (v === "1") pixel(scene, x + c * 3, y + r * 3 + 2, ink, 3, 4);
      })
    );
    rows.forEach((row, r) =>
      [...row].forEach((v, c) => {
        if (v === "1") pixel(scene, x + c * 3, y + r * 3, color, 3, 3);
      })
    );
  });
  if (success)
    for (let i = 0; i < 17; i++) {
      const x = 48 + i * 18,
        y = 88 - (Math.floor(15 * t + i * 31) % 79);
      if (Math.abs(x - 192) > 45) sparkle(x, y, i % 4 === 0 ? 2 : 1, i % 2 ? sun : light);
    }
  if (mood === "sleep") pixel(scene, 0, 0, "#0d0e1190", 396, 144);
}
function animateScene(now) {
  if (now - lastTime > 80) {
    lastTime = now;
    drawScene(now / 1000);
  }
  lastFrame = requestAnimationFrame(animateScene);
}
function setScene(state, moving) {
  const celebrate =
    state.mood === "done" && sceneState.mood !== "done" && !reduced.matches && !document.hidden;
  if (celebrate) celebrateUntil = performance.now() + 1800;
  sceneState = state;
  cancelAnimationFrame(lastFrame);
  drawScene(moving ? performance.now() / 1000 : 0);
  if (moving || celebrate) lastFrame = requestAnimationFrame(animateScene);
}
