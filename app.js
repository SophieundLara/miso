/* ===================================================================
   app.js – die Logik: Reiter, Filter, Karten, Rezeptseite, Portionen,
   Kalorien-Booster, Kochmodus, Timer, Konfetti, Ernährungstagebuch.
   Gespeichert wird im "localStorage"
   (= kleiner Speicher im Browser, bleibt nach Neuladen erhalten).
   =================================================================== */

const $ = (sel, root = document) => root.querySelector(sel);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};
const find = (id) => REZEPTE.find((x) => x.id === id) || Eigene.get(id);
const landVon = (r) => LAENDER[r.land] || EIGEN_LAND;
const BASIS = 3; // Grundmenge in recipes.js = 3 Portionen

// Importierte Rezeptideen: von MISO ergänzte Angaben farbig markieren
const erg = (r, feld, html) => (r.erg?.includes(feld) ? `<span class="erg">${html}</span>` : html);
const kueche = (r) => erg(r, "land", r.kueche || landVon(r).name);
const zeitKurz = (r) => erg(r, "zeit", `${r.zeit ?? "–"} Min.${r.zeitText ? "+" : ""}`);
const kcalText = (r) => (r.kcal == null ? (r.kcalCa ? "ca. " + r.kcalCa : "–") : r.kcal);
// Fotoquelle aus image-manifest.json
function fotoQuelle(q, klein = false) {
  const [url, seite] = q || [];
  const txt = url ? `<a href="${url}" target="_blank" rel="noopener">${seite} ↗</a>` : seite ? seite : "aus der mitgelieferten Bildsammlung (keine Quelle angegeben)";
  return `<p class="foto-quelle${klein ? " klein" : ""}">📷 Foto: ${txt}</p>`;
}
const ERG_LEGENDE = `<p class="erg-legende"><span class="erg-dot"></span>Farbig markiert = von MISO ergänzt (Mengen, Schritte und fehlende Angaben). Alles andere stammt aus der Rezeptidee; kcal sind Schätzwerte.</p>`;
// Rezepte mit Internetquelle: Mengen und Schritte stammen aus dem Rezept, nur Ergänzungen farbig
const ERG_LEGENDE_REZEPT = `<p class="erg-legende"><span class="erg-dot"></span>Mengen und Schritte nach dem verlinkten Rezept (in eigenen Worten, auf 3 Portionen umgerechnet). Farbig markiert = von MISO ergänzt; kcal sind Schätzwerte.</p>`;
const legende = (r) => (r.rezept ? ERG_LEGENDE_REZEPT : ERG_LEGENDE);
function rezeptQuelle(r) {
  if (!r.rezept) return "";
  const [url, seite] = r.rezept;
  return `<p class="foto-quelle rezept-quelle">📖 Rezept nach: <a href="${url}" target="_blank" rel="noopener">${seite} ↗</a></p>`;
}
// Ist dieser Teil von MISO ergänzt (→ farbig)?
const ergZutat = (r, z) => (!r.import ? { m: false, n: false } : r.rezept ? { m: !!z[5], n: z[5] === 1 } : { m: true, n: !z[4] });
const ergSchritt = (r, i) => !!r.import && (!r.rezept || !!r.ergS?.includes(i));

// Filter: mehrere Länder gleichzeitig (leer = alle)
const saved = store.get("miso-filter2", null);
const state = { lands: saved?.lands || [], typ: saved?.typ || "alle", mode: saved?.mode || "alle" };
const saveFilter = () => store.set("miso-filter2", state);

const badges = (laeden) =>
  `<span class="stores">${laeden.map((l) => `<span class="badge">${LAEDEN[l]}</span>`).join("")}</span>`;

// Foto – und falls es nicht lädt, springt die Zeichnung ein
const photo = (r, eager = false) =>
  r.bild ? `<img src="${r.bild}" alt="" decoding="async">`
  : BILDER[r.id]
    ? `<img src="${BILDER[r.id]}" alt="${r.name}" data-id="${r.id}" ${eager ? "" : 'loading="lazy"'} decoding="async">`
    : MisoArt.draw(r.id, r.art);

document.addEventListener("error", (e) => {
  const img = e.target;
  if (img.tagName === "IMG" && img.dataset.id) {
    const r = find(img.dataset.id);
    img.outerHTML = MisoArt.draw(r.id, r.art);
  }
}, true);

