/* ===================================================================
   art.js – zeichnet die Gericht-Bilder als handgemachte Aquarell-Skizzen.
   Jedes Rezept beschreibt sein Bild mit ein paar Angaben (Form, Farben,
   Toppings). Hier wird daraus ein SVG-Bild (= Vektorgrafik) gebaut.
   Filter "wc"  = Aquarell-Farbe (franst leicht aus)
   Filter "wob" = wackelige Tuschelinie
   =================================================================== */

const MisoArt = (() => {
  const INK = "#2a2420";

  // --- kleine Helfer ---------------------------------------------------
  const ell = (cx, cy, rx, ry) =>
    `M${cx - rx},${cy} a${rx},${ry} 0 1,0 ${2 * rx},0 a${rx},${ry} 0 1,0 ${-2 * rx},0`;

  // Farbe (Aquarell, etwas versetzt wie echt gemalt)
  const fill = (d, c, o = 0.9) =>
    `<path d="${d}" fill="${c}" opacity="${o}" filter="url(#wc)" transform="translate(1.5,1)"/>`;
  // Tuschelinie
  const line = (d, w = 1.6) =>
    `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const both = (d, c, w = 1.6, o = 0.9) => fill(d, c, o) + line(d, w);

  // immer gleiche "Zufalls"-Zahlen pro Rezept, damit Bilder stabil bleiben
  function rng(seedStr) {
    let h = 1779033703 ^ seedStr.length;
    for (let i = 0; i < seedStr.length; i++) {
      h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return () => {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return ((h ^= h >>> 16) >>> 0) / 4294967296;
    };
  }
  const pt = (r, a) => {
    const ang = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.92;
    return [a.cx + Math.cos(ang) * a.rx * d, a.cy + Math.sin(ang) * a.ry * d];
  };
  const shadow = (cx, cy, rx, ry) => fill(ell(cx, cy, rx, ry), "#cbbfa8", 0.35);

  function plate(cx = 100, cy = 100, rx = 82, ry = 26) {
    return shadow(cx + 4, cy + 6, rx, ry * 0.9) +
      both(ell(cx, cy, rx, ry), "#e4ebee", 1.6, 0.8) +
      line(ell(cx, cy - 2, rx * 0.72, ry * 0.68), 1);
  }

  // --- Grundformen (geben {svg, area} zurück; area = Fläche für Toppings) ---
  const bases = {
    plate(o) {
      const m = "M44,96 Q52,60 100,57 Q148,60 156,96 Q100,110 44,96Z";
      return {
        svg: plate() + (o.food ? fill(m, o.food) + line("M48,92 Q56,62 100,59 Q144,62 152,92", 1.3) : ""),
        area: { cx: 100, cy: 82, rx: 42, ry: 13 },
      };
    },

    bowl(o) {
      const body = "M26,64 Q28,124 100,124 Q172,124 174,64Z";
      const food = "M30,64 Q46,34 100,33 Q154,34 170,64 Q100,78 30,64Z";
      return {
        svg: shadow(104, 126, 70, 9) +
          fill(body, o.bowl || "#dfe7ea", 0.85) +
          line("M26,64 Q28,124 100,124 Q172,124 174,64") +
          line("M40,98 Q100,114 160,98", 1) +
          fill(food, o.food) +
          line(ell(100, 64, 74, 13)) +
          line("M38,60 Q52,38 100,36 Q148,38 162,60", 1.1),
        area: { cx: 100, cy: 52, rx: 50, ry: 11 },
      };
    },

    skillet(o) {
      return {
        svg: shadow(96, 112, 78, 14) +
          both("M158,78 L196,66 L198,74 L162,88Z", "#5b4a3e", 1.5) +
          both(ell(92, 86, 72, 30), "#4d4743", 1.6, 0.85) +
          fill(ell(92, 82, 62, 24), o.food) +
          line(ell(92, 82, 62, 24), 1.2),
        area: { cx: 92, cy: 81, rx: 50, ry: 17 },
      };
    },

    // Stück Kuchen / Sandwich-Hälfte (Schichten von unten nach oben)
    slice(o) {
      const L = o.layers, n = L.length, top = 64, bot = 112, h = (bot - top) / n;
      let s = plate(105, 112, 82, 20);
      for (let i = 0; i < n; i++) {
        const y1 = bot - i * h, y0 = y1 - h;
        s += fill(`M50,${y1} L140,${y1} L140,${y0} L50,${y0}Z`, L[i]);
        s += fill(`M140,${y1} L168,${y1 - 16} L168,${y0 - 16} L140,${y0}Z`, L[i], 0.7);
        if (i) s += line(`M50,${y1} Q95,${y1 + 2} 140,${y1} L168,${y1 - 16}`, 0.9);
      }
      s += fill(`M140,${bot} L168,${bot - 16} L168,${top - 16} L140,${top}Z`, "#3b2a1a", 0.12);
      const topFace = `M50,${top} L84,${top - 18} L168,${top - 16} L140,${top}Z`;
      s += fill(topFace, typeof o.top === "string" ? o.top : L[n - 1]);
      s += line(`M50,${bot} L140,${bot} L168,${bot - 16} L168,${top - 16} L84,${top - 18} L50,${top}Z`);
      s += line(`M50,${top} L140,${top} L140,${bot} M140,${top} L168,${top - 16}`, 1.2);
      if (o.crust) s += `<path d="M50,${bot} L50,${top} L84,${top - 18}" fill="none" stroke="${o.crust}" stroke-width="5" opacity=".7" filter="url(#wc)"/>`;
      return { svg: s, area: { cx: 110, cy: top - 9, rx: 30, ry: 5 } };
    },

    // gestapelte Pfannkuchen (Dorayaki, Hotteok)
    stack(o) {
      let s = plate(100, 104);
      const n = o.n || 3;
      let yTop = 0;
      for (let i = 0; i < n; i++) {
        const y = 90 - i * 13;
        yTop = y;
        const side = `M46,${y} L46,${y + 8} Q100,${y + 26} 154,${y + 8} L154,${y}Z`;
        s += fill(side, o.side || "#a8682e");
        s += line(`M46,${y} L46,${y + 8} Q100,${y + 26} 154,${y + 8} L154,${y}`, 1.3);
        if (o.filling && i > 0) s += `<path d="M48,${y + 10} Q100,${y + 27} 152,${y + 10}" stroke="${o.filling}" stroke-width="5" fill="none" filter="url(#wc)"/>`;
        s += both(ell(100, y, 54, 15), o.food, 1.4);
      }
      return { svg: s, area: { cx: 100, cy: yTop, rx: 40, ry: 9 } };
    },

    croissant() {
      const b = "M30,88 Q46,48 100,44 Q154,48 170,88 Q160,98 146,86 Q128,62 100,62 Q72,62 54,86 Q40,98 30,88Z";
      let s = plate(100, 100) + fill(b, "#d99a48") + line(b);
      [[64, 54, 60, 82], [82, 47, 78, 68], [100, 44, 100, 62], [118, 47, 122, 68], [136, 54, 140, 82]]
        .forEach(([x1, y1, x2, y2]) => (s += line(`M${x1},${y1} Q${(x1 + x2) / 2 + 6},${(y1 + y2) / 2} ${x2},${y2}`, 1.1)));
      s += fill("M76,52 Q100,44 124,52 Q100,56 76,52Z", "#f4d89a", 0.6);
      return { svg: s, area: { cx: 100, cy: 54, rx: 40, ry: 6 } };
    },

    sandwich(o) { return bases.slice(o); },

    tacos(o) {
      let s = plate(100, 104);
      [32, 72, 112].forEach((x, i) => {
        const y = 82 + (i === 1 ? -4 : 0);
        s += fill(`M${x + 4},${y - 2} Q${x + 28},${y - 30} ${x + 52},${y - 2}Z`, o.food);
        s += both(`M${x},${y} A28,26 0 0 0 ${x + 56},${y} Q${x + 28},${y + 6} ${x},${y}Z`, "#e6c27a", 1.5);
      });
      return { svg: s, area: { cx: 100, cy: 66, rx: 62, ry: 8 } };
    },

    churros() {
      let s = plate(100, 102);
      [[30, 80, -12], [36, 92, -6], [44, 72, -18]].forEach(([x, y, rot]) => {
        s += `<g transform="rotate(${rot} ${x} ${y})">` +
          both(`M${x},${y} h96 a6,6 0 0 1 0,12 h-96 a6,6 0 0 1 0,-12Z`, "#c98a3f", 1.4) +
          line(`M${x + 4},${y + 4} h88 M${x + 4},${y + 8} h88`, 0.6) + `</g>`;
      });
      s += both("M140,66 L146,102 Q160,108 174,102 L180,66Z", "#eef0ee", 1.5, 0.8);
      s += both(ell(160, 66, 20, 6), "#5a3420", 1.3);
      return { svg: s, area: { cx: 80, cy: 82, rx: 40, ry: 10 } };
    },

    muffin() {
      let s = plate(100, 104);
      [[64, 84], [136, 84], [100, 94]].forEach(([x, y]) => {
        s += both(`M${x - 26},${y} Q${x - 26},${y + 18} ${x},${y + 18} Q${x + 26},${y + 18} ${x + 26},${y}`, "#c98d45", 1.4);
        s += both(ell(x, y, 26, 11), "#e0aa58", 1.4);
        s += fill(ell(x, y - 1, 16, 6), "#fbf6ea", 1) + both(ell(x + 1, y - 2, 6, 4), "#f2b632", 1.1, 1);
        s += `<circle cx="${x - 9}" cy="${y + 2}" r="1.3" fill="#5f8a3c"/><circle cx="${x + 10}" cy="${y - 3}" r="1.2" fill="#5f8a3c"/>`;
      });
      return { svg: s, area: { cx: 100, cy: 80, rx: 50, ry: 6 } };
    },

    crepe() {
      let s = plate(100, 100);
      ["M100,96 L44,88 Q48,60 84,54Z", "M100,96 L84,54 Q112,46 136,56Z", "M100,96 L136,56 Q158,68 156,90Z"]
        .forEach((d) => (s += both(d, "#e2ac5a", 1.4)));
      return { svg: s, area: { cx: 100, cy: 78, rx: 40, ry: 12 } };
    },
  };

  // --- Toppings ---------------------------------------------------------
  const tops = {
    dots(r, a, [c = "#2a2420", n = 14, size = 1.4]) {
      let s = "";
      for (let i = 0; i < n; i++) { const [x, y] = pt(r, a); s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${size}" fill="${c}"/>`; }
      return s;
    },
    herbs(r, a, [n = 6]) {
      let s = "";
      for (let i = 0; i < n; i++) {
        const [x, y] = pt(r, a), rot = Math.round(r() * 360);
        s += `<g transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})">` +
          both(`M${x.toFixed(1)},${y.toFixed(1)} q5,-6 11,0 q-6,6 -11,0Z`, "#6d9a46", 0.9) + `</g>`;
      }
      return s;
    },
    blobs(r, a, [c, n = 5, size = 7]) {
      let s = "";
      for (let i = 0; i < n; i++) {
        const [x, y] = pt(r, a), w = size * (0.7 + r() * 0.6), h = w * 0.65;
        const d = `M${x - w},${y} Q${x - w},${y - h} ${x},${y - h} Q${x + w},${y - h * 1.1} ${x + w},${y} Q${x + w * 0.8},${y + h} ${x},${y + h * 0.9} Q${x - w},${y + h} ${x - w},${y}Z`;
        s += fill(d, c, 0.95) + line(d, 0.9);
      }
      return s;
    },
    cubes(r, a, [c, n = 6, size = 6]) {
      let s = "";
      for (let i = 0; i < n; i++) {
        const [x, y] = pt(r, a), rot = Math.round(r() * 90);
        s += `<g transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})">` +
          both(`M${(x - size / 2).toFixed(1)},${(y - size / 2).toFixed(1)} h${size} v${size * 0.8} h${-size}Z`, c, 0.9) + `</g>`;
      }
      return s;
    },
    cyl(r, a, [c, n = 6, len = 18]) {
      let s = "";
      for (let i = 0; i < n; i++) {
        const [x, y] = pt(r, a), rot = Math.round(r() * 60 - 30);
        s += `<g transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})">` +
          both(`M${(x - len / 2).toFixed(1)},${(y - 3.5).toFixed(1)} h${len} a3.5,3.5 0 0 1 0,7 h${-len} a3.5,3.5 0 0 1 0,-7Z`, c, 1) + `</g>`;
      }
      return s;
    },
    strands(r, a, [c, n = 9, w = 4]) {
      let s = "";
      for (let i = 0; i < n; i++) {
        const [x, y] = pt(r, a), dx = 16 + r() * 24, dy = (r() - 0.5) * 10;
        const d = `M${(x - dx).toFixed(1)},${(y + dy).toFixed(1)} q${dx / 2},${-8 - r() * 8} ${dx},${-dy} t${dx},${dy}`;
        s += `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" filter="url(#wc)"/>` + line(d, 0.7);
      }
      return s;
    },
    egg(r, a) {
      const { cx, cy } = a, x = cx + 6, y = cy - 2;
      const w = `M${x - 22},${y} Q${x - 20},${y - 12} ${x - 4},${y - 11} Q${x + 14},${y - 14} ${x + 22},${y - 2} Q${x + 18},${y + 9} ${x},${y + 8} Q${x - 20},${y + 10} ${x - 22},${y}Z`;
      return both(w, "#fbf8f0", 1.2, 1) + both(ell(x, y - 2, 8, 5.5), "#f2b632", 1.1, 1);
    },
    slices(r, a, [c = "#f0a03a", n = 3]) {
      let s = "";
      for (let i = 0; i < n; i++) {
        const [x, y] = pt(r, a);
        s += both(`M${x - 9},${y} A9,7 0 0 1 ${x + 9},${y}Z`, c, 1.1) +
          line(`M${x},${y} L${x - 5},${y - 5} M${x},${y} L${x},${y - 7} M${x},${y} L${x + 5},${y - 5}`, 0.6);
      }
      return s;
    },
    drizzle(r, a, [c, w = 3]) {
      let d = `M${a.cx - a.rx},${a.cy}`;
      for (let i = 1; i <= 6; i++) {
        const x = a.cx - a.rx + (i * 2 * a.rx) / 6, y = a.cy + (i % 2 ? -a.ry : a.ry) * 0.7;
        d += ` Q${x - a.rx / 6},${a.cy + (r() - 0.5) * a.ry} ${x.toFixed(1)},${y.toFixed(1)}`;
      }
      return `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" opacity=".9" filter="url(#wc)"/>`;
    },
  };

  function draw(id, spec) {
    const r = rng(id);
    const base = bases[spec.t](spec);
    const list = Array.isArray(spec.top) ? spec.top : spec.topz || [];
    const toppings = list.map(([name, ...args]) => tops[name](r, base.area, args)).join("");
    return `<svg class="art" viewBox="0 0 200 140" role="img" aria-hidden="true">
      <g filter="url(#wob)">${base.svg}${toppings}</g></svg>`;
  }

  return { draw };
})();
