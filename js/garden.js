// Jardín zen interactivo de la portada. Todo procedural (sin imágenes) y teñido con la paleta.
// Capa base (estática; se redibuja al cambiar paleta o tamaño): arena rastrillada, estanque,
// islas de musgo, piedras y camino de piedras. Capa fx (animada): peces koi, nenúfares por
// encima de los peces, marcas del rastrillo, círculos, ondas, pétalos y hojas de arce.
(function (N) {
  const { mix, hexToRgb, isLight } = N.color;
  const TAU = Math.PI * 2;
  const TRAIL_LIFE = 14;   // segundos hasta que la arena se asienta
  const MAX_SEGMENTS = 900;
  const KOI_PROFILE = [.55, .86, 1, .98, .9, .76, .6, .44, .3, .17]; // ancho del cuerpo, cabeza -> cola

  const clock = () => performance.now() / 1000;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

  function rng(seed) { // mulberry32: composición estable entre redibujos
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function rgba(hex, a) {
    const [r, g, b] = hexToRgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  }

  // Contorno orgánico: radios con ruido suavizado, aplastado y rotado.
  function blobPoints(radius, seed, rough, squash, rot) {
    const rand = rng(seed);
    const n = 18, raw = [];
    for (let i = 0; i < n; i++) raw.push(1 + (rand() - .5) * rough);
    const sm = raw.map((v, i) => (raw[(i + n - 1) % n] + v * 2 + raw[(i + 1) % n]) / 4);
    const cr = Math.cos(rot || 0), sr = Math.sin(rot || 0);
    return sm.map((v, i) => {
      const a = (i / n) * TAU;
      const x = Math.cos(a) * radius * v, y = Math.sin(a) * radius * v * squash;
      return [x * cr - y * sr, x * sr + y * cr];
    });
  }

  function smoothPath(cx, cy, pts) {
    const path = new Path2D();
    const mid = i => {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    };
    const m0 = mid(pts.length - 1);
    path.moveTo(cx + m0[0], cy + m0[1]);
    pts.forEach((p, i) => {
      const m = mid(i);
      path.quadraticCurveTo(cx + p[0], cy + p[1], cx + m[0], cy + m[1]);
    });
    path.closePath();
    return path;
  }

  function create(host, baseCanvas, fxCanvas, opts) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bctx = baseCanvas.getContext('2d');
    const fctx = fxCanvas.getContext('2d');
    const padsCanvas = document.createElement('canvas'); // nenúfares: se dibujan encima de los peces
    const pctx = padsCanvas.getContext('2d');
    let W = 0, H = 0, scale = 1;
    let pal = null, colors = null, layout = null;
    let segments = [], rings = [], ripples = [], petals = [], kois = [];
    let pointer = null, rake = null, lastRake = null;
    let running = false, visible = true, raf = 0, lastT = 0, nextDrop = 2;
    let baseTimer = 0;
    const onFirstInteract = opts && opts.onFirstInteract;
    let interacted = false;

    // ---------- composición ----------

    function stonePath(p0, c, p1, n, m, seed) {
      const rand = rng(seed), out = [];
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n;
        const x = (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0];
        const y = (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1];
        const tx = 2 * (1 - t) * (c[0] - p0[0]) + 2 * t * (p1[0] - c[0]);
        const ty = 2 * (1 - t) * (c[1] - p0[1]) + 2 * t * (p1[1] - c[1]);
        const tl = Math.hypot(tx, ty) || 1;
        const zig = (i % 2 ? 1 : -1) * m * .018;
        out.push({
          x: x - (ty / tl) * zig, y: y + (tx / tl) * zig,
          r: m * (.03 + rand() * .01), rot: Math.atan2(ty, tx) + (rand() - .5) * .8,
          squash: .72 + rand() * .14, seed: seed * 31 + i
        });
      }
      return out;
    }

    function computeLayout() {
      const m = Math.min(W, H);
      const narrow = W < 720;
      let rocks, pond, stones;
      if (narrow) {
        pond = { x: .98 * W, y: .06 * H, rx: .58 * W, ry: .2 * H };
        rocks = [
          { x: .2 * W, y: .3 * H, r: .1 * m, seed: 11 },
          { x: .1 * W, y: .55 * H, r: .05 * m, seed: 37 },
          { x: .88 * W, y: .93 * H, r: .075 * m, seed: 23 }
        ];
        stones = stonePath([-.02 * W, .06 * H], [.18 * W, .2 * H], [.42 * W, .2 * H], 5, m * 1.2, 5);
      } else {
        pond = { x: .845 * W, y: .17 * H, rx: .21 * W, ry: .31 * H };
        rocks = [
          { x: .15 * W, y: .3 * H, r: .085 * m, seed: 11 },
          { x: .6 * W, y: .15 * H, r: .04 * m, seed: 23 },
          { x: .085 * W, y: .8 * H, r: .058 * m, seed: 37 },
          { x: .27 * W, y: .91 * H, r: .03 * m, seed: 41 },
          { x: .7 * W, y: .93 * H, r: .045 * m, seed: 61 }
        ];
        stones = stonePath([1.01 * W, .99 * H], [.86 * W, .82 * H], [.84 * W, .5 * H], 7, m, 5);
      }
      const spacing = Math.max(7, m * 0.0115);
      rocks.forEach(r => {
        r.moss = r.r * 1.42;
        r.zone = r.moss + spacing * 4.5;
        r.shape = blobPoints(r.r, r.seed, .34, .86, 0);
        r.mossShape = blobPoints(r.moss, r.seed + 100, .3, .82, (r.seed % 7) * .4);
      });
      stones = stones.filter(s => {
        const dx = (s.x - pond.x) / pond.rx, dy = (s.y - pond.y) / pond.ry;
        return Math.sqrt(dx * dx + dy * dy) > 1.1;
      });
      stones.forEach(s => {
        s.zone = s.r + spacing * 1.8;
        s.shape = blobPoints(s.r, s.seed, .22, s.squash, s.rot);
      });
      // Centro de la parte visible del estanque: hacia ahí vuelven los peces.
      let sx = 0, sy = 0, n = 0;
      for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) {
        const x = pond.x + (i / 10 - 1) * pond.rx, y = pond.y + (j / 10 - 1) * pond.ry;
        const dx = (x - pond.x) / pond.rx, dy = (y - pond.y) / pond.ry;
        if (dx * dx + dy * dy < .55 && x > 30 && y > 30 && x < W - 30 && y < H - 30) { sx += x; sy += y; n++; }
      }
      pond.view = n ? { x: sx / n, y: sy / n } : { x: pond.x, y: pond.y };
      const obstacles = rocks.map(r => ({ x: r.x, y: r.y, r: r.moss }))
        .concat(stones.map(s => ({ x: s.x, y: s.y, r: s.r })));
      return { rocks, pond, stones, obstacles, spacing, m };
    }

    function pondE(x, y) {
      const p = layout.pond;
      const dx = (x - p.x) / p.rx, dy = (y - p.y) / p.ry;
      return Math.sqrt(dx * dx + dy * dy);
    }

    function onObstacle(x, y, pad) {
      return layout.obstacles.some(o => Math.hypot(x - o.x, y - o.y) < o.r * (pad || 1.05));
    }

    // ---------- colores ----------

    function deriveColors(p) {
      const light = isLight(p.bg);
      const sand = light
        ? mix(mix(p.bg, p.yellow, .22), '#ffffff', .08)
        : mix(mix(p.bg, p.fg, .13), p.yellow, .05);
      const rock = light ? mix(p.muted, p.fg, .35) : mix(p.muted, p.bg, .45);
      const stone = light ? mix(p.muted, '#ffffff', .3) : mix(p.muted, p.fg, .1);
      const moss = light ? mix(p.green, sand, .3) : mix(p.green, p.bg, .25);
      return {
        light, sand,
        sandDark: mix(sand, '#000000', light ? .22 : .45),
        sandLight: mix(sand, '#ffffff', light ? .55 : .4),
        rock,
        rockHi: mix(rock, '#ffffff', light ? .35 : .28),
        rockLo: mix(rock, '#000000', .5),
        stone,
        stoneHi: mix(stone, '#ffffff', light ? .4 : .22),
        stoneLo: mix(stone, '#000000', .35),
        moss,
        mossHi: mix(moss, p.yellow, .3),
        mossLo: mix(moss, '#000000', .45),
        waterDeep: mix(p.blue, p.bg, light ? .35 : .6),
        waterEdge: mix(p.cyan, p.bg, light ? .15 : .45),
        pad: mix(p.green, '#000000', light ? .1 : .25),
        lotus: p.magenta,
        lotusCore: p.yellow,
        petal: p.magenta,
        leaf: p.red,
        koiRed: mix('#dc4a2c', p.red, .25),
        koiGold: mix('#e8b54a', p.yellow, .3),
        koiWhite: '#f4f0e8',
        koiBlack: '#1e1c1b'
      };
    }

    // ---------- capa base ----------

    function renderBase() {
      if (!W || !H || !pal) return;
      const c = colors, L = layout;
      const pw = baseCanvas.width, ph = baseCanvas.height;
      const img = bctx.createImageData(pw, ph);
      const d = img.data;
      const [sr, sg, sb] = hexToRgb(c.sand);
      const lx = -.55, ly = -.83; // luz desde arriba a la izquierda
      const sp = L.spacing, k = TAU / sp;
      const pond = L.pond;
      // zonas con anillos: islas de musgo (anillos desde el borde del musgo) y piedras del camino
      const zones = L.rocks.map(r => ({ x: r.x, y: r.y, edge: r.moss * .98, zone: r.zone }))
        .concat(L.stones.map(s => ({ x: s.x, y: s.y, edge: s.r * 1.02, zone: s.zone })));
      zones.forEach(z => { z.zone2 = z.zone * z.zone; });
      const pondZone = 1 + (sp * 6) / Math.min(pond.rx, pond.ry);
      const grain = rng(7);
      const waveK = TAU / (W * .9), waveA = sp * 1.6;

      for (let py = 0; py < ph; py++) {
        const y = py / scale;
        for (let px = 0; px < pw; px++) {
          const x = px / scale;
          let f = y + Math.sin(x * waveK) * waveA;
          let gx = Math.cos(x * waveK) * waveA * waveK, gy = 1, best = 1, ao = 0;
          for (let i = 0; i < zones.length; i++) {
            const z = zones[i];
            const dx = x - z.x, dy = y - z.y, d2 = dx * dx + dy * dy;
            if (d2 >= z.zone2) continue;
            const dist = Math.sqrt(d2), t = dist / z.zone;
            if (t < best) { best = t; f = dist - z.edge; gx = dx / (dist || 1); gy = dy / (dist || 1); }
            const edge = dist - z.edge;
            if (edge < sp * 2 && edge > -sp) ao = Math.max(ao, 1 - edge / (sp * 2));
          }
          const pdx = (x - pond.x) / pond.rx, pdy = (y - pond.y) / pond.ry;
          const e = Math.sqrt(pdx * pdx + pdy * pdy);
          if (e < pondZone && e / pondZone < best) {
            const avg = (pond.rx + pond.ry) / 2;
            f = (e - 1) * avg; gx = pdx / pond.rx; gy = pdy / pond.ry;
          }
          const gl = Math.sqrt(gx * gx + gy * gy) || 1;
          gx /= gl; gy /= gl;
          const s = f * k;
          const b = 1 + .13 * Math.sin(s) * (gx * lx + gy * ly) + .045 * Math.cos(s)
            + .03 * Math.sin(x * .011 + y * .004) * Math.sin(y * .013 - x * .002)
            + (grain() - .5) * .07
            - ao * .12;
          const o = (py * pw + px) * 4;
          d[o] = sr * b; d[o + 1] = sg * b; d[o + 2] = sb * b; d[o + 3] = 255;
        }
      }
      bctx.setTransform(1, 0, 0, 1, 0, 0);
      bctx.putImageData(img, 0, 0);
      bctx.setTransform(scale, 0, 0, scale, 0, 0);

      drawPondBase();
      L.rocks.forEach(drawMossIsland);
      L.rocks.forEach(drawRock);
      L.stones.forEach(drawStone);
      drawVignette();
      drawPadsLayer();
    }

    function drawMossIsland(r) {
      const c = colors, ctx = bctx, rand = rng(r.seed * 13), mr = r.moss;
      const path = smoothPath(r.x, r.y, r.mossShape);
      ctx.save();
      ctx.shadowColor = c.light ? 'rgba(50,60,20,.3)' : 'rgba(0,0,0,.45)';
      ctx.shadowBlur = mr * .2;
      ctx.shadowOffsetY = mr * .06;
      ctx.fillStyle = c.mossLo;
      ctx.fill(path);
      ctx.restore();
      const g = bctx.createRadialGradient(r.x - mr * .3, r.y - mr * .35, mr * .1, r.x, r.y, mr * 1.1);
      g.addColorStop(0, c.mossHi);
      g.addColorStop(.6, c.moss);
      g.addColorStop(1, c.mossLo);
      ctx.fillStyle = g;
      ctx.fill(path);
      // textura afelpada
      ctx.save();
      ctx.clip(path);
      const n = Math.round(mr * mr * .09);
      for (let i = 0; i < n; i++) {
        const a = rand() * TAU, rr = Math.sqrt(rand()) * mr;
        const tone = rand();
        ctx.fillStyle = tone < .5 ? rgba(c.mossLo, .35) : rgba(c.mossHi, .3);
        ctx.beginPath();
        ctx.arc(r.x + Math.cos(a) * rr, r.y + Math.sin(a) * rr * .85, .7 + rand() * 1.8, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      // borde irregular
      for (let i = 0; i < mr * 1.4; i++) {
        const a = rand() * TAU;
        const rr = mr * (.86 + rand() * .16);
        ctx.fillStyle = rand() < .5 ? c.moss : c.mossHi;
        ctx.globalAlpha = .6 + rand() * .4;
        ctx.beginPath();
        ctx.arc(r.x + Math.cos(a) * rr, r.y + Math.sin(a) * rr * .82, 1 + rand() * 2, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function drawRock(r) {
      const c = colors, ctx = bctx, rand = rng(r.seed * 7);
      const path = smoothPath(r.x, r.y, r.shape);
      ctx.save();
      ctx.shadowColor = c.light ? 'rgba(40,40,20,.4)' : 'rgba(0,0,0,.6)';
      ctx.shadowBlur = r.r * .45;
      ctx.shadowOffsetX = r.r * .18;
      ctx.shadowOffsetY = r.r * .26;
      ctx.fillStyle = c.rock;
      ctx.fill(path);
      ctx.restore();
      const g = ctx.createRadialGradient(r.x - r.r * .35, r.y - r.r * .45, r.r * .1, r.x, r.y, r.r * 1.15);
      g.addColorStop(0, c.rockHi);
      g.addColorStop(.55, c.rock);
      g.addColorStop(1, c.rockLo);
      ctx.fillStyle = g;
      ctx.fill(path);
      ctx.save();
      ctx.clip(path);
      for (let i = 0; i < r.r * 1.6; i++) {
        const a = rand() * TAU, rr = Math.sqrt(rand()) * r.r;
        ctx.fillStyle = rand() < .5 ? rgba(c.rockLo, .18) : rgba(c.rockHi, .12);
        ctx.beginPath();
        ctx.arc(r.x + Math.cos(a) * rr, r.y + Math.sin(a) * rr * .86, .6 + rand() * 1.6, 0, TAU);
        ctx.fill();
      }
      // musgo sobre la piedra, del lado de arriba
      for (let i = 0; i < r.r * 1.3; i++) {
        const a = -Math.PI * (.15 + rand() * .7);
        const rr = r.r * (.35 + rand() * .55);
        ctx.fillStyle = rand() < .5 ? c.moss : c.mossHi;
        ctx.globalAlpha = .45 + rand() * .45;
        ctx.beginPath();
        ctx.arc(r.x + Math.cos(a) * rr - r.r * .1, r.y + Math.sin(a) * rr * .86, .8 + rand() * r.r * .05, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    function drawStone(s) {
      const c = colors, ctx = bctx, rand = rng(s.seed);
      const path = smoothPath(s.x, s.y, s.shape);
      ctx.save();
      ctx.shadowColor = c.light ? 'rgba(40,40,20,.35)' : 'rgba(0,0,0,.55)';
      ctx.shadowBlur = s.r * .3;
      ctx.shadowOffsetX = s.r * .08;
      ctx.shadowOffsetY = s.r * .14;
      ctx.fillStyle = c.stone;
      ctx.fill(path);
      ctx.restore();
      const g = ctx.createRadialGradient(s.x - s.r * .3, s.y - s.r * .35, s.r * .1, s.x, s.y, s.r * 1.2);
      g.addColorStop(0, c.stoneHi);
      g.addColorStop(.7, c.stone);
      g.addColorStop(1, c.stoneLo);
      ctx.fillStyle = g;
      ctx.fill(path);
      ctx.save();
      ctx.clip(path);
      for (let i = 0; i < s.r * 2; i++) {
        const a = rand() * TAU, rr = Math.sqrt(rand()) * s.r;
        ctx.fillStyle = rand() < .5 ? rgba(c.stoneLo, .16) : rgba(c.stoneHi, .14);
        ctx.beginPath();
        ctx.arc(s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr, .5 + rand() * 1.3, 0, TAU);
        ctx.fill();
      }
      // bisel: borde de arriba iluminado
      ctx.translate(-1, -1);
      ctx.strokeStyle = rgba(c.stoneHi, .5);
      ctx.lineWidth = 1.5;
      ctx.stroke(path);
      ctx.restore();
    }

    function drawPondBase() {
      const c = colors, ctx = bctx, p = layout.pond, rand = rng(99);
      const avg = (p.rx + p.ry) / 2;
      // piedritas del borde
      for (let a = 0; a < TAU; a += .04 + rand() * .025) {
        const e = 1.02 + rand() * .05;
        const x = p.x + Math.cos(a) * p.rx * e, y = p.y + Math.sin(a) * p.ry * e;
        if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
        const s = avg * (.016 + rand() * .02);
        ctx.fillStyle = mix(c.stone, rand() < .5 ? '#000000' : '#ffffff', rand() * .25);
        ctx.beginPath();
        ctx.ellipse(x, y, s, s * (.6 + rand() * .3), rand() * TAU, 0, TAU);
        ctx.fill();
      }
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(p.rx, p.ry));
      g.addColorStop(0, c.waterDeep);
      g.addColorStop(.75, mix(c.waterDeep, c.waterEdge, .5));
      g.addColorStop(1, c.waterEdge);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.clip();
      ctx.lineWidth = avg * .08;
      ctx.strokeStyle = 'rgba(0,0,0,.25)';
      ctx.filter = 'blur(6px)';
      ctx.stroke();
      ctx.filter = 'none';
      // piedras del fondo, apenas visibles
      for (let i = 0; i < 40; i++) {
        const a = rand() * TAU, e = Math.sqrt(rand()) * .95;
        ctx.fillStyle = rgba(rand() < .5 ? c.waterEdge : '#000000', .08 + rand() * .08);
        ctx.beginPath();
        ctx.ellipse(p.x + Math.cos(a) * p.rx * e, p.y + Math.sin(a) * p.ry * e, avg * (.02 + rand() * .04), avg * (.015 + rand() * .025), rand() * TAU, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,.07)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 26; i++) {
        const x = p.x + (rand() - .5) * p.rx * 1.8, y = p.y + (rand() - .5) * p.ry * 1.8;
        const len = avg * (.06 + rand() * .1);
        ctx.beginPath();
        ctx.moveTo(x - len, y);
        ctx.quadraticCurveTo(x, y - len * .35, x + len, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Nenúfares y lotos en su propia capa, para que los peces pasen por debajo.
    function drawPadsLayer() {
      const p = layout.pond, rand = rng(99 * 3), ctx = pctx;
      const avg = (p.rx + p.ry) / 2;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, padsCanvas.width, padsCanvas.height);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU);
      ctx.clip();
      const pads = [];
      for (let i = 0; i < 14 && pads.length < 6; i++) {
        const a = rand() * TAU, e = .3 + rand() * .6;
        const x = p.x + Math.cos(a) * p.rx * e, y = p.y + Math.sin(a) * p.ry * e;
        if (x < 20 || y < 20 || x > W - 20 || y > H - 20) continue;
        const s = avg * (.06 + rand() * .045);
        if (pads.some(q => Math.hypot(q.x - x, q.y - y) < (q.s + s) * 1.1)) continue;
        pads.push({ x, y, s, rot: rand() * TAU, flower: rand() < .5 });
      }
      pads.forEach(q => drawPad(ctx, q));
      pads.filter(q => q.flower).forEach(q => drawLotus(ctx, q.x + q.s * .1, q.y - q.s * .1, q.s * .85, q.rot));
      ctx.restore();
    }

    function drawPad(ctx, q) {
      const c = colors;
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(q.rot);
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.beginPath();
      ctx.moveTo(q.s * .12, q.s * .16);
      ctx.arc(q.s * .12, q.s * .16, q.s, .28, TAU - .28);
      ctx.fill();
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, q.s);
      g.addColorStop(0, mix(c.pad, '#ffffff', .18));
      g.addColorStop(1, c.pad);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, q.s, .28, TAU - .28);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba(mix(c.pad, '#000000', .3), .5);
      ctx.lineWidth = .8;
      for (let i = 1; i < 7; i++) {
        const a = .28 + (i / 7) * (TAU - .56);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * q.s * .9, Math.sin(a) * q.s * .9);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawLotus(ctx, x, y, s, rot) {
      const c = colors;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      const layer = (n, len, wid, col, off) => {
        for (let i = 0; i < n; i++) {
          ctx.save();
          ctx.rotate(off + (i / n) * TAU);
          const g = ctx.createLinearGradient(0, 0, 0, -len);
          g.addColorStop(0, mix(col, '#ffffff', .55));
          g.addColorStop(1, col);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(wid, -len * .55, 0, -len);
          ctx.quadraticCurveTo(-wid, -len * .55, 0, 0);
          ctx.fill();
          ctx.restore();
        }
      };
      ctx.shadowColor = 'rgba(0,0,0,.3)';
      ctx.shadowBlur = s * .3;
      ctx.shadowOffsetY = s * .12;
      layer(8, s, s * .42, c.lotus, 0);
      ctx.shadowColor = 'transparent';
      layer(7, s * .68, s * .3, mix(c.lotus, '#ffffff', .25), .4);
      ctx.fillStyle = c.lotusCore;
      ctx.beginPath();
      ctx.arc(0, 0, s * .16, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    function drawVignette() {
      const ctx = bctx;
      const g = ctx.createRadialGradient(W / 2, H * .55, Math.min(W, H) * .25, W / 2, H / 2, Math.max(W, H) * .75);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, colors.light ? 'rgba(40,30,10,.18)' : 'rgba(0,0,0,.5)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    // ---------- peces koi ----------

    const KOI_KINDS = ['kohaku', 'showa', 'ogon', 'tancho', 'kohaku', 'showa'];

    function randomPondPoint(margin) {
      const p = layout.pond;
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * TAU, e = Math.sqrt(Math.random()) * .7;
        const x = p.x + Math.cos(a) * p.rx * e, y = p.y + Math.sin(a) * p.ry * e;
        if (x > margin && y > margin && x < W - margin && y < H - margin) return { x, y };
      }
      return { ...p.view };
    }

    function makeKois() {
      const p = layout.pond, avg = (p.rx + p.ry) / 2;
      const count = W < 720 ? 3 : 5;
      kois = [];
      for (let i = 0; i < count; i++) {
        const len = clamp(avg * .3, 36, 92) * (.8 + Math.random() * .4);
        const head = randomPondPoint(len);
        const angle = Math.random() * TAU;
        const seg = len / (KOI_PROFILE.length - 1);
        const spine = KOI_PROFILE.map((_, j) => ({
          x: head.x - Math.cos(angle) * seg * j,
          y: head.y - Math.sin(angle) * seg * j
        }));
        kois.push({
          spine, angle, len, kind: KOI_KINDS[i % KOI_KINDS.length],
          base: 16 + Math.random() * 12, speed: 20, wander: 0, phase: Math.random() * TAU,
          target: null, targetUntil: 0
        });
      }
    }

    function updateKoi(k, dt, now) {
      const head = k.spine[0], p = layout.pond;
      k.wander = clamp(k.wander + (Math.random() - .5) * 2.4 * dt, -1, 1);
      let desired = k.angle + k.wander * 1.1;
      let speed = k.base, turn = 1.6;
      if (k.target && now < k.targetUntil) {
        desired = Math.atan2(k.target.y - head.y, k.target.x - head.x);
        speed = k.base * 2; turn = 2.6;
        if (Math.hypot(k.target.x - head.x, k.target.y - head.y) < k.len * .25) k.target = null;
      }
      if (pointer) {
        const dx = head.x - pointer.x, dy = head.y - pointer.y, d = Math.hypot(dx, dy);
        if (d < 130) { desired = Math.atan2(dy, dx); speed = k.base * 3.4; turn = 5; }
      }
      // no salir del agua ni de la pantalla: mirar hacia adelante y volver al centro visible
      const la = k.len * 1.1;
      const ax = head.x + Math.cos(k.angle) * la, ay = head.y + Math.sin(k.angle) * la;
      const out = pondE(ax, ay) > .82 || ax < 10 || ay < 10 || ax > W - 10 || ay > H - 10;
      if (out) {
        desired = Math.atan2(p.view.y - head.y, p.view.x - head.x);
        turn = Math.max(turn, 2.8);
      }
      k.speed += (speed - k.speed) * Math.min(1, dt * 3);
      k.angle += clamp(angleDiff(desired, k.angle), -turn * dt, turn * dt);
      head.x += Math.cos(k.angle) * k.speed * dt;
      head.y += Math.sin(k.angle) * k.speed * dt;
      const seg = k.len / (k.spine.length - 1);
      for (let i = 1; i < k.spine.length; i++) {
        const a = k.spine[i - 1], b = k.spine[i];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        b.x = a.x + (dx / d) * seg;
        b.y = a.y + (dy / d) * seg;
      }
      k.phase += dt * (4 + k.speed * .12);
    }

    function koiGeometry(k) {
      const n = k.spine.length, maxW = k.len * .135, pts = [];
      for (let i = 0; i < n; i++) {
        const from = k.spine[i === 0 ? 1 : i], to = k.spine[i === 0 ? 0 : i - 1];
        let dx = to.x - from.x, dy = to.y - from.y; // dirección hacia la cabeza
        const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
        const wave = Math.sin(k.phase - i * .55) * k.len * .035 * (i / (n - 1));
        pts.push({ x: k.spine[i].x - dy * wave, y: k.spine[i].y + dx * wave, dx, dy, w: maxW * KOI_PROFILE[i] });
      }
      const body = new Path2D();
      const h = pts[0];
      body.moveTo(h.x + h.dx * maxW * .7, h.y + h.dy * maxW * .7);
      const side = s => pts.map(p => [p.x - p.dy * p.w * s, p.y + p.dx * p.w * s]);
      const outline = side(1).concat(side(-1).reverse());
      outline.forEach((q, i) => {
        const nx = outline[i + 1] || [h.x + h.dx * maxW * .7, h.y + h.dy * maxW * .7];
        body.quadraticCurveTo(q[0], q[1], (q[0] + nx[0]) / 2, (q[1] + nx[1]) / 2);
      });
      body.closePath();
      return { pts, body, maxW };
    }

    function drawKoi(k) {
      const ctx = fctx, c = colors;
      const { pts, body, maxW } = koiGeometry(k);
      const n = pts.length, tail = pts[n - 1];
      // sombra en el fondo del estanque
      ctx.save();
      ctx.translate(maxW * 1.4, maxW * 1.8);
      ctx.fillStyle = 'rgba(0,0,0,.2)';
      ctx.fill(body);
      ctx.restore();

      // aletas pectorales y cola (translúcidas)
      ctx.fillStyle = 'rgba(255,255,255,.32)';
      const pf = pts[2], flap = Math.sin(k.phase * .8) * .25;
      [1, -1].forEach(s => {
        ctx.beginPath();
        ctx.ellipse(pf.x - pf.dy * pf.w * s * 1.05 - pf.dx * maxW * .35, pf.y + pf.dx * pf.w * s * 1.05 - pf.dy * maxW * .35,
          maxW * .95, maxW * .38, Math.atan2(pf.dy, pf.dx) + s * (2.3 + flap), 0, TAU);
        ctx.fill();
      });
      const ta = Math.atan2(-tail.dy, -tail.dx) + Math.sin(k.phase - n * .55) * .5;
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      [-.55, .55].forEach(s => {
        const a = ta + s;
        ctx.quadraticCurveTo(tail.x + Math.cos(ta) * maxW * 1.4, tail.y + Math.sin(ta) * maxW * 1.4,
          tail.x + Math.cos(a) * maxW * 2.4, tail.y + Math.sin(a) * maxW * 2.4);
        ctx.lineTo(tail.x, tail.y);
      });
      ctx.fill();

      // cuerpo con su patrón
      ctx.fillStyle = k.kind === 'ogon' ? c.koiGold : c.koiWhite;
      ctx.fill(body);
      ctx.save();
      ctx.clip(body);
      const patch = (i, off, r, col) => {
        const p = pts[i];
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(p.x - p.dy * off * maxW, p.y + p.dx * off * maxW, r * maxW, 0, TAU);
        ctx.fill();
      };
      if (k.kind === 'kohaku') { patch(0, .1, .9, c.koiRed); patch(2, .4, 1.1, c.koiRed); patch(4, -.3, 1, c.koiRed); patch(6, .2, .8, c.koiRed); }
      if (k.kind === 'showa') { patch(1, -.2, .9, c.koiBlack); patch(2, .5, .9, c.koiRed); patch(4, -.5, .8, c.koiBlack); patch(5, .3, .9, c.koiRed); patch(7, 0, .6, c.koiBlack); }
      if (k.kind === 'tancho') patch(0, 0, .55, c.koiRed);
      // brillo del lomo
      ctx.strokeStyle = 'rgba(255,255,255,.28)';
      ctx.lineWidth = maxW * .35;
      ctx.lineCap = 'round';
      ctx.beginPath();
      pts.slice(0, 7).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
      ctx.restore();
      // ojos
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      [1, -1].forEach(s => {
        const h = pts[0];
        ctx.beginPath();
        ctx.arc(h.x - h.dy * h.w * .7 * s + h.dx * maxW * .15, h.y + h.dx * h.w * .7 * s + h.dy * maxW * .15,
          Math.max(.8, maxW * .1), 0, TAU);
        ctx.fill();
      });
    }

    function drawPondFx(now) { // capa animada del estanque: peces, nenúfares encima, ondas
      const ctx = fctx, p = layout.pond;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU);
      ctx.clip();
      kois.forEach(drawKoi);
      ctx.restore();
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(padsCanvas, 0, 0);
      ctx.restore();
      drawRipples(now);
    }

    // ---------- marcas del rastrillo, ondas y pétalos ----------

    function strokeGroove(ctx, build, alpha) {
      const c = colors;
      ctx.save();
      ctx.translate(.8, .8);
      ctx.strokeStyle = rgba(c.sandDark, alpha * .8);
      ctx.lineWidth = 2;
      ctx.beginPath(); build(); ctx.stroke();
      ctx.translate(-1.6, -1.6);
      ctx.strokeStyle = rgba(c.sandLight, alpha * (c.light ? .55 : .7));
      ctx.lineWidth = 1.2;
      ctx.beginPath(); build(); ctx.stroke();
      ctx.restore();
    }

    function drawTrail(now) {
      const ctx = fctx, BUCKETS = 10;
      const tine = layout.spacing * .7;
      segments = segments.filter(s => now - s.t < TRAIL_LIFE);
      rings = rings.filter(r => now - r.t < TRAIL_LIFE);
      ctx.lineCap = 'round';
      for (let b = 0; b < BUCKETS; b++) {
        const lo = (b / BUCKETS) * TRAIL_LIFE, hi = ((b + 1) / BUCKETS) * TRAIL_LIFE;
        const segs = segments.filter(s => { const a = now - s.t; return a >= lo && a < hi; });
        const rs = rings.filter(r => { const a = now - r.t; return a >= lo && a < hi; });
        if (!segs.length && !rs.length) continue;
        const alpha = Math.pow(1 - (lo + hi) / 2 / TRAIL_LIFE, 1.4);
        strokeGroove(ctx, () => {
          segs.forEach(s => {
            for (let i = -1.5; i <= 1.5; i++) {
              ctx.moveTo(s.x1 + s.nx * i * tine, s.y1 + s.ny * i * tine);
              ctx.lineTo(s.x2 + s.nx * i * tine, s.y2 + s.ny * i * tine);
            }
          });
          rs.forEach(r => {
            for (let i = 1; i <= 4; i++) {
              const rad = i * layout.spacing * 1.1;
              ctx.moveTo(r.x + rad, r.y);
              ctx.arc(r.x, r.y, rad, 0, TAU);
            }
          });
        }, alpha);
      }
    }

    function drawRipples(now) {
      const ctx = fctx, p = layout.pond;
      ripples = ripples.filter(r => now - r.t < 2.6);
      if (!ripples.length) return;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU);
      ctx.clip();
      ripples.forEach(r => {
        for (let k = 0; k < 3; k++) {
          const age = now - r.t - k * .28;
          if (age < 0) continue;
          const a = (1 - age / 2.3) * .45 * r.strength;
          if (a <= 0) continue;
          ctx.strokeStyle = `rgba(255,255,255,${a})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(r.x, r.y, 3 + age * 34 * r.strength, 0, TAU);
          ctx.stroke();
        }
      });
      ctx.restore();
    }

    function feed(x, y, now) {
      kois.forEach(k => {
        if (Math.hypot(k.spine[0].x - x, k.spine[0].y - y) < Math.max(W, H) * .35) {
          k.target = { x: x + (Math.random() - .5) * 20, y: y + (Math.random() - .5) * 20 };
          k.targetUntil = now + 4 + Math.random() * 2;
        }
      });
    }

    function spawnPetal(p, initial) {
      const rand = Math.random;
      p.x = initial ? rand() * W : -20 - rand() * W * .3;
      p.y = initial ? rand() * H : rand() * H * .7 - 40;
      if (!initial && rand() < .5) { p.x = rand() * W; p.y = -20; }
      p.vx = 0; p.vy = 0;
      p.z = .6 + rand() * .7;
      p.rot = rand() * TAU; p.spin = (rand() - .5) * 2;
      p.phase = rand() * TAU;
      p.tone = rand() * .4;
      p.leaf = rand() < .3; // hojas de arce mezcladas con los pétalos
      p.floating = 0; p.landed = false;
      return p;
    }

    function updatePetals(dt, now) {
      petals.forEach(pt => {
        if (pt.floating > 0) {
          pt.floating -= dt;
          pt.x += Math.sin(now * .4 + pt.phase) * 3 * dt;
          pt.y += Math.cos(now * .3 + pt.phase) * 2 * dt;
          pt.rot += pt.spin * .05 * dt;
          if (pt.floating <= 0) spawnPetal(pt, false);
          return;
        }
        const wind = 14 * pt.z;
        let ax = (wind + Math.sin(now * .7 + pt.phase) * 10 - pt.vx) * 1.2;
        let ay = (16 * pt.z - pt.vy) * 1.2;
        if (pointer) {
          const dx = pt.x - pointer.x, dy = pt.y - pointer.y, d = Math.hypot(dx, dy);
          if (d < 110 && d > .1) {
            const f = (1 - d / 110) * 900;
            ax += (dx / d) * f; ay += (dy / d) * f;
            pt.spin += (Math.random() - .5) * 6 * dt;
          }
        }
        pt.vx += ax * dt; pt.vy += ay * dt;
        pt.x += pt.vx * dt; pt.y += pt.vy * dt;
        pt.rot += pt.spin * dt;
        pt.spin *= Math.pow(.6, dt);
        if (Math.abs(pt.spin) < .4) pt.spin = Math.sign(pt.spin || 1) * .4;
        if (!pt.landed && pondE(pt.x, pt.y) < .85) {
          pt.landed = true;
          if (Math.random() < .4) {
            pt.floating = 8 + Math.random() * 8;
            ripples.push({ x: pt.x, y: pt.y, t: now, strength: .5 });
          }
        }
        if (pt.x > W + 30 || pt.y > H + 30 || pt.x < -W * .5) spawnPetal(pt, false);
      });
    }

    function petalShape(ctx, w, h) {
      ctx.beginPath();
      ctx.moveTo(0, -w);
      ctx.bezierCurveTo(h * 1.3, -w * .5, h * .9, w * .8, 0, w);
      ctx.bezierCurveTo(-h * .9, w * .8, -h * 1.3, -w * .5, 0, -w);
    }

    function leafShape(ctx, s) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU - Math.PI / 2;
        const r = i % 2 ? s * .42 : s * (i === 0 ? 1 : .9);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
    }

    function drawPetals() {
      const ctx = fctx, c = colors;
      petals.forEach(pt => {
        const fade = pt.floating > 0 && pt.floating < 1.5 ? pt.floating / 1.5 : 1;
        const lift = pt.floating > 0 ? 1.5 : 7 * pt.z;
        const shape = () => (pt.leaf ? leafShape(ctx, 9 * pt.z) : petalShape(ctx, 6.5 * pt.z, 4.2 * pt.z));
        ctx.save();
        ctx.translate(pt.x + lift, pt.y + lift * 1.2);
        ctx.rotate(pt.rot);
        ctx.fillStyle = `rgba(0,0,0,${.16 * fade})`;
        shape(); ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.globalAlpha = .92 * fade;
        ctx.fillStyle = pt.leaf ? mix(c.leaf, '#000000', pt.tone * .5) : mix(c.petal, '#ffffff', pt.tone);
        shape(); ctx.fill();
        ctx.restore();
      });
    }

    // ---------- bucle ----------

    function frame() {
      raf = 0;
      if (!running) return;
      const now = clock(); // mismo reloj que los clics
      const dt = Math.min(.05, now - (lastT || now));
      lastT = now;

      if (pointer) {
        rake = rake ? { x: rake.x + (pointer.x - rake.x) * .35, y: rake.y + (pointer.y - rake.y) * .35 } : { ...pointer };
        if (lastRake) {
          const dx = rake.x - lastRake.x, dy = rake.y - lastRake.y, d = Math.hypot(dx, dy);
          if (d > 4) {
            const blocked = onObstacle(rake.x, rake.y, 1.12) || pondE(rake.x, rake.y) < 1.06;
            if (!blocked) {
              segments.push({ x1: lastRake.x, y1: lastRake.y, x2: rake.x, y2: rake.y, nx: -dy / d, ny: dx / d, t: now });
              if (segments.length > MAX_SEGMENTS) segments.shift();
            }
            lastRake = { ...rake };
          }
        } else lastRake = { ...rake };
      }

      if (!reduced) {
        nextDrop -= dt;
        if (nextDrop <= 0) {
          nextDrop = 3 + Math.random() * 4;
          const q = randomPondPoint(10);
          ripples.push({ x: q.x, y: q.y, t: now, strength: .7 });
        }
        updatePetals(dt, now);
      }
      kois.forEach(k => updateKoi(k, reduced ? dt * .5 : dt, now));

      fctx.setTransform(scale, 0, 0, scale, 0, 0);
      fctx.clearRect(0, 0, W, H);
      drawPondFx(now);
      drawTrail(now);
      if (!reduced) drawPetals();
      raf = requestAnimationFrame(frame);
    }

    function start() {
      if (running || !visible || document.hidden || !colors) return;
      running = true;
      lastT = 0;
      raf = requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }

    // ---------- tamaño y eventos ----------

    function resize() {
      const rect = host.getBoundingClientRect();
      W = Math.max(1, Math.round(rect.width));
      H = Math.max(1, Math.round(rect.height));
      const dpr = window.devicePixelRatio || 1;
      scale = Math.min(dpr, 1.25, Math.sqrt(1.8e6 / (W * H)));
      [baseCanvas, fxCanvas, padsCanvas].forEach(cv => {
        cv.width = Math.round(W * scale);
        cv.height = Math.round(H * scale);
      });
      layout = computeLayout();
      segments = []; rings = []; ripples = [];
      makeKois();
      if (!petals.length && !reduced) {
        const n = Math.round(Math.min(26, Math.max(10, W * H / 60000)));
        for (let i = 0; i < n; i++) petals.push(spawnPetal({}, true));
      } else petals.forEach(p => spawnPetal(p, true));
      if (pal) renderBase();
    }

    // Coordenadas del puntero en el sistema del dibujo, aunque el host haya cambiado de
    // tamaño y el redibujo todavía no haya corrido (el canvas se estira con el CSS).
    function local(e) {
      const rect = baseCanvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (W / (rect.width || W)),
        y: (e.clientY - rect.top) * (H / (rect.height || H))
      };
    }

    function interact() {
      if (interacted) return;
      interacted = true;
      if (onFirstInteract) onFirstInteract();
    }

    host.addEventListener('pointermove', e => {
      pointer = local(e);
      if (e.pointerType === 'mouse' || e.pressure > 0) interact();
    }, { passive: true });
    host.addEventListener('pointerleave', () => { pointer = null; rake = null; lastRake = null; });
    host.addEventListener('pointerdown', e => {
      if (e.target.closest('a, button, input, textarea, select')) return;
      const p = local(e), now = clock();
      interact();
      if (pondE(p.x, p.y) < 1) {
        ripples.push({ x: p.x, y: p.y, t: now, strength: 1 });
        feed(p.x, p.y, now); // los koi se acercan como si les dieras de comer
      } else if (!onObstacle(p.x, p.y, 1.1)) rings.push({ x: p.x, y: p.y, t: now });
    });

    let resizeTimer = 0;
    new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 120);
    }).observe(host);

    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      visible ? start() : stop();
    }).observe(host);

    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

    resize();

    return {
      setPalette(p) {
        const first = !pal;
        pal = { ...p };
        colors = deriveColors(pal);
        clearTimeout(baseTimer);
        // La arena es lo caro: la primera vez, después de que el texto ya se pintó;
        // después, cuando la paleta deja de cambiar.
        baseTimer = setTimeout(() => {
          renderBase();
          host.classList.add('garden-ready');
        }, first ? 60 : 140);
        start();
      }
    };
  }

  N.garden = { create };
})(window.Nymphaea = window.Nymphaea || {});