// Plus und Minus als Grafik, damit sie in jedem Knopf genau mittig sitzen
const ICON_PLUS = `<svg class="ico-pm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`;
const ICON_MINUS = `<svg class="ico-pm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>`;
const ICON_BACK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>`;

/* =================================================================
   Mengen umrechnen (für die gewählte Portionenzahl)
   ================================================================= */
const Menge = (() => {
  const FRAC = { "½": 0.5, "¼": 0.25, "¾": 0.75 };
  // Einzahl ↔ Mehrzahl, damit es "1 Dose" / "2 Dosen" heißt
  const PAARE = [
    ["Ei", "Eier"], ["Spiegelei", "Spiegeleier"], ["Zwiebel", "Zwiebeln"], ["Frühlingszwiebel", "Frühlingszwiebeln"],
    ["Karotte", "Karotten"], ["Limette", "Limetten"], ["Orange", "Orangen"], ["Bio-Orange", "Bio-Orangen"],
    ["Schalotte", "Schalotten"], ["Avocado", "Avocados"], ["Naanbrot", "Naanbrote"], ["Knoblauchzehe", "Knoblauchzehen"],
    ["Zehe", "Zehen"], ["Dose", "Dosen"], ["Packung", "Packungen"], ["Kugel", "Kugeln"], ["Rolle", "Rollen"],
    ["Glas", "Gläser"], ["Tüte", "Tüten"], ["Scheibe", "Scheiben"], ["Toastscheibe", "Toastscheiben"],
    ["Topf", "Töpfe"], ["Hähnchenbrustfilet", "Hähnchenbrustfilets"], ["Tortilla", "Tortillas"], ["Mulde", "Mulden"],
    ["ganzer", "ganze"], ["Reblochon", "Reblochons"], ["Baguette", "Baguettes"], ["Burrata", "Burratas"],
  ];
  const ZU_MEHR = Object.fromEntries(PAARE), ZU_EINS = Object.fromEntries(PAARE.map(([a, b]) => [b, a]));

  const parse = (s) => {
    s = s.trim();
    if (FRAC[s] !== undefined) return FRAC[s];
    const m = s.match(/^(\d+(?:,\d+)?)\s*([½¼¾])?/);
    return m ? parseFloat(m[1].replace(",", ".")) + (m[2] ? FRAC[m[2]] : 0) : NaN;
  };
  const fmt = (v) => {
    const ganz = Math.floor(v), rest = Math.round((v - ganz) * 100) / 100;
    if (rest === 0) return String(ganz);
    if (rest === 0.5) return (ganz || "") + "½";
    if (rest === 0.25) return (ganz || "") + "¼";
    if (rest === 0.75) return (ganz || "") + "¾";
    return String(Math.round(v * 10) / 10).replace(".", ",");
  };
  // sinnvoll runden: Gramm auf 5er/10er, Eier ganz, sonst halbe Stücke
  const runden = (v, danach) => {
    const t = danach.trim();
    if (/^(g|ml)\b/.test(t)) return v >= 100 ? Math.round(v / 10) * 10 : v >= 20 ? Math.round(v / 5) * 5 : Math.max(1, Math.round(v));
    if (/^(kg|l)\b/.test(t)) return Math.max(0.1, Math.round(v * 10) / 10);
    if (/^(cm)\b/.test(t)) return Math.max(1, Math.round(v));
    if (/^(frische )?(Eier|Ei|Eigelb|Spiegelei|Spiegeleier)\b/.test(t)) return Math.max(1, Math.round(v));
    return Math.max(0.5, Math.round(v * 2) / 2);
  };
  // Einzahl/Mehrzahl in den nächsten Wörtern anpassen
  const zahlwort = (text, n) =>
    text.replace(/^(\s*)((?:\S+\s+){0,2}\S+)/, (all, sp, words) =>
      sp + words.split(/(\s+)/).map((w) => {
        const core = w.replace(/[(),.]/g, "");
        const neu = n > 1 ? ZU_MEHR[core] : ZU_EINS[core];
        return neu ? w.replace(core, neu) : w;
      }).join(""));

  // Alle Zahlen in einem Text umrechnen (nicht: Temperaturen)
  function text(s, f) {
    if (f === 1) return s;
    return s.replace(/(\d+(?:,\d+)?\s?[½¼¾]?|[½¼¾])([^\d½¼¾]*)/g, (all, num, danach) => {
      if (/^\s*°/.test(danach)) return all;
      const v = parse(num);
      if (isNaN(v)) return all;
      const n = runden(v * f, danach);
      const gross = danach.match(/^(\s*)(kg|l)\b/);
      if (gross && n < 1) {
        const klein = Math.round((v * f * 1000) / 10) * 10;
        return klein + " " + (gross[2] === "kg" ? "g" : "ml") + danach.slice(gross[0].length);
      }
      return fmt(n) + (num.endsWith(" ") ? " " : "") + zahlwort(danach, n);
    });
  }

  // Eine Zutat: Menge + Name, beides passend
  function zutat(menge, name, f, fest) {
    const ab = (s) => s.replace(/\bEL\b/, "Esslöffel").replace(/\bTL\b/, "Teelöffel");
    if (fest || f === 1) return { menge: ab(menge), name };
    const m = ab(text(menge, f));
    const nurZahl = /^\s*[\d½¼¾,]+\s*$/.test(menge);
    return { menge: m, name: nurZahl ? zahlwort(name, parse(m)) : name };
  }

  // Kochschritt: **x** wird umgerechnet, __x__ bleibt
  const schritt = (s, f) =>
    s.replace(/\*\*(.+?)\*\*/g, (_, x) => `<b>${text(x, f)}</b>`).replace(/__(.+?)__/g, "<b>$1</b>");

  return { text, zutat, schritt };
})();

const portionen = (id) => store.get("miso-port-" + id, find(id)?.basis || BASIS);

/* =================================================================
   Kalorien-Booster
   ================================================================= */
const Boost = {
  liste: (id) => (BOOSTER[id] || []).map(([s, name, kcal, satz, bereich, menge, zutat], i) => ({ i, s, name, kcal, satz, bereich, menge, zutat })),
  an: (id) => new Set(store.get("miso-boost-" + id, [])),
  umschalten(id, i) {
    const an = Boost.an(id);
    an.has(i) ? an.delete(i) : an.add(i);
    store.set("miso-boost-" + id, [...an]);
    return an;
  },
  kcal: (r) => r.kcal + Boost.liste(r.id).filter((b) => Boost.an(r.id).has(b.i)).reduce((a, b) => a + b.kcal, 0),
  knopf: (b, aktiv) =>
    `<button class="boost ${aktiv ? "on" : ""}" data-boost="${b.i}" aria-pressed="${aktiv}">
      <span class="bi">${aktiv ? "✓" : ICON_PLUS}</span>${b.name}<span class="bk">+${b.kcal} kcal</span></button>`,
};

/* =================================================================
   Startseite: Länder (Mehrfachauswahl), Mahlzeit, Karten
   ================================================================= */
function renderTabs() {
  const eigen = state.mode === "eigene";
  $("#mode-btn").setAttribute("aria-pressed", eigen);
  $("#mode-btn span").textContent = eigen ? "Andere Rezepte" : "Meine Rezepte";
  $("#tabs").hidden = eigen;
  $("#tabs").innerHTML = Object.entries(LAENDER)
    .map(([k, v]) =>
      `<button class="tab" style="--c:${v.farbe}" aria-pressed="${state.lands.includes(k)}" data-land="${k}">${v.name}</button>`)
    .join("");
  const typen = [["alle", "Alles"], ...Object.entries(TYPEN)];
  $("#filters").innerHTML = typen
    .map(([k, name]) => `<button aria-pressed="${state.typ === k}" data-typ="${k}">${name}</button>`)
    .join("");
}

$("#tabs").addEventListener("click", (e) => {
  const b = e.target.closest("[data-land]");
  if (!b) return;
  const k = b.dataset.land;
  state.lands = state.lands.includes(k) ? state.lands.filter((x) => x !== k) : [...state.lands, k];
  saveFilter(); renderTabs(); renderGrid();
});
// Am Computer: Mausrad scrollt die Reiter seitlich
$("#tabs").addEventListener("wheel", (e) => {
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { $("#tabs").scrollLeft += e.deltaY; e.preventDefault(); }
}, { passive: false });

// Oben links: zwischen allen Gerichten und „Meine Rezepte“ umschalten
$("#mode-btn").addEventListener("click", () => {
  state.mode = state.mode === "eigene" ? "alle" : "eigene";
  saveFilter(); renderTabs(); renderGrid();
  window.scrollTo({ top: 0 });
});

$("#grid").addEventListener("click", (e) => {
  if (!e.target.closest("#filter-weg")) return;
  state.lands = []; state.typ = "alle";
  saveFilter(); renderTabs(); renderGrid();
});

$("#filters").addEventListener("click", (e) => {
  const b = e.target.closest("[data-typ]");
  if (!b) return;
  state.typ = b.dataset.typ;
  saveFilter(); renderTabs(); renderGrid();
});

// Bunte Mischung: jeden Tag neu gemischt, nie zwei gleiche Küchen hintereinander
function mischen(list) {
  let seed = [...new Date().toDateString()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const gruppen = {};
  list.forEach((r) => (gruppen[r.land] ||= []).push(r));
  const reihen = shuffle(Object.values(gruppen).map(shuffle));
  const out = [];
  while (reihen.some((g) => g.length)) reihen.forEach((g) => g.length && out.push(g.shift()));
  return out;
}

function karte(r) {
  const l = landVon(r);
  return `<a class="card ${r.entwurf ? "entwurf" : ""}" href="${r.entwurf ? "#edit/" : "#r/"}${r.id}" style="--c:${l.farbe}">
    <div class="pic">${photo(r)}${r.entwurf ? `<span class="draft-tag">Entwurf</span>` : ""}</div>
    <div class="body">
      <div class="kicker">${kueche(r)} · ${TYPEN[r.typ] || "Ohne Kategorie"}</div>
      <h3>${r.name}</h3>
      <p class="kurz">${erg(r, "kurz", r.kurz)}</p>
      <div class="meta"><span>⏱ ${zeitKurz(r)}</span><span>🔥 ${erg(r, "kcal", kcalText(r))} kcal</span></div>
      ${badges(r.laeden)}
    </div>
  </a>`;
}

/* Suche: alle Wörter müssen vorkommen (in Name, Beschreibung, Küche oder Zutaten).
   Groß-/Kleinschreibung und Akzente egal ("cilbir" findet "Çılbır"). */
const norm = (s) => String(s ?? "").replace(/<[^>]+>/g, " ").toLowerCase().replace(/ı/g, "i").replace(/ß/g, "ss").normalize("NFD").replace(/[̀-ͯ]/g, "");
let suche = "";
function suchTreffer(r) {
  const woerter = norm(suche).split(/\s+/).filter(Boolean);
  if (!woerter.length) return 1;
  const name = norm(r.name);
  const rest = norm([r.kurz, r.kueche, landVon(r).name, TYPEN[r.typ], r.besonders, ...(r.z || []).map((z) => z[2])].join(" "));
  if (!woerter.every((w) => name.includes(w) || rest.includes(w))) return 0;
  return woerter.every((w) => name.includes(w)) ? 2 : 1; // Treffer im Namen zuerst
}
$("#suche").addEventListener("input", (e) => { suche = e.target.value; renderGrid(); });
$("#suche").addEventListener("keydown", (e) => { if (e.key === "Enter") e.target.blur(); });

function renderGrid() {
  const passt = (r) => (state.typ === "alle" || r.typ === state.typ) && suchTreffer(r) > 0;
  const sortiert = (list) => (suche.trim() ? list.sort((a, b) => suchTreffer(b) - suchTreffer(a)) : list);
  const leer = () => suche.trim()
    ? `<p class="empty">Nichts gefunden für „${suche.replace(/[<>&"]/g, "")}“.${state.lands.length || state.typ !== "alle" ? `<br><button class="btn-link" id="filter-weg">In allen Ländern und Kategorien suchen</button>` : ""}</p>`
    : `<p class="empty">Hier ist noch nichts – probier einen anderen Filter.</p>`;
  if (state.mode === "eigene") {
    // Erstes Feld: leere weiße Karte zum Anlegen, danach die eigenen Rezepte
    const neu = `<a class="card add-card" href="#neu">
      <div class="pic"><span class="add-plus" aria-hidden="true">${ICON_PLUS}</span></div>
      <div class="body">
        <div class="kicker">Neu</div>
        <h3>Eigenes Rezept</h3>
        <p class="kurz">Tippe hier, um ein neues Rezept anzulegen.</p>
        <div class="meta"><span>&nbsp;</span></div>
      </div>
    </a>`;
    $("#grid").innerHTML = (suche.trim() ? "" : neu) + (sortiert(Eigene.liste().filter(passt)).map(karte).join("") || (suche.trim() ? leer() : ""));
    return;
  }
  const list = sortiert(mischen(REZEPTE.filter((r) => (!state.lands.length || state.lands.includes(r.land)) && passt(r))));
  $("#grid").innerHTML = list.length ? list.map(karte).join("") : leer();
}

/* =================================================================
   Rezeptseite mit Portionen, Boostern und Einkaufsliste
   ================================================================= */
// Nährwerte pro Portion (bei eigenen Rezepten, wenn eingetragen)
function naehrHtml(r) {
  const n = r.naehr;
  if (!n || [n.protein, n.kh, n.zucker, n.fett].every((v) => v == null)) return "";
  const g = (v) => (v == null ? "–" : String(v).replace(".", ",") + " g");
  return `<div class="naehr" aria-label="Nährwerte pro Portion">
    <div><b>${g(n.protein)}</b><small>Eiweiß</small></div>
    <div><b>${g(n.kh)}</b><small>Kohlenhydrate</small></div>
    <div><b>${g(n.zucker)}</b><small>davon Zucker</small></div>
    <div><b>${g(n.fett)}</b><small>Fett</small></div>
  </div>`;
}

// Zusammengeführte Rezeptidee als Variante eines vorhandenen Rezepts
function varianteHtml(v) {
  return `<div class="variante">
    <img src="${v.bild}" alt="${v.name}" loading="lazy" decoding="async">
    <div>
      <div class="kicker">Variante · ${v.kueche} · ${v.zeit} · ca. ${v.kcalCa} kcal</div>
      <h4>${v.name}</h4>
      <p>${v.kurz}</p>
      <p><b>Besondere Zutat:</b> ${v.besonders} <span class="star">✦</span> <small>${v.erklaerung}</small></p>
      <p><b>Einkaufstipp:</b> ${v.hinweis}</p>
      <p class="erg">${v.tausch}</p>
      ${fotoQuelle(v.quelle, true)}
    </div>
  </div>`;
}

/* Rezept teilen (z. B. per WhatsApp): eigene Rezepte stecken komplett im Link,
   mitgelieferte Rezepte hat die andere Person ja schon – da reicht die Adresse. */
const ICON_TEILEN = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>`;
const ICON_LINK = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>`;
function kurzMeldung(text) {
  const m = document.createElement("div");
  m.className = "kurz-meldung";
  m.textContent = text;
  document.body.append(m);
  setTimeout(() => m.remove(), 3000);
}
async function teilen(r) {
  const knopf = $("#teilen");
  if (knopf) knopf.disabled = true;
  try {
    const url = r.eigen ? await Eigene.teilenLink(r.id) : location.origin + location.pathname + "#r/" + r.id;
    if (!url) return;
    const name = r.name.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    const text = `${name} – öffne das Rezept in MISO, dann kannst du Zutaten und Schritte abhaken:`;
    if (navigator.share) {
      try { await navigator.share({ title: name, text, url }); } catch (e) { if (e.name !== "AbortError") throw e; }
    } else {
      await navigator.clipboard.writeText(text + "\n" + url);
      kurzMeldung("Link kopiert – füge ihn in WhatsApp ein.");
    }
  } catch {
    kurzMeldung("Teilen hat nicht geklappt. Versuch es bitte noch einmal.");
  } finally {
    if (knopf) knopf.disabled = false;
  }
}

function renderDetail(r, d) {
  const l = landVon(r);
  d.style.setProperty("--c", l.farbe);
  const boosts = Boost.liste(r.id);

  d.innerHTML = `<div class="sheet-wrap">
    <a class="icon-btn" href="#" aria-label="Zurück" style="left:max(14px, calc(50% - 246px))">${ICON_BACK}</a>
    <div class="hero-pic${r.import ? " voll" : ""}">${photo(r, true)}</div>
    <div class="sheet">
      <div class="kicker">${kueche(r)} · ${TYPEN[r.typ] || "Ohne Kategorie"}</div>
      <h2>${r.name}</h2>
      ${r.links?.length ? `<p class="inspi-links">${r.links.map((l) => `<a href="${l.url}" target="_blank" rel="noopener">${ICON_LINK}${l.name}</a>`).join("")}</p>` : ""}
      <p class="desc">${erg(r, "kurz", r.kurz)}</p>
      ${r.geteilt ? `<p class="geteilt-hinweis">📩 Dieses Rezept wurde mit dir geteilt. Es ist jetzt auch unter „Meine Rezepte“ gespeichert.</p>` : ""}
      ${r.import ? fotoQuelle(r.quelle) + rezeptQuelle(r) : ""}
      <div class="stats">
        <div class="stat"><b>${erg(r, "zeit", (r.zeit ?? "–") + " Min.")}</b><small>${r.zeitText || (r.aktiv < r.zeit ? `davon ${r.aktiv} aktiv` : "Zeit")}</small></div>
        <div class="stat"><b id="kcal"${r.erg?.includes("kcal") ? ' class="erg"' : ""}></b><small>kcal pro Portion${r.import ? " (geschätzt)" : ""}</small></div>
        <div class="stat stepper">
          <div class="step-row">
            <button data-p="-1" aria-label="Eine Portion weniger">${ICON_MINUS}</button>
            <b id="pcount"></b>
            <button data-p="1" aria-label="Eine Portion mehr">${ICON_PLUS}</button>
          </div>
          <small>Portionen</small>
        </div>
      </div>
      ${naehrHtml(r)}
      ${r.import ? legende(r) : ""}
      ${r.vorher ? `<div class="callout"><b>Vorher wissen:</b> ${r.import && !r.rezept ? `<span class="erg">${r.vorher}</span>` : r.vorher}</div>` : ""}
      ${r.besonders || r.hinweis ? `<div class="idee">${r.besonders ? `<p><b>Besondere Zutat:</b> ${r.besonders}</p>` : ""}${r.hinweis ? `<p><b>Einkaufstipp:</b> ${r.hinweis}</p>` : ""}</div>` : ""}
      ${r.variante ? varianteHtml(r.variante) : ""}

      ${boosts.length ? `<div class="boost-box"><div class="boost-title">✨ Kalorien-Booster <small>optional</small></div>
        <div class="boosts" id="boosts"></div></div>` : ""}

      <section class="box">
        <div class="box-head"><h3>Einkaufsliste</h3>${erg(r, "laeden", badges(r.laeden))}</div>
        <div class="progress"><div class="bar"><i id="bar"></i></div><span id="count"></span></div>
        <div id="shoplist"></div>
        ${Object.keys(r.neu).length ? `<p class="tip"><span class="star">✦</span> neue Zutat – kurz erklärt</p>` : ""}
      </section>

      ${r.ger.length ? `<p class="gear-line"><b>Du brauchst:</b> ${r.import && !r.rezept ? `<span class="erg">${r.ger.join(" · ")}</span>` : r.ger.join(" · ")}</p>` : ""}
      <a class="btn btn-cook" href="#k/${r.id}">Jetzt kochen <span aria-hidden="true">→</span></a>
      <button class="btn btn-ghost btn-teilen" id="teilen" type="button">${ICON_TEILEN} Rezept teilen</button>
      ${r.eigen ? `<a class="btn btn-ghost" href="#edit/${r.id}">Rezept bearbeiten</a>` : ""}
    </div>
  </div>`;

  const key = "miso-shop-" + r.id;

  const drawList = () => {
    const p = portionen(r.id), f = p / (r.basis || BASIS), an = Boost.an(r.id);
    $("#pcount", d).textContent = p;
    $("#kcal", d).textContent = r.kcal == null ? kcalText(r) : Boost.kcal(r);
    if (boosts.length) $("#boosts", d).innerHTML = boosts.map((b) => Boost.knopf(b, an.has(b.i))).join("");

    const groups = {};
    r.z.forEach((z, i) => { const [g, menge, name, fest] = z, e = ergZutat(r, z); (groups[g] ||= []).push({ ...Menge.zutat(menge, name, f, fest), orig: name, k: String(i), ergM: e.m, ergN: e.n }); });
    boosts.filter((b) => an.has(b.i)).forEach((b) =>
      (groups[b.bereich] ||= []).push({ ...Menge.zutat(b.menge, b.zutat, f), orig: "", k: "b" + b.i, gold: true }));

    const item = ({ menge, name, orig, k, gold, ergM, ergN }) => {
      const info = r.neu[orig];
      const zb = orig && zutatBild(orig);
      return `<label class="check ${gold ? "gold-item" : ""}">
        <input type="checkbox" data-k="${k}"><span class="bx"></span>
        <span class="txt"><span class="name"><span class="amt${ergM ? " erg" : ""}">${menge}</span> ${ergN ? `<span class="erg">${name}</span>` : name}${info ? ' <span class="star" title="Neu für dich">✦</span>' : ""}${gold ? ' <span class="gold-tag">Booster</span>' : ""}</span>
        ${info ? `<span class="note">${info}</span>` : ""}
        ${zb ? `<span class="zutat-bild"><img src="${zb.foto}" alt="${orig}" loading="lazy"><span class="note">So sieht es aus · Foto: <a href="${zb.quelle[0]}" target="_blank" rel="noopener">${zb.quelle[1]}</a></span></span>` : ""}</span></label>`;
    };
    $("#shoplist", d).innerHTML = Object.keys(groups).length
      ? Object.keys(BEREICHE).filter((g) => groups[g])
        .map((g) => `<div class="group"><h4>${BEREICHE[g]}</h4>${groups[g].map(item).join("")}</div>`).join("")
        + (r.eigen && r.z.some(([, m]) => /^ca\./.test(m)) ? `<p class="tip">Mengen mit „ca.“ sind grob geschätzt.</p>` : "")
      : `<p class="tip">Für dieses Rezept gibt es noch keine Einkaufsliste. Schreib die Zutaten unter „Rezept bearbeiten“ in die Einkaufsliste oder erwähne sie in den Schritten.</p>`;
    const got = new Set(store.get(key, []).map(String));
    d.querySelectorAll("#shoplist input").forEach((cb) => (cb.checked = got.has(cb.dataset.k)));
    update();
  };

  const update = () => {
    const alle = [...d.querySelectorAll("#shoplist input")];
    $(".progress", d).hidden = !alle.length;
    if (!alle.length) return;
    const got = alle.filter((cb) => cb.checked).map((cb) => cb.dataset.k);
    store.set(key, got);
    $("#bar", d).style.width = (got.length / alle.length) * 100 + "%";
    $("#count", d).textContent = `${got.length} von ${alle.length} im Korb`;
  };

  $("#teilen", d).onclick = () => teilen(r);
  d.addEventListener("change", (e) => { if (e.target.closest("#shoplist")) update(); });
  d.addEventListener("click", (e) => {
    const p = e.target.closest("[data-p]");
    if (p) {
      store.set("miso-port-" + r.id, Math.min(12, Math.max(1, portionen(r.id) + +p.dataset.p)));
      return drawList();
    }
    const b = e.target.closest("[data-boost]");
    if (b) { Boost.umschalten(r.id, +b.dataset.boost); drawList(); }
  });
  drawList();
}

/* =================================================================
   Kochmodus: Bild oben, Schritte als Kacheln, ganze Kachel = erledigt
   ================================================================= */
/* Zutaten in einem Kochschritt finden und einen Kreis zum Abhaken davorsetzen.
   Gesucht wird nach dem Wortstamm jeder Zutat aus der Einkaufsliste (z. B. „zwiebel“ für „Zwiebeln“). */
const FUELLWORT = /^(gerieb|gehack|frisch|reif|ganz|trocken|passiert|gemahl|getrock|geröst|natur|option|weiß|rot|dick|klein|groß|ohne|mit|und|oder|aus|der|die|das|zum|bio|scharf|körnig|ungesüß|extra|dünn|scheib|packung|dose|stück|gezucker|ca)/;
function zutatStaemme(name) {
  return String(name).toLowerCase().replace(/&[a-z#0-9]+;/g, " ").split(/[\s,()\-–/]+/)
    .filter((w) => w && w.length >= 2 && !/^\d/.test(w) && !FUELLWORT.test(w))
    // Wortstamm, und bei langen Wörtern zusätzlich der Anfang („Knoblauchzehen“ findet auch „Knoblauch“)
    .flatMap((w) => [w.length > 5 ? w.replace(/(en|n|s|e)$/, "") : w, ...(w.length > 9 ? [w.slice(0, 7)] : [])]);
}
// Menge direkt vor einer Zutat im normalen Text, z. B. "200 g " vor "Linsen"
const MENGE_DAVOR = /(?:\d+(?:[.,]\d+)?\s*[½¼¾]?|[½¼¾])\s*(?:g|kg|ml|l|el|tl|esslöffel|teelöffel|dosen?|bund|prisen?|scheiben?|stück|zehen?|packungen?)?\.?\s+$/i;
function zutatenKreise(html, schritt, zutaten, gecheckt) {
  const teile = html.split(/(<[^>]+>)/);
  const fett = new Set();   // fette Mengenangaben, die schon eine Zutat haben
  const stellen = {};       // Teil-Index -> [[Anfang, Ende, Zutat-Index]] im normalen Text
  const umschliessen = [];  // [Index von <b>, Index von </b>, Zutat-Index]
  zutaten.forEach(([, , name], zi) => {
    const staemme = zutatStaemme(name);
    if (!staemme.length) return;
    let gold = 0;
    for (let ti = 0; ti < teile.length; ti++) {
      const t = teile[ti];
      if (t.startsWith("<")) { if (/^<span class="gold"/.test(t)) gold++; else if (t === "</span>" && gold) gold--; continue; }
      if (gold) continue;
      const klein = t.toLowerCase();
      let pos = -1;
      for (const s of staemme) {
        const re = new RegExp("(^|[^a-zäöüß])" + s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + (s.length < 3 ? "(?![a-zäöüß])" : ""));
        const m = klein.match(re);
        if (m && (pos < 0 || m.index + m[1].length < pos)) pos = m.index + m[1].length;
      }
      if (pos < 0) continue;
      if (teile[ti - 1] === "<b>" && teile[ti + 1] === "</b>") {
        // Fette Mengenangabe ("200 g Guanciale"): die ganze Angabe wird antippbar
        if (fett.has(ti)) continue;
        fett.add(ti); umschliessen.push([ti - 1, ti + 1, zi]);
      } else {
        // Normaler Text: Kreis vor eine Menge davor (falls vorhanden), sonst vor das Wort
        let start = pos;
        const mm = t.slice(0, pos).match(MENGE_DAVOR);
        if (mm) start = pos - mm[0].length;
        const ende = pos + (t.slice(pos).match(/^[^\s.,;:!?()]+/) || [""])[0].length;
        const liste = (stellen[ti] ||= []);
        if (liste.some(([a, b]) => start < b && ende > a)) continue;
        liste.push([start, ende, zi]);
      }
      break;
    }
  });
  const auf = (zi) => {
    const k = `${schritt}:${zi}`;
    return `<label class="zcheck"><input type="checkbox" data-zk="${k}"${gecheckt.has(k) ? " checked" : ""} aria-label="Zutat abhaken"><span class="bx"></span><span class="ztxt">`;
  };
  // Im normalen Text von hinten einsetzen, damit die Positionen stimmen
  for (const [ti, liste] of Object.entries(stellen)) {
    let t = teile[ti];
    liste.sort((a, b) => b[0] - a[0]).forEach(([a, b, zi]) => { t = t.slice(0, a) + auf(zi) + t.slice(a, b) + "</span></label>" + t.slice(b); });
    teile[ti] = t;
  }
  umschliessen.forEach(([vor, nach, zi]) => { teile[vor] = auf(zi) + teile[vor]; teile[nach] = teile[nach] + "</span></label>"; });
  return teile.join("");
}

function renderCook(r, d) {
  const l = landVon(r);
  d.style.setProperty("--c", l.farbe);
  const key = "miso-cook-" + r.id;
  const done = new Set(store.get(key, []).filter((k) => /^\d+$/.test(k)));
  const zKey = "miso-zutat-" + r.id;
  const zHaken = new Set(store.get(zKey, []));
  const p = portionen(r.id), f = p / (r.basis || BASIS);
  const boosts = Boost.liste(r.id);

  // Schritt-Text inkl. eingeschalteter Booster (in Gold) und Kreisen vor den Zutaten
  const stepText = (i) => {
    const an = Boost.an(r.id);
    const extra = boosts.filter((b) => b.s === i && an.has(b.i)).map((b) => ` <span class="gold">${Menge.schritt(b.satz, f)}</span>`).join("");
    return zutatenKreise(Menge.schritt(r.s[i][0], f) + extra, i, r.z, zHaken);
  };
  const stepBoosts = (i) => {
    const an = Boost.an(r.id), hier = boosts.filter((b) => b.s === i);
    return hier.length ? `<div class="boosts">${hier.map((b) => Boost.knopf(b, an.has(b.i))).join("")}</div>` : "";
  };

  d.innerHTML = `<div class="sheet-wrap">
    <a class="icon-btn" href="#r/${r.id}" aria-label="Zurück zum Rezept" style="left:max(14px, calc(50% - 246px))">${ICON_BACK}</a>
    <div class="hero-pic${r.import ? " voll" : ""}">${photo(r, true)}</div>
    <div class="sheet">
      <div class="kicker">${kueche(r)} · ${TYPEN[r.typ] || "Ohne Kategorie"}</div>
      <h2>${r.name}</h2>
      <p class="desc">${erg(r, "kurz", r.kurz)}</p>
      ${r.import ? fotoQuelle(r.quelle) + rezeptQuelle(r) + legende(r) : ""}
      <div class="cook-progress"><div class="bar"><i id="kbar"></i></div><span id="kcount"></span></div>
      <div class="cook-list">
        ${r.vorher ? `<div class="callout"><b>Vorher wissen:</b> ${r.vorher}</div>` : ""}
        ${r.s.map(([, min], i) => `<div class="ktile${ergSchritt(r, i) ? " erg-step" : ""}" data-k="${i}" role="button" tabindex="0">
            <div class="khead"><span class="knum">${i + 1}</span><span class="klabel">Schritt ${i + 1} von ${r.s.length}</span>${ergSchritt(r, i) ? `<span class="erg-tag">ergänzt</span>` : ""}</div>
            <p class="ktext">${stepText(i)}</p>
            ${stepBoosts(i)}
            ${min ? Timers.html(`${r.id}:${i}`, min, `${r.name} · Schritt ${i + 1}`) : ""}
          </div>`).join("")}
        <div class="kfinish" id="kfinish"><h3>Geschafft!</h3><p>Du hast ${r.name} gekocht. Guten Appetit!</p></div>
        ${r.tipp ? `<p class="tip"><b>Tipp:</b> ${r.tipp}</p>` : ""}
        <button class="btn btn-ghost" id="kreset">Alle Schritte zurücksetzen</button>
        <p class="wake" id="wake"></p>
      </div>
    </div>
  </div>`;

  const all = [...d.querySelectorAll(".ktile")];
  const update = () => {
    let current = null;
    all.forEach((t) => {
      const isDone = done.has(t.dataset.k);
      t.classList.toggle("done", isDone);
      t.setAttribute("aria-pressed", isDone);
      t.classList.remove("current");
      if (!isDone && !current) current = t;
    });
    if (current) current.classList.add("current");
    $("#kcount", d).textContent = all.length ? `${done.size} von ${all.length} Schritten` : "Für dieses Rezept gibt es noch keine Schritte.";
    $("#kbar", d).style.width = (all.length ? (done.size / all.length) * 100 : 0) + "%";
    $("#kfinish", d).classList.toggle("show", !!all.length && done.size === all.length);
    store.set(key, [...done]);
  };

  const toggle = (tile) => {
    const k = tile.dataset.k;
    done.has(k) ? done.delete(k) : done.add(k);
    update();
    if (all.length && done.size === all.length) {
      Konfetti.regnen();
      setTimeout(() => $("#kfinish", d).scrollIntoView({ behavior: "smooth", block: "nearest" }), 100);
    }
  };

  // Einzelne Zutat abhaken (eigener Stand, bleibt erhalten, wenn die ganze Kachel wieder geöffnet wird)
  d.addEventListener("change", (e) => {
    const z = e.target.closest("[data-zk]");
    if (!z) return;
    z.checked ? zHaken.add(z.dataset.zk) : zHaken.delete(z.dataset.zk);
    store.set(zKey, [...zHaken]);
  });
  d.addEventListener("click", (e) => {
    if (e.target.closest(".zcheck")) return; // Kreis antippen ≠ ganze Kachel
    if (e.target.closest(".timer")) return Timers.click(e);
    const b = e.target.closest("[data-boost]");
    if (b) {
      Boost.umschalten(r.id, +b.dataset.boost);
      const tile = b.closest(".ktile"), i = +tile.dataset.k;
      $(".ktext", tile).innerHTML = stepText(i);
      $(".boosts", tile).outerHTML = stepBoosts(i);
      return;
    }
    const tile = e.target.closest(".ktile");
    if (tile) toggle(tile);
  });
  d.addEventListener("keydown", (e) => {
    const tile = e.target.closest(".ktile");
    if (tile && (e.key === "Enter" || e.key === " ") && !e.target.closest(".timer, .boost, .zcheck")) { e.preventDefault(); toggle(tile); }
  });
  $("#kreset", d).onclick = () => {
    done.clear(); zHaken.clear(); store.set(zKey, []);
    store.set("miso-shop-" + r.id, []); // auch die Einkaufsliste wieder leeren
    all.forEach((t) => ($(".ktext", t).innerHTML = stepText(+t.dataset.k)));
    update(); d.scrollTo({ top: 0, behavior: "smooth" });
  };

  update();
  Timers.paint();
  keepAwake(true).then((ok) => ($("#wake", d).textContent = ok ? "☀️ Der Bildschirm bleibt an, solange du kochst." : ""));
}

/* =================================================================
   Timer: starten, pausieren, ±, abbrechen, Alarm.
   - Die empfohlene Zeit läuft im Hintergrund mit.
   - Laufende Timer werden gespeichert: Sie laufen weiter, auch wenn
     MISO geschlossen wird, und stimmen beim Zurückkommen.
   - Ein kleines, verschiebbares Timer-Fenster zeigt sie auf jeder Seite.
   ================================================================= */
const Timers = (() => {
  const SPEICHER = "miso-timer", POS = "miso-timer-pos";
  // key -> { label, orig, dur, acc (gelaufene Sek.), run (Startzeit oder null), ring }
  const all = (() => { try { return JSON.parse(localStorage.getItem(SPEICHER)) || {}; } catch { return {}; } })();
  const sichern = () => { try { localStorage.setItem(SPEICHER, JSON.stringify(all)); } catch {} };
  let audio = null;

  const fmt = (s) => {
    s = Math.max(0, Math.ceil(s));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(sec).padStart(2, "0");
  };
  const get = (key, min, label) => {
    const s = Math.round(min * 60);
    const t = (all[key] ||= { label, orig: s, dur: s, acc: 0, run: null, ring: false });
    t.label = label;
    return t;
  };
  const elapsed = (t) => t.acc + (t.run ? (Date.now() - t.run) / 1000 : 0);
  const remaining = (t) => t.dur - elapsed(t);
  const step = (t) => (t.orig >= 300 ? 60 : 30); // ±1 Minute, bei kurzen Timern ±30 Sekunden
  const stepLabel = (t) => (step(t) === 60 ? "1 Minute" : "30 Sekunden");
  const aktiv = (t) => !!(t.run || t.ring || t.acc > 0 || t.dur !== t.orig);
  const klartext = (s) => { const x = document.createElement("textarea"); x.innerHTML = s; return x.value; };

  function html(key, min, label) {
    const t = get(key, min, label);
    return `<div class="timer" data-timer="${key}">
      <div class="trow">
        <button class="tbtn" data-act="minus" aria-label="${stepLabel(t)} weniger">${ICON_MINUS}</button>
        <button class="tmain" data-act="toggle"><span class="tico"></span><span class="tt">${fmt(remaining(t))}</span></button>
        <button class="tbtn" data-act="plus" aria-label="${stepLabel(t)} mehr">${ICON_PLUS}</button>
        <button class="tbtn treset" data-act="stop" aria-label="Timer abbrechen">✕</button>
      </div>
      <div class="trec"></div>
    </div>`;
  }

  // Benachrichtigung erlauben lassen (nur beim ersten Start, durch Antippen ausgelöst)
  function erlaubnisFragen() {
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch?.(() => {});
  }
  function melden(key, t) {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const titel = "⏰ Timer fertig";
    const opt = { body: klartext(t.label), tag: key, renotify: true, requireInteraction: true, vibrate: [400, 200, 400, 200, 400], icon: "icons/icon-192.png" };
    if (navigator.serviceWorker?.ready) navigator.serviceWorker.ready.then((r) => r.showNotification(titel, opt)).catch(() => { try { new Notification(titel, opt); } catch {} });
    else { try { new Notification(titel, opt); } catch {} }
  }

  function aktion(key, act) {
    const t = all[key];
    if (!t) return;
    unlockAudio();
    if (act === "toggle") {
      if (t.ring) { t.ring = false; t.acc = 0; t.run = null; t.dur = t.orig; }
      else if (t.run) { t.acc = elapsed(t); t.run = null; }
      else { if (remaining(t) <= 0) t.acc = 0; t.run = Date.now(); erlaubnisFragen(); }
    } else if (act === "plus" || act === "minus") {
      const d = (act === "plus" ? 1 : -1) * step(t);
      t.dur = Math.max(Math.ceil(elapsed(t)) + 1, step(t), t.dur + d);
      t.ring = false;
    } else if (act === "stop") {
      // Abbrechen: Timer anhalten und auf die empfohlene Zeit zurücksetzen
      t.ring = false; t.run = null; t.acc = 0; t.dur = t.orig;
    }
    sichern();
    paint();
  }
  function click(e) {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    aktion(btn.closest("[data-timer], [data-tkey]").dataset.timer || btn.closest("[data-tkey]").dataset.tkey, btn.dataset.act);
  }

  function tick() {
    let ringing = false, geaendert = false;
    for (const [key, t] of Object.entries(all)) {
      if (t.run && remaining(t) <= 0) {
        t.acc = t.dur; t.run = null; t.ring = true; geaendert = true;
        if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 400]);
        if (document.hidden) melden(key, t);
      }
      if (t.ring) ringing = true;
    }
    if (geaendert) sichern();
    if (ringing && !document.hidden && Date.now() % 1600 < 260) beep();
    paint();
  }

  /* ---------- Das kleine, verschiebbare Timer-Fenster ---------- */
  const fenster = $("#tbar");
  fenster.className = "tfloat";
  let aufbau = "";
  function fensterMalen(active) {
    const sig = active.map(([k, t]) => k + (t.ring ? "r" : t.run ? "l" : "p")).join("|");
    if (sig !== aufbau) {
      aufbau = sig;
      fenster.innerHTML = `<div class="tf-head" data-drag><span class="tf-grip" aria-hidden="true"></span>Timer</div>` +
        active.map(([key, t]) => `<div class="tf-row ${t.ring ? "ring" : ""}" data-tkey="${key}">
          <button class="tf-go" type="button" data-goto="${key}"><b class="tf-time"></b><small>${t.label}</small></button>
          <button class="tf-btn" type="button" data-act="toggle" aria-label="${t.ring ? "Alarm stoppen" : t.run ? "Pause" : "Weiter"}">${t.ring ? "⏰" : t.run ? "❚❚" : "▶"}</button>
          <button class="tf-btn" type="button" data-act="stop" aria-label="Timer abbrechen">✕</button>
        </div>`).join("");
    }
    active.forEach(([key, t]) => {
      const el = fenster.querySelector(`[data-tkey="${key}"] .tf-time`);
      if (el) el.textContent = t.ring ? "Fertig!" : fmt(remaining(t));
    });
  }

  function paint() {
    document.querySelectorAll("[data-timer]").forEach((el) => {
      const t = all[el.dataset.timer];
      if (!t) return;
      const running = !!t.run, paused = !t.run && !t.ring && t.acc > 0, changed = t.dur !== t.orig;
      el.classList.toggle("running", running);
      el.classList.toggle("paused", paused);
      el.classList.toggle("ring", t.ring);
      el.classList.toggle("changed", changed);
      el.classList.toggle("aktiv", aktiv(t));
      $(".tt", el).textContent = t.ring ? "Fertig! Stopp" : fmt(remaining(t));
      $(".tico", el).textContent = t.ring ? "⏰" : running ? "❚❚" : "▶";
      if (changed) {
        const rest = t.orig - elapsed(t);
        $(".trec", el).textContent = rest > 0 ? `Empfohlene Zeit: noch ${fmt(rest)}` : "Die empfohlene Zeit ist schon um";
      }
    });
    const active = Object.entries(all).filter(([, t]) => aktiv(t));
    fenster.hidden = !active.length;
    fensterMalen(active);
  }

  fenster.addEventListener("click", (e) => {
    if (e.target.closest("[data-act]")) return click(e);
    const b = e.target.closest("[data-goto]");
    if (!b) return;
    const el = document.querySelector(`[data-timer="${b.dataset.goto}"]`);
    if (el) el.closest(".ktile").scrollIntoView({ behavior: "smooth", block: "center" });
    else location.hash = "#k/" + b.dataset.goto.split(":")[0];
  });

  // Verschieben mit dem Finger (oder der Maus) an der Kopfzeile
  const setzen = (x, y) => {
    const w = fenster.offsetWidth, h = fenster.offsetHeight;
    x = Math.min(Math.max(8, x), innerWidth - w - 8);
    y = Math.min(Math.max(8, y), innerHeight - h - 8);
    fenster.style.left = x + "px"; fenster.style.top = y + "px";
    fenster.style.right = "auto"; fenster.style.bottom = "auto";
    return { x, y };
  };
  try { const p = JSON.parse(localStorage.getItem(POS)); if (p) requestAnimationFrame(() => setzen(p.x, p.y)); } catch {}
  let zug = null;
  fenster.addEventListener("pointerdown", (e) => {
    if (!e.target.closest("[data-drag]")) return;
    const r = fenster.getBoundingClientRect();
    zug = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    fenster.setPointerCapture(e.pointerId);
    fenster.classList.add("zieht");
    e.preventDefault();
  });
  fenster.addEventListener("pointermove", (e) => { if (zug) setzen(e.clientX - zug.dx, e.clientY - zug.dy); });
  const loslassen = () => {
    if (!zug) return;
    zug = null; fenster.classList.remove("zieht");
    const r = fenster.getBoundingClientRect();
    try { localStorage.setItem(POS, JSON.stringify({ x: r.left, y: r.top })); } catch {}
  };
  fenster.addEventListener("pointerup", loslassen);
  fenster.addEventListener("pointercancel", loslassen);
  addEventListener("resize", () => { if (fenster.style.left) { const r = fenster.getBoundingClientRect(); setzen(r.left, r.top); } });

  function unlockAudio() {
    if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch {} }
    if (audio && audio.state === "suspended") audio.resume();
  }
  function beep() {
    if (!audio) return;
    [0, 0.18, 0.36].forEach((off) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = 880; o.type = "sine";
      g.gain.setValueAtTime(0.0001, audio.currentTime + off);
      g.gain.exponentialRampToValueAtTime(0.35, audio.currentTime + off + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + off + 0.14);
      o.connect(g).connect(audio.destination);
      o.start(audio.currentTime + off); o.stop(audio.currentTime + off + 0.15);
    });
  }

  // Zurück in MISO? Sofort prüfen, ob in der Zwischenzeit ein Timer abgelaufen ist
  document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
  setInterval(tick, 250);
  requestAnimationFrame(paint);
  return { html, click, paint };
})();

