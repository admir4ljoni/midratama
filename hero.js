// Morphing ASCII astronomy art for the hero.
// Each object is a brightness function f(x, y, t) -> 0..1, sampled once per character cell
// and mapped to RAMP. An object can instead return [brightness, ramp] to draw a cell with its
// own characters (Earth uses this for ocean vs land). A morph blends two objects cell by cell in a ripple from the centre,
// with a little glyph scramble mid-transition. Without JavaScript (or with reduced motion)
// the static planet written in index.html stays.
(() => {
  const pre = document.getElementById("art");
  if (!pre || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const W = 110, H = 33;   // characters; a cell is ~2x taller than wide
  const S = 30;            // cells per unit of x
  const RAMP = " .:-=+*?Z%#&@";
  const HOLD = 4.5, MORPH = 1.8, FPS = 20;  // seconds per object, seconds per morph, chunky retro frame rate

  const clamp = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = v => v * v * (3 - 2 * v);
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

  function saturn(x, y, t) {
    const r = 0.7, d2 = (x * x + y * y) / (r * r), inside = d2 < 1;
    let v = 0;
    if (inside) {
      const nx = x / r, ny = y / r, nz = Math.sqrt(1 - d2);
      v = Math.max(0, -0.6 * nx - 0.5 * ny + 0.62 * nz) * (0.85 + 0.15 * Math.sin(ny * 12 + t * 0.6));
    }
    const a = -0.3;
    const rx = x * Math.cos(a) - y * Math.sin(a), ry = (x * Math.sin(a) + y * Math.cos(a)) / 0.3;
    const d = Math.hypot(rx, ry) / r;
    const ring = (d > 1.25 && d < 1.75) || (d > 1.82 && d < 1.95);
    if (ring && (!inside || ry > 0)) { // ring passes in front on the lower half
      const phi = Math.atan2(ry, rx); // angle around the ring, in the ring's own plane
      const clumps = (0.5 + 0.5 * Math.sin(4 * phi - t * 1.2)) ** 3; // bright clumps orbiting the planet
      v = 0.5 + 0.08 * Math.sin(d * 40) + 0.42 * clumps;
    }
    return v;
  }

  // Earth: ocean drawn with waves, land with dense glyphs, polar ice, thin atmosphere; it spins.
  const OCEAN = " .-~~~=";
  const LAND = " .:+*%#&@";
  function earth(x, y, t) {
    const r = 0.85, d = Math.hypot(x, y);
    if (d >= r) return d < r + 0.035 ? 0.1 : 0; // thin atmosphere rim
    const nx = x / r, ny = y / r, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const shade = 0.12 + 0.88 * Math.max(0, -0.55 * nx - 0.45 * ny + 0.7 * nz); // lit from the upper left
    const w = t * 0.35; // spin around the vertical axis
    const px = nx * Math.cos(w) + nz * Math.sin(w), pz = -nx * Math.sin(w) + nz * Math.cos(w);
    const n = Math.sin(2.7 * px + 0.6) * Math.cos(3.1 * ny - 1.2)
            + 0.6 * Math.sin(5.3 * pz + 2.1) * Math.cos(4.7 * px + 0.4)
            + 0.35 * Math.sin(9.1 * ny + 3.3) * Math.sin(8.3 * pz - 1.7);
    if (Math.abs(ny) > 0.86) return [clamp(shade * 1.1), LAND]; // polar ice
    return n > 0.45 ? [clamp(shade), LAND] : [clamp(shade * 0.85), OCEAN];
  }

  const CRATERS = [[-0.3, -0.35, 0.18], [0.25, 0.1, 0.25], [-0.1, 0.45, 0.15], [0.45, -0.4, 0.12], [-0.5, 0.15, 0.1]];
  function moon(x, y, t) {
    const r = 0.9, d2 = (x * x + y * y) / (r * r);
    if (d2 >= 1) return 0;
    const nx = x / r, ny = y / r, nz = Math.sqrt(1 - d2);
    const p = 1.75 + 0.45 * Math.sin(t * 0.7); // light swings behind it: half moon <-> crescent
    let v = Math.max(0, nx * Math.sin(p) - ny * 0.2 + nz * Math.cos(p)) ** 0.8;
    for (const [cx, cy, cr] of CRATERS) {
      const k = Math.hypot(nx - cx, ny - cy) / cr;
      if (k < 1) v *= k > 0.85 ? 1.15 : 0.7 + 0.3 * k * k;
    }
    return clamp(0.08 + v * 0.92); // faint earthshine keeps the dark side visible
  }

  function galaxy(x, y, t) {
    const a = -0.35;
    const gx = x * Math.cos(a) - y * Math.sin(a), gy = (x * Math.sin(a) + y * Math.cos(a)) / 0.45;
    const r = Math.hypot(gx, gy), th = Math.atan2(gy, gx);
    const core = Math.exp(-((r / 0.22) ** 2));
    const arms = (0.5 + 0.5 * Math.cos(2 * (th - t * 0.25 - 2.4 * Math.log(r + 0.05)))) ** 2;
    const star = r < 1.3 && hash(x, y) > 0.97 ? 0.35 : 0; // bright clusters along the disk
    return clamp(core + (arms * 1.5 + 0.15) * Math.exp(-r / 0.5) + star * Math.exp(-r / 0.5));
  }

  function sun(x, y, t) {
    const r0 = 0.55, d = Math.hypot(x, y);
    if (d < r0) return clamp(0.72 + 0.28 * Math.sqrt(1 - (d / r0) ** 2) + 0.06 * Math.sin(x * 23 + t * 2) * Math.sin(y * 19 - t * 1.5));
    const th = Math.atan2(y, x);
    const q = d - r0, wobble = 0.6 * Math.sin(t * 1.2 + th * 3);
    const rays = (0.5 + 0.5 * Math.sin(12 * th + wobble)) ** 6; // thin flickering spikes
    return clamp(Math.exp(-q * 7) * 0.55 + rays * Math.exp(-q * 2.4) * 0.7);
  }

  function blackHole(x, y, t) {
    const rs = 0.3, d = Math.hypot(x, y);
    const dd = Math.hypot(x, y / 0.2); // thin accretion disk seen almost edge-on
    let disk = 0;
    if (dd > 0.5 && dd < 1.7) {
      const th = Math.atan2(y / 0.2, x);
      disk = Math.exp(-(dd - 0.5) * 1.5) * (0.75 + 0.25 * Math.sin(th * 6 - t * 2 + dd * 8)) * (1 - 0.35 * x / dd); // left side brighter
    }
    if (d < rs) return y > 0 ? clamp(disk) : 0; // front of the disk crosses the shadow, the back is hidden
    const photonRing = Math.exp(-(((d - 0.36) / 0.035) ** 2));
    const lensedDisk = y < 0 ? 0.7 * Math.exp(-(((d - 0.48) / 0.08) ** 2)) : 0.35 * Math.exp(-(((d - 0.42) / 0.05) ** 2));
    return clamp(Math.max(disk, photonRing + lensedDisk));
  }

  const OBJECTS = [saturn, earth, moon, galaxy, sun, blackHole];
  const norm = r => (typeof r === "number" ? [r, RAMP] : r);

  const cells = [];
  for (let r = 0; r < H; r++)
    for (let c = 0; c < W; c++) {
      const x = (c - (W - 1) / 2) / S, y = ((r - (H - 1) / 2) * 2) / S;
      const delay = clamp(Math.hypot(x / 1.8, y / 1.07)) * 0.45 + hash(c, r) * 0.15; // ripple outwards
      cells.push({ x, y, delay });
    }

  const start = performance.now();
  let last = -Infinity;

  function frame(now) {
    requestAnimationFrame(frame);
    if (now - last < 1000 / FPS) return;
    last = now;

    const T = Math.max(0, now - start) / 1000, period = HOLD + MORPH, k = Math.floor(T / period);
    const A = OBJECTS[k % OBJECTS.length], B = OBJECTS[(k + 1) % OBJECTS.length];
    const m = (T - k * period - HOLD) / MORPH; // < 0 while holding

    let out = "";
    for (let i = 0; i < cells.length; i++) {
      const { x, y, delay } = cells[i];
      let [v, ramp] = norm(A(x, y, T)), ch = null;
      if (m > 0) {
        const lt = clamp(m * 1.6 - delay);
        if (lt > 0) {
          const [b, rampB] = norm(B(x, y, T)), e = smooth(lt);
          if (lt < 1 && Math.max(v, b) > 0.05 && Math.random() < 0.18 * Math.sin(Math.PI * lt))
            ch = RAMP[4 + ((Math.random() * (RAMP.length - 4)) | 0)];
          v += (b - v) * e;
          if (e > 0.5) ramp = rampB;
        }
      }
      out += ch ?? ramp[Math.min(ramp.length - 1, (v * ramp.length) | 0)];
      if ((i + 1) % W === 0) out += "\n";
    }
    pre.textContent = out;
  }
  requestAnimationFrame(frame);
})();
