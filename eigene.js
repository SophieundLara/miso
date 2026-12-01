/* ===================================================================
   eigene.js – „Meine Rezepte“: selbst erstellte Rezepte anlegen,
   als Entwurf oder fertig speichern. Aus den Zutaten-Zeilen wird
   automatisch die Einkaufsliste (nach Laden-Bereich sortiert), aus
   Zeitangaben in den Schritten werden Timer für den Kochmodus.
   Gespeichert wird im "localStorage" (= Speicher in diesem Browser).
   =================================================================== */

// Ein Bereich für alles, was keinem Regal zugeordnet werden kann
BEREICHE.sonst = "Sonstiges";
const EIGEN_LAND = { name: "Mein Rezept", farbe: "var(--eigen)" };

const Eigene = (() => {
  const KEY = "miso-eigene";
  const laden = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  const sichern = (liste) => {
    try { localStorage.setItem(KEY, JSON.stringify(liste)); return true; }
    catch { return false; } // Speicher voll (meist wegen zu vieler Fotos)
  };

  /* ---------- Zutaten verstehen ---------- */
  const EINHEIT = "g|kg|ml|l|EL|TL|Esslöffel|Teelöffel|Prisen?|Dosen?|Packungen?|Pck\\.?|Becher|Bund|Zehen?|Scheiben?|Stück|Stk\\.?|Gläser|Glas|cm|Tassen?|Handvoll|Messerspitzen?|Kugeln?|Rollen?|Tüten?";
  const ZEILE = new RegExp(`^\\s*((?:\\d+(?:[.,]\\d+)?|[½¼¾])(?:\\s*[½¼¾])?(?:\\s*[-–]\\s*\\d+)?)\\s*(?:(${EINHEIT})\\.?\\s+)?(.+)$`, "i");

  // Laden-Bereich erraten (Reihenfolge zählt: „Tomaten aus der Dose“ ist Regal, nicht Gemüse)
  const REGELN = [
    ["tk", /tiefgekühlt|\btk\b|gefroren|vanilleeis|\beis\b/],
    ["getraenke", /wein|\bbier\b|saft|likör|\brum\b|sekt|prosecco|espresso|kaffee|\btee\b/],
    ["trocken", /dose|passiert|nudel|spaghetti|pasta|penne|fusilli|lasagne|\breis\b|risotto|linsen|bohnen|kichererbsen|kokosmilch|tomatenmark|couscous|bulgur|quinoa|gnocchi|tortilla/],
    ["backen", /mehl|zucker|backpulver|natron|vanille|schokolade|kakao|honig|haferflocken|nüsse|nuss|mandel|rosinen|marmelade|sirup|grieß|hefe|zimt/],
    ["gewuerz", /salz|pfeffer|\böl\b|olivenöl|sonnenblumenöl|essig|senf|ketchup|mayo|soße|sauce|brühe|gewürz|curry|paprikapulver|kreuzkümmel|oregano|muskat|chiliflocken|sojasauce|pesto/],
    ["fleisch", /hähnchen|huhn|hühner|rind|schwein|hack|speck|schinken|salami|wurst|bacon|lamm|pute|chorizo|guanciale|pancetta|fisch|lachs|garnele|shrimp|steak|filet/],
    ["kuehl", /milch|sahne|butter|joghurt|quark|käse|mozzarella|parmesan|feta|pecorino|\beier?\b|schmand|crème|creme|mascarpone|frischkäse|tofu|kimchi|\bteig\b|skyr/],
    ["brot", /brot|brötchen|toast|baguette|\bwrap|croissant|ciabatta/],
    ["obst", /apfel|äpfel|banane|beere|zitrone|limette|orange|mango|avocado|tomate|gurke|paprika|zwiebel|knoblauch|ingwer|kartoffel|karotte|möhre|salat|spinat|zucchini|aubergine|pilz|champignon|lauch|basilikum|petersilie|koriander|minze|schnittlauch|dill|thymian|rosmarin|kräuter|brokkoli|blumenkohl|kohl|sellerie|chili|kürbis|rucola|birne|traube|kiwi|ananas|melone|erbsen|mais/],
  ];
  const bereich = (name) => {
    const n = name.toLowerCase();
    for (const [b, re] of REGELN) if (re.test(n)) return b;
    return "sonst";
  };
  function zutaten(text) {
    return String(text || "").split(/\n+/).map((z) => z.replace(/^\s*[-•*]\s*/, "").trim()).filter(Boolean).map((z) => {
      const m = z.match(ZEILE);
      const menge = m ? (m[1] + (m[2] ? " " + m[2] : "")).replace(/\s+/g, " ").trim() : "";
      const name = m ? m[3].trim() : z;
      return [bereich(name), menge, name];
    });
  }

  /* ---------- Schritte und Timer ---------- */
  const ZEIT = /(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?\s*(Minuten|Minute|Min\.?|min|Stunden|Stunde|Std\.?)(?![a-zäöü])/i;
  function schritte(text) {
    return String(text || "").split(/\n+/).map((s) => s.replace(/^\s*(\d+[.)]|[-•*])\s*/, "").trim()).filter(Boolean).map((s) => {
      const m = s.match(ZEIT);
      // Text sicher machen: Sternchen/Unterstriche des Nutzers sollen keine Formatierung auslösen
      let sicher = s.replace(/\*\*/g, "* *").replace(/__/g, "_ _");
      if (!m) return [sicher];
      const zahl = parseFloat((m[2] || m[1]).replace(",", "."));
      const min = /std|stunde/i.test(m[3]) ? zahl * 60 : zahl;
      sicher = sicher.replace(m[0], `__${m[0]}__`);
      return [sicher, Math.min(min, 600)];
    });
  }

  /* ---------- Rezepte ---------- */
  const PLATZHALTER = { t: "plate", food: "#ead08e", top: [["herbs", 4], ["dots", "#c98a3f", 10, 1.6]] };
  // Gespeicherte Rohdaten -> Rezept im selben Format wie die mitgelieferten
  // Eingetippter Text wird entschärft, damit er nie als HTML-Code wirkt
  const h = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function alsRezept(e) {
    return {
      id: e.id, eigen: true, entwurf: !!e.entwurf, land: "eigen", typ: e.typ || "gericht",
      name: h(e.name || "Rezept ohne Namen"), kurz: h(e.kurz || ""), zeit: e.zeit ?? null, kcal: e.kcal ?? null,
      basis: e.basis || 3, laeden: e.laeden || [], bild: typeof e.bild === "string" && e.bild.startsWith("data:image/") ? e.bild : null,
      z: zutaten(e.zutatenText).map(([b, m, n]) => [b, h(m), h(n)]),
      s: schritte(e.schritteText).map(([t, min]) => (min ? [h(t), min] : [h(t)])),
      neu: {}, ger: [], art: PLATZHALTER,
    };
  }
  const liste = () => laden().sort((a, b) => (b.geaendert || 0) - (a.geaendert || 0)).map(alsRezept);
  const get = (id) => { const e = laden().find((x) => x.id === id); return e ? alsRezept(e) : null; };
  function speichern(roh) {
    const alle = laden().filter((x) => x.id !== roh.id);
    alle.push({ ...roh, geaendert: Date.now() });
    return sichern(alle);
  }
  function loeschen(id) { sichern(laden().filter((x) => x.id !== id)); }

  /* ---------- Durchscheinendes Fenster für Rückfragen ---------- */
  function fragen({ titel, text, ja, nein = "Abbrechen", gefahr = true }) {
    return new Promise((fertig) => {
      const m = document.createElement("div");
      m.className = "glass-modal";
      m.innerHTML = `<div class="glass-dialog" role="alertdialog" aria-modal="true">
        <h3></h3><p></p>
        <div class="glass-actions"><button class="g-btn" data-a="0" type="button"></button>
        <button class="g-btn ${gefahr ? "g-del" : "g-ok"}" data-a="1" type="button"></button></div></div>`;
      m.querySelector("h3").textContent = titel;
      m.querySelector("p").textContent = text || "";
      m.querySelector('[data-a="0"]').textContent = nein;
      m.querySelector('[data-a="1"]').textContent = ja;
      const zu = (wert) => { m.remove(); document.removeEventListener("keydown", esc); fertig(wert); };
      const esc = (e) => { if (e.key === "Escape") zu(false); };
      m.addEventListener("click", (e) => {
        if (e.target === m) return zu(false);
        const b = e.target.closest("[data-a]"); if (b) zu(b.dataset.a === "1");
      });
      document.addEventListener("keydown", esc);
      document.body.append(m);
      setTimeout(() => m.classList.add("show"), 10);
      m.querySelector('[data-a="0"]').focus();
    });
  }

  /* ---------- Foto verkleinern (damit der Speicher nicht vollläuft) ---------- */
  async function fotoKlein(file) {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.78);
  }

  /* ---------- Der Editor ---------- */
  function renderEditor(id, d) {
    const vorhanden = id ? laden().find((x) => x.id === id) : null;
    const roh = vorhanden ? { ...vorhanden } : { id: "eigen-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), typ: "", basis: 3, laeden: [] };
    d.style.setProperty("--c", EIGEN_LAND.farbe);
    const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

    d.innerHTML = `<div class="sheet-wrap editor-wrap">
      <header class="ed-top">
        <a class="icon-btn small" href="#" aria-label="Zurück zu meinen Rezepten">${ICON_BACK}</a>
        <h2>${vorhanden ? "Rezept bearbeiten" : "Neues Rezept"}</h2>
      </header>
      <form class="ed-form" id="ed-form" novalidate>
        <button class="ed-photo" id="ed-photo" type="button" aria-label="Foto hinzufügen oder ändern"></button>
        <input type="file" id="ed-file" accept="image/*" hidden>

        <label class="ed-label" for="ed-name">Name</label>
        <input class="ed-field" id="ed-name" maxlength="80" placeholder="z. B. Omas Linsensuppe" value="${esc(roh.name)}">

        <label class="ed-label" for="ed-kurz">Kurzbeschreibung</label>
        <input class="ed-field" id="ed-kurz" maxlength="140" placeholder="Ein Satz, worauf man sich freuen kann" value="${esc(roh.kurz)}">

        <span class="ed-label" id="ed-typ-label">Kategorie</span>
        <div class="seg ed-seg" id="ed-typ" role="group" aria-labelledby="ed-typ-label">
          ${Object.entries(TYPEN).map(([k, n]) => `<button type="button" data-typ="${k}" aria-pressed="${roh.typ === k}">${n}</button>`).join("")}
        </div>

        <div class="ed-row">
          <div><label class="ed-label" for="ed-zeit">Zeit (Min.)</label><input class="ed-field" id="ed-zeit" type="number" inputmode="numeric" min="1" max="600" value="${roh.zeit ?? ""}"></div>
          <div><label class="ed-label" for="ed-kcal">kcal / Portion</label><input class="ed-field" id="ed-kcal" type="number" inputmode="numeric" min="0" max="5000" placeholder="optional" value="${roh.kcal ?? ""}"></div>
          <div><label class="ed-label" for="ed-basis">Portionen</label><input class="ed-field" id="ed-basis" type="number" inputmode="numeric" min="1" max="12" value="${roh.basis || 3}"></div>
        </div>

        <label class="ed-label" for="ed-zutaten">Einkaufsliste <span class="ed-opt">optional</span></label>
        <textarea class="ed-field ed-area" id="ed-zutaten" rows="6" placeholder="Eine Zutat pro Zeile, z. B.&#10;200 g Rote Linsen&#10;1 Dose Kokosmilch&#10;2 Zwiebeln">${esc(roh.zutatenText)}</textarea>
        <p class="ed-tip">Du musst hier nichts eintragen: Die Einkaufsliste wird automatisch aus deinen Schritten erstellt. Fehlende Mengen werden mit „ca.“ geschätzt.</p>

        <span class="ed-label">Schritte</span>
        <ol class="ed-steps" id="ed-steps"></ol>
        <button class="ed-add-step" type="button" id="ed-add-step"><span aria-hidden="true">+</span> Schritt hinzufügen</button>
        <p class="ed-tip">Zeitangaben wie „15 Minuten“ werden im Kochmodus automatisch zu einem Timer.</p>

        <p class="ed-error" id="ed-error" hidden></p>
        <div class="ed-actions">
          <button class="btn btn-ghost ed-draft" type="button" id="ed-draft">Als Entwurf speichern</button>
          <button class="btn btn-cook ed-save" type="submit">Speichern</button>
        </div>
        ${vorhanden ? `<button class="ed-delete" type="button" id="ed-delete">Rezept löschen</button>` : ""}
      </form>
    </div>`;

    const $d = (s) => d.querySelector(s);
    const fotoZeigen = () => {
      $d("#ed-photo").innerHTML = roh.bild
        ? `<img src="${roh.bild}" alt=""><span class="ed-photo-tag">Foto ändern</span>`
        : `<span class="ed-plus">+</span><span>Foto hinzufügen (optional)</span>`;
      $d("#ed-photo").classList.toggle("has", !!roh.bild);
    };
    fotoZeigen();
    $d("#ed-photo").onclick = () => $d("#ed-file").click();
    $d("#ed-file").addEventListener("change", async (e) => {
      const f = e.target.files?.[0]; e.target.value = "";
      if (!f) return;
      try { roh.bild = await fotoKlein(f); fotoZeigen(); } catch { fehler("Dieses Foto konnte nicht gelesen werden. Nimm bitte ein anderes."); }
    });

    // Kategorie: antippen wählt, nochmal antippen wählt ab
    $d("#ed-typ").addEventListener("click", (e) => {
      const b = e.target.closest("[data-typ]"); if (!b) return;
      roh.typ = roh.typ === b.dataset.typ ? "" : b.dataset.typ;
      d.querySelectorAll("#ed-typ [data-typ]").forEach((x) => x.setAttribute("aria-pressed", x.dataset.typ === roh.typ));
    });

    // Schritte: ein Feld pro Schritt, mit + kommt ein neues dazu
    const stepsBox = $d("#ed-steps");
    const hoehe = (t) => { t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px"; };
    const nummern = () => {
      const felder = [...stepsBox.querySelectorAll(".ed-step")];
      felder.forEach((li, i) => {
        li.querySelector(".ed-step-nr").textContent = i + 1;
        li.querySelector("textarea").setAttribute("aria-label", `Schritt ${i + 1}`);
        li.querySelector(".ed-step-x").hidden = felder.length === 1;
      });
    };
    const schrittFeld = (text = "", fokus = false) => {
      const li = document.createElement("li");
      li.className = "ed-step";
      li.innerHTML = `<span class="ed-step-nr" aria-hidden="true"></span>
        <textarea class="ed-field ed-area" rows="2" placeholder="Was ist in diesem Schritt zu tun?"></textarea>
        <button class="ed-step-x" type="button" aria-label="Schritt entfernen">×</button>`;
      const t = li.querySelector("textarea");
      t.value = text;
      t.addEventListener("input", () => hoehe(t));
      li.querySelector(".ed-step-x").onclick = () => { li.remove(); nummern(); };
      stepsBox.append(li);
      nummern();
      requestAnimationFrame(() => hoehe(t));
      if (fokus) t.focus();
    };
    const vorhandeneSchritte = String(roh.schritteText || "").split(/\n+/).map((s) => s.trim()).filter(Boolean);
    (vorhandeneSchritte.length ? vorhandeneSchritte : [""]).forEach((s) => schrittFeld(s));
    $d("#ed-add-step").onclick = () => schrittFeld("", true);

    const fehler = (t) => { const p = $d("#ed-error"); p.textContent = t || ""; p.hidden = !t; if (t) p.scrollIntoView({ behavior: "smooth", block: "center" }); };
    const zahlOder = (v, min, max) => { const n = Math.round(Number(v)); return v !== "" && Number.isFinite(n) && n >= min && n <= max ? n : null; };
    const einsammeln = () => {
      roh.name = $d("#ed-name").value.trim();
      roh.kurz = $d("#ed-kurz").value.trim();
      roh.zeit = zahlOder($d("#ed-zeit").value, 1, 600);
      roh.kcal = zahlOder($d("#ed-kcal").value, 0, 5000);
      roh.basis = zahlOder($d("#ed-basis").value, 1, 12) || 3;
      roh.zutatenText = $d("#ed-zutaten").value.trim();
      // Jedes Feld ist ein Schritt (Zeilenumbrüche innerhalb eines Feldes werden zu Leerzeichen)
      roh.schritteText = [...stepsBox.querySelectorAll("textarea")].map((t) => t.value.replace(/\s*\n+\s*/g, " ").trim()).filter(Boolean).join("\n");
    };
    const ablegen = (entwurf) => {
      roh.entwurf = entwurf;
      if (!speichern(roh)) { fehler("Der Speicher ist voll. Entferne bei einem anderen Rezept das Foto oder lösche alte Entwürfe."); return false; }
      return true;
    };

    $d("#ed-draft").onclick = () => {
      einsammeln();
      if (ablegen(true)) location.hash = "";
    };
    $d("#ed-form").addEventListener("submit", (e) => {
      e.preventDefault();
      einsammeln();
      const fehlt = [];
      if (!roh.name) fehlt.push("einen Namen");
      if (!roh.typ) fehlt.push("eine Kategorie");
      if (!schritte(roh.schritteText).length) fehlt.push("mindestens einen Schritt");
      if (fehlt.length) return fehler(`Zum Speichern fehlt noch ${fehlt.join(", ").replace(/, ([^,]*)$/, " und $1")}. Du kannst es auch als Entwurf speichern.`);
      if (ablegen(false)) location.hash = "#r/" + roh.id;
    });
    $d("#ed-delete")?.addEventListener("click", async () => {
      const ok = await fragen({ titel: "Rezept löschen?", text: `„${roh.name || "Rezept ohne Namen"}“ wird endgültig gelöscht.`, ja: "Löschen" });
      if (!ok) return;
      loeschen(roh.id);
      for (const k of ["miso-shop-", "miso-cook-", "miso-port-"]) localStorage.removeItem(k + roh.id);
      location.hash = "";
    });
  }

  return { liste, get, renderEditor, fragen };
})();