/* =================================================================
   Konfetti über den ganzen Bildschirm (man kann trotzdem weiter tippen)
   ================================================================= */
const Konfetti = {
  regnen() {
    $(".konfetti")?.remove();
    const cv = document.createElement("canvas");
    cv.className = "konfetti";
    document.body.append(cv);
    const ctx = cv.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const W = (cv.width = innerWidth * dpr), H = (cv.height = innerHeight * dpr);
    const farben = ["#c4473f", "#2f5f8a", "#d98a1f", "#c25b7a", "#4f8a4a", "#6a5aa8", "#f2c94c"];
    const teile = Array.from({ length: 170 }, () => ({
      x: Math.random() * W, y: -Math.random() * H * 0.7,
      w: (6 + Math.random() * 7) * dpr, h: (8 + Math.random() * 9) * dpr,
      vx: (Math.random() - 0.5) * 2.5 * dpr, vy: (2.5 + Math.random() * 3.5) * dpr,
      r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
      c: farben[Math.floor(Math.random() * farben.length)],
    }));
    const start = performance.now();
    (function frame(t) {
      if (!cv.isConnected) return;
      ctx.clearRect(0, 0, W, H);
      teile.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.r += p.vr; p.vy += 0.025 * dpr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)));
        ctx.restore();
      });
      if (t - start < 6000 && teile.some((p) => p.y < H + 40)) requestAnimationFrame(frame);
      else cv.remove();
    })(start);
  },
};

/* =================================================================
   Ernährungstagebuch: heute eintragen, nach links wischen = frühere Tage
   ================================================================= */
const tagKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function renderDiary(d) {
  d.style.setProperty("--c", "var(--ink)");
  const heute = new Date();
  const daten = () => store.get("miso-diary", {});

  // Tage: mindestens die letzte Woche, sonst ab dem ersten Eintrag
  const keys = Object.keys(daten()).sort();
  const start = new Date(heute); start.setDate(start.getDate() - 6);
  if (keys.length && keys[0] < tagKey(start)) { const [y, m, t] = keys[0].split("-"); start.setFullYear(+y, +m - 1, +t); }
  const tage = [];
  for (const x = new Date(start); tagKey(x) <= tagKey(heute); x.setDate(x.getDate() + 1)) tage.push(new Date(x));

  const titel = (t) => {
    const diff = Math.round((new Date(tagKey(heute)) - new Date(tagKey(t))) / 864e5);
    const datum = t.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
    return diff === 0 ? ["Heute", datum] : diff === 1 ? ["Gestern", datum] : [datum.split(",")[0], datum.split(", ")[1]];
  };

  const eintraege = (k) => {
    const liste = daten()[k] || [];
    return liste.length
      ? liste.map((e, i) => `<li><span class="zeit">${e.t}</span><span class="was">${e.text}</span>
          <button class="weg" data-del="${k}|${i}" aria-label="Eintrag löschen">×</button></li>`).join("")
      : `<li class="leer">${k === tagKey(heute) ? "Noch nichts eingetragen." : "An diesem Tag hast du nichts eingetragen."}</li>`;
  };

  d.innerHTML = `<div class="diary-wrap">
    <header class="diary-top">
      <a class="icon-btn small" href="#" aria-label="Zurück">${ICON_BACK}</a>
      <h2>Mein Essens-Tagebuch</h2>
    </header>
    <p class="diary-hint">← Wische nach links für die vorherigen Tage</p>
    <div class="days" id="days">
      ${tage.map((t) => {
        const k = tagKey(t), [gross, klein] = titel(t), istHeute = k === tagKey(heute);
        return `<section class="day" data-day="${k}">
          <div class="page">
            <div class="day-head"><h3>${gross}</h3><small>${klein}</small></div>
            <ul class="entries" id="e-${k}">${eintraege(k)}</ul>
            ${istHeute ? `<form class="add" id="add">
              <input id="was" type="text" placeholder="Was isst du gerade?" autocomplete="off" enterkeyhint="done">
              <button class="btn btn-cook add-btn" type="submit" aria-label="Eintragen">${ICON_PLUS}</button>
            </form>` : ""}
          </div>
        </section>`;
      }).join("")}
    </div>
  </div>`;

  const days = $("#days", d);
  const zuHeute = () => (days.scrollLeft = days.lastElementChild.offsetLeft - days.offsetLeft);
  zuHeute();
  setTimeout(zuHeute, 60);
  setTimeout(zuHeute, 400);

  $("#add", d).addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("#was", d), text = input.value.trim();
    if (!text) return input.focus();
    const alle = daten(), k = tagKey(new Date()), jetzt = new Date();
    (alle[k] ||= []).push({ t: jetzt.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }), text: text.replace(/</g, "&lt;") });
    store.set("miso-diary", alle);
    $("#e-" + k, d).innerHTML = eintraege(k);
    input.value = "";
  });
  d.addEventListener("click", (e) => {
    const b = e.target.closest("[data-del]");
    if (!b) return;
    const [k, i] = b.dataset.del.split("|"), alle = daten();
    alle[k].splice(+i, 1);
    if (!alle[k].length) delete alle[k];
    store.set("miso-diary", alle);
    $("#e-" + k, d).innerHTML = eintraege(k);
  });
}

/* Bildschirm wach halten ("Wake Lock") */
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && "wakeLock" in navigator) { wakeLock = await navigator.wakeLock.request("screen"); return true; }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch {}
  return false;
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && location.hash.startsWith("#k/")) keepAwake(true);
});

/* =================================================================
   Seitenwechsel über die Adresse:
   #r/id = Rezept, #k/id = Kochmodus, #tagebuch = Tagebuch
   ================================================================= */
let scrollPos = 0;
function route() {
  $(".konfetti")?.remove();
  // Geteilter Link: Rezept auspacken, speichern und öffnen
  if (location.hash.startsWith("#teilen=")) {
    const code = location.hash.slice(8);
    Eigene.empfangen(code)
      .then(({ id, fotoFehlt }) => {
        location.replace("#r/" + id);
        if (fotoFehlt) setTimeout(() => kurzMeldung("Das Rezept ist da – nur das Foto ist unterwegs verloren gegangen."), 400);
      })
      .catch((e) => {
        location.replace("#");
        const TEXTE = {
          voll: "Der Speicher ist voll. Lösche ein paar alte Rezepte und öffne den Link noch einmal.",
          abgeschnitten: "Der Link ist beim Verschicken abgeschnitten worden. Bitte die Person, MISO neu zu öffnen und das Rezept noch einmal über „Rezept teilen“ zu schicken.",
          alt: "Dieser Link stammt aus einer älteren MISO-Version, die dein Browser nicht lesen kann. Bitte die Person, MISO neu zu öffnen und das Rezept noch einmal über „Rezept teilen“ zu schicken.",
        };
        Eigene.fragen({ titel: "Rezept konnte nicht geöffnet werden", text: (TEXTE[e.art] || "Der Link ist unvollständig. Bitte die Person, ihn dir noch einmal zu schicken.") + ` (Fehler: ${e.art || e.name || "?"}, Linklänge ${code.length})`, ja: "OK", nein: "", gefahr: false });
      });
    return;
  }
  const m = location.hash.match(/^#([rk])\/(.+)$/);
  const r = m && find(m[2]);
  const diary = location.hash === "#tagebuch";
  const ed = location.hash === "#neu" ? { id: null } : location.hash.match(/^#edit\/(.+)$/) ? { id: location.hash.slice(6) } : null;
  const d = $("#detail");
  if (r || diary || ed) {
    if (d.hidden) scrollPos = window.scrollY;
    // altes Element ersetzen, damit keine doppelten Event-Listener entstehen
    const fresh = d.cloneNode(false);
    d.replaceWith(fresh);
    fresh.className = "detail" + (diary ? " diary" : ed ? " editor" : m[1] === "k" ? " cook" : "");
    if (diary) renderDiary(fresh);
    else if (ed) Eigene.renderEditor(ed.id, fresh);
    else (m[1] === "k" ? renderCook : renderDetail)(r, fresh);
    fresh.hidden = false;
    fresh.scrollTop = 0;
    document.body.style.overflow = "hidden";
    if (diary || ed || m[1] !== "k") keepAwake(false);
  } else {
    d.hidden = true;
    document.body.style.overflow = "";
    renderGrid(); // eigene Rezepte könnten sich geändert haben
    window.scrollTo(0, scrollPos);
    keepAwake(false);
  }
}
window.addEventListener("hashchange", route);
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || e.target.closest("input, textarea") || $(".glass-modal")) return;
  const m = location.hash.match(/^#k\/(.+)$/);
  location.hash = m ? "#r/" + m[1] : "";
});

renderTabs();
renderGrid();
route();
