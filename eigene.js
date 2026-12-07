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

  /* ---------- Grob schätzen (ohne KI) ----------
     Jede Zeile: [Suchmuster, Einzahl, Mehrzahl (null = Name aus dem Text), Bereich,
                  Menge pro Portion, Einheit, Gramm pro Einheit, kcal pro 100 g]
     Reihenfolge zählt: Speziellere Einträge stehen vor allgemeinen (Süßkartoffel vor Kartoffel). */
  const B = "(?![a-zäöüß])"; // Wortende, das auch nach Umlauten funktioniert
  const TAB = [
    [/kokosmilch/, "Kokosmilch", "Kokosmilch", "trocken", 0.33, "Dose", 400, 200],
    [/passierte tomaten|tomaten aus der dose|dosentomaten|gehackte tomaten|stückige tomaten/, "passierte Tomaten", "passierte Tomaten", "trocken", 130, "g", 1, 30],
    [/tomatenmark/, "Tomatenmark", "Tomatenmark", "trocken", 0.5, "EL", 15, 80],
    [/saure sahne|schmand|crème fraîche|creme fraiche/, null, null, "kuehl", 40, "g", 1, 200],
    [/frischkäse/, "Frischkäse", "Frischkäse", "kuehl", 30, "g", 1, 250],
    [/süßkartoffel/, "Süßkartoffel", "Süßkartoffeln", "obst", 0.5, "Stück", 300, 86],
    [/kartoffel(?!stärke)/, "Kartoffeln", "Kartoffeln", "obst", 250, "g", 1, 77],
    [/frühlingszwiebel/, "Frühlingszwiebeln", "Frühlingszwiebeln", "obst", 0.33, "Bund", 100, 30],
    [/zwiebel/, "Zwiebel", "Zwiebeln", "obst", 0.5, "Stück", 100, 40],
    [/knoblauch/, "Knoblauchzehe", "Knoblauchzehen", "obst", 1, "Stück", 5, 150],
    [/ingwer/, "Ingwer", "Ingwer", "obst", 5, "g", 1, 80],
    [/karotte|möhre/, "Karotte", "Karotten", "obst", 1, "Stück", 80, 40],
    [/paprikapulver/, "Paprikapulver", "Paprikapulver", "gewuerz", 0.5, "TL", 2, 300],
    [/paprika/, "Paprika", "Paprika", "obst", 0.5, "Stück", 150, 30],
    [/tomate/, "Tomate", "Tomaten", "obst", 1, "Stück", 100, 18],
    [/zucchini/, "Zucchini", "Zucchini", "obst", 0.5, "Stück", 250, 20],
    [/aubergine/, "Aubergine", "Auberginen", "obst", 0.5, "Stück", 300, 25],
    [/gurke/, "Gurke", "Gurken", "obst", 0.33, "Stück", 400, 15],
    [/brokkoli/, "Brokkoli", "Brokkoli", "obst", 150, "g", 1, 35],
    [/blumenkohl/, "Blumenkohl", "Blumenkohl", "obst", 150, "g", 1, 25],
    [/spinat/, "Spinat", "Spinat", "obst", 100, "g", 1, 23],
    [/champignon|pilz/, "Champignons", "Champignons", "obst", 100, "g", 1, 22],
    [/basilikum|petersilie|koriander|schnittlauch|dill|minze/, null, null, "obst", 0.33, "Bund", 30, 30],
    [/lauch|porree/, "Lauch", "Lauch", "obst", 0.5, "Stück", 200, 30],
    [/sellerie/, "Sellerie", "Sellerie", "obst", 50, "g", 1, 18],
    [/kürbis/, "Kürbis", "Kürbis", "obst", 200, "g", 1, 26],
    [/avocado/, "Avocado", "Avocados", "obst", 0.5, "Stück", 150, 160],
    [/zitrone/, "Zitrone", "Zitronen", "obst", 0.25, "Stück", 100, 30],
    [/limette/, "Limette", "Limetten", "obst", 0.33, "Stück", 60, 30],
    [/apfel|äpfel/, "Apfel", "Äpfel", "obst", 0.5, "Stück", 150, 52],
    [/banane/, "Banane", "Bananen", "obst", 1, "Stück", 120, 89],
    [/beere/, "Beeren", "Beeren", "obst", 80, "g", 1, 45],
    [/salat|rucola/, "Salat", "Salat", "obst", 40, "g", 1, 15],
    [/chiliflocken|chilipulver/, "Chiliflocken", "Chiliflocken", "gewuerz", 0.25, "TL", 2, 300],
    [/chili/, "Chilischote", "Chilischoten", "obst", 0.33, "Stück", 10, 40],
    [/mais(?!stärke)/, "Mais (Dose)", "Mais (Dose)", "trocken", 0.33, "Dose", 285, 80],
    [/erbsen/, "Erbsen (TK)", "Erbsen (TK)", "tk", 80, "g", 1, 80],
    [/kichererbsen/, "Kichererbsen (Dose)", "Kichererbsen (Dose)", "trocken", 0.33, "Dose", 240, 120],
    [/bohnen/, "Bohnen (Dose)", "Bohnen (Dose)", "trocken", 0.33, "Dose", 250, 100],
    [/linsen/, "Linsen", "Linsen", "trocken", 70, "g", 1, 340],
    [/spaghetti|nudeln|pasta|penne|fusilli|tagliatelle|makkaroni|rigatoni/, null, null, "trocken", 100, "g", 1, 350],
    [/reis(?!nudel|essig|kuchen)/, "Reis", "Reis", "trocken", 75, "g", 1, 350],
    [/couscous|bulgur|quinoa/, null, null, "trocken", 70, "g", 1, 350],
    [/gnocchi/, "Gnocchi", "Gnocchi", "kuehl", 200, "g", 1, 150],
    [/hähnchen|hühnchen|huhn|geflügel|pute/, "Hähnchenbrust", "Hähnchenbrust", "fleisch", 150, "g", 1, 110],
    [/hackfleisch|\bhack\b|rinderhack/, "Hackfleisch", "Hackfleisch", "fleisch", 125, "g", 1, 250],
    [/rind(?!e)|steak/, "Rindfleisch", "Rindfleisch", "fleisch", 150, "g", 1, 190],
    [/schwein/, "Schweinefleisch", "Schweinefleisch", "fleisch", 150, "g", 1, 200],
    [/speck|bacon|pancetta|guanciale/, "Speck", "Speck", "fleisch", 40, "g", 1, 450],
    [/schinken/, "Schinken", "Schinken", "fleisch", 40, "g", 1, 120],
    [/würstchen|wurst|salami|chorizo/, null, null, "fleisch", 60, "g", 1, 300],
    [/thunfisch/, "Thunfisch (Dose)", "Thunfisch (Dose)", "trocken", 0.5, "Dose", 150, 120],
    [/lachs/, "Lachs", "Lachs", "fleisch", 125, "g", 1, 200],
    [/garnele|shrimp/, "Garnelen", "Garnelen", "tk", 100, "g", 1, 90],
    [/fisch/, "Fischfilet", "Fischfilet", "tk", 150, "g", 1, 100],
    [new RegExp("(?:^|[^a-zäöüß])eier?" + B), "Ei", "Eier", "kuehl", 1, "Stück", 60, 155],
    [/milch(?!reis)/, "Milch", "Milch", "kuehl", 100, "ml", 1, 64],
    [/sahne/, "Sahne", "Sahne", "kuehl", 50, "ml", 1, 300],
    [/butter/, "Butter", "Butter", "kuehl", 15, "g", 1, 740],
    [/joghurt/, "Joghurt", "Joghurt", "kuehl", 75, "g", 1, 70],
    [/quark/, "Quark", "Quark", "kuehl", 80, "g", 1, 70],
    [/mozzarella/, "Mozzarella", "Mozzarella", "kuehl", 60, "g", 1, 250],
    [/parmesan|pecorino/, null, null, "kuehl", 15, "g", 1, 400],
    [/feta|hirtenkäse/, "Feta", "Feta", "kuehl", 40, "g", 1, 260],
    [/käse/, "geriebener Käse", "geriebener Käse", "kuehl", 30, "g", 1, 380],
    [/tofu/, "Tofu", "Tofu", "kuehl", 125, "g", 1, 120],
    [/tortilla|wraps?/, "Tortillas", "Tortillas", "brot", 2, "Stück", 40, 300],
    [/brötchen/, "Brötchen", "Brötchen", "brot", 1, "Stück", 60, 270],
    [/toast|brot|baguette/, "Brot", "Brot", "brot", 2, "Scheibe", 40, 260],
    [/haferflocken/, "Haferflocken", "Haferflocken", "backen", 50, "g", 1, 370],
    [/mehl/, "Mehl", "Mehl", "backen", 60, "g", 1, 350],
    [/zucker/, "Zucker", "Zucker", "backen", 20, "g", 1, 400],
    [/backpulver/, "Backpulver", "Backpulver", "backen", 0.33, "TL", 4, 0],
    [/schokolade|kakao/, null, null, "backen", 30, "g", 1, 540],
    [/honig/, "Honig", "Honig", "backen", 1, "TL", 7, 300],
    [/mandel|nüsse|nuss/, null, null, "backen", 20, "g", 1, 600],
    [/zimt/, "Zimt", "Zimt", "backen", 0.25, "TL", 2, 250],
    [/vanille/, "Vanillezucker", "Vanillezucker", "backen", 0.33, "Stück", 8, 400],
    [new RegExp("(oliven|raps|sonnenblumen|sesam)?öl" + B), "Öl", "Öl", "gewuerz", 1, "EL", 10, 900],
    [/sojasauce|sojasoße/, "Sojasauce", "Sojasauce", "gewuerz", 1, "EL", 15, 60],
    [/brühe|fond/, "Gemüsebrühe", "Gemüsebrühe", "gewuerz", 150, "ml", 1, 5],
    [/senf/, "Senf", "Senf", "gewuerz", 1, "TL", 5, 100],
    [/essig/, "Essig", "Essig", "gewuerz", 1, "TL", 5, 20],
    [/pesto/, "Pesto", "Pesto", "gewuerz", 1, "EL", 15, 450],
    [/curry/, "Currypulver", "Currypulver", "gewuerz", 0.5, "TL", 2, 300],
    [/kreuzkümmel|cumin/, "Kreuzkümmel", "Kreuzkümmel", "gewuerz", 0.33, "TL", 2, 370],
    [/salz/, "Salz", "Salz", "gewuerz", 0.33, "Prise", 0.5, 0],
    [/pfeffer/, "Pfeffer", "Pfeffer", "gewuerz", 0.33, "Prise", 0.5, 0],
  ];
  const ZAHL = (v) => { const g = Math.floor(v), r = Math.round((v - g) * 10) / 10; return r === 0.5 ? (g || "") + "½" : String(Math.round(v * 10) / 10).replace(".", ","); };
  const gross = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  // Menge für die Einkaufsliste: z. B. 1,5 Stück Zwiebel -> "ca. 1½" + "Zwiebeln"
  function mengeText(n, einheit, sg, pl) {
    if (einheit === "g" || einheit === "ml") {
      if (n >= 1000) return ["ca. " + ZAHL(Math.round(n / 100) / 10) + (einheit === "g" ? " kg" : " l"), pl];
      return ["ca. " + (n >= 50 ? Math.round(n / 10) * 10 : Math.max(5, Math.round(n / 5) * 5)) + " " + einheit, pl];
    }
    if (einheit === "EL" || einheit === "TL") return ["ca. " + ZAHL(Math.max(0.5, Math.round(n * 2) / 2)) + " " + einheit, pl];
    if (einheit === "Prise") return ["1 Prise", pl];
    const stk = Math.max(einheit === "Dose" ? 0.5 : 1, Math.round(n * 2) / 2);
    const wort = { Dose: stk > 1 ? "Dosen" : "Dose", Bund: "Bund", Scheibe: stk > 1 ? "Scheiben" : "Scheibe" }[einheit];
    return ["ca. " + ZAHL(stk) + (wort ? " " + wort : ""), stk > 1 ? pl : sg];
  }
  // Was eine Mengenangabe ungefähr in Gramm wiegt
  function gramm(zahl, einheit, t) {
    const u = (einheit || "").toLowerCase().replace(/\.$/, "");
    const proStk = t ? (t[5] === "g" || t[5] === "ml" ? 100 : t[6]) : 100;
    const tab = { g: 1, kg: 1000, ml: 1, l: 1000, el: t && t[5] === "EL" ? t[6] : 12, esslöffel: 12, tl: t && t[5] === "TL" ? t[6] : 5, teelöffel: 5,
      prise: 0.5, prisen: 0.5, dose: t && t[5] === "Dose" ? t[6] : 400, dosen: t && t[5] === "Dose" ? t[6] : 400, packung: 250, packungen: 250, pck: 250,
      becher: 200, bund: t && t[5] === "Bund" ? t[6] : 40, zehe: 5, zehen: 5, scheibe: t && t[5] === "Scheibe" ? t[6] : 30, scheiben: t && t[5] === "Scheibe" ? t[6] : 30,
      tasse: 150, tassen: 150, handvoll: 30, cm: 5, glas: 300, gläser: 300 };
    return zahl * (tab[u] ?? proStk);
  }
  const zahlLesen = (s) => { const m = String(s).match(/(\d+(?:[.,]\d+)?)\s*([½¼¾])?|([½¼¾])/); if (!m) return null; const fr = { "½": 0.5, "¼": 0.25, "¾": 0.75 }; return m[3] ? fr[m[3]] : parseFloat(m[1].replace(",", ".")) + (m[2] ? fr[m[2]] : 0); };
  const finde = (text) => TAB.find((t) => t[0].test(text.toLowerCase()));

  // Erstellt aus eigener Liste + Schritten die Einkaufsliste und schätzt kcal pro Portion
  function schaetzen(zutatenText, schritteText, basis) {
    const eigene = zutaten(zutatenText);
    const liste = [];
    let kcal = 0, bekannt = 0;
    // 1) Deine eigenen Zeilen: Menge behalten, fehlende Menge schätzen
    for (const [b, menge, name] of eigene) {
      const t = finde(name);
      if (!menge && t) {
        const [m] = mengeText(t[4] * basis, t[5], name, name);
        liste.push([t[3], m, name]); // dein eigener Name bleibt stehen
        kcal += t[4] * basis * (t[5] === "g" || t[5] === "ml" ? 1 : t[6]) * t[7] / 100; bekannt++;
      } else {
        liste.push([t && b === "sonst" ? t[3] : b, menge, name]);
        const z = zahlLesen(menge);
        if (t && z != null) { kcal += gramm(z, (menge.match(/[a-zäöüß.]+$/i) || [""])[0], t) * t[7] / 100; bekannt++; }
      }
    }
    // 2) Zutaten, die nur in den Schritten vorkommen, ergänzen
    let text = " " + String(schritteText || "").toLowerCase() + " ";
    for (const n of eigene.map((x) => x[2].toLowerCase())) { const t = finde(n); if (t) text = text.replace(new RegExp(t[0].source, "g"), " "); }
    for (const t of TAB) {
      const m = text.match(t[0]);
      if (!m) continue;
      const wort = m[0].replace(/^[^a-zäöüß]+/, "");
      const start = m.index + (m[0].length - wort.length);
      // Steht eine Menge direkt davor? (z. B. "200 g Linsen") – aber nicht "2 Minuten Zwiebeln"
      const davor = text.slice(Math.max(0, start - 30), start);
      let mm = davor.match(/(\d+(?:[.,]\d+)?|[½¼¾])\s*(g|kg|ml|l|el|tl|esslöffel|teelöffel|dosen?|bund|prisen?|scheiben?)?\.?\s+(?:[a-zäöüß-]+\s+)?$/);
      if (mm && /minut|sekund|stund|grad|°|portion|stufe/.test(mm[0])) mm = null;
      const sg = t[1] || gross(wort), pl = t[2] || gross(wort);
      if (mm) {
        const z = zahlLesen(mm[1]), e = mm[2] || "";
        const einheit = { el: "EL", tl: "TL", esslöffel: "EL", teelöffel: "TL" }[e] || e;
        liste.push([t[3], (mm[1] + (einheit ? " " + einheit : "")).trim(), !einheit && z > 1 ? pl : sg]);
        kcal += gramm(z, e, t) * t[7] / 100;
      } else {
        const [menge, name] = mengeText(t[4] * basis, t[5], sg, pl);
        liste.push([t[3], menge, name]);
        kcal += t[4] * basis * (t[5] === "g" || t[5] === "ml" ? 1 : t[6]) * t[7] / 100;
      }
      bekannt++;
      text = text.replace(new RegExp(t[0].source, "g"), " ");
    }
    return { liste, kcal: bekannt ? Math.round(kcal / basis / 10) * 10 : null };
  }

  /* ---------- Rezepte ---------- */
  const PLATZHALTER = { t: "plate", food: "#ead08e", top: [["herbs", 4], ["dots", "#c98a3f", 10, 1.6]] };
  // Gespeicherte Rohdaten -> Rezept im selben Format wie die mitgelieferten
  // Eingetippter Text wird entschärft, damit er nie als HTML-Code wirkt
  const h = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  /* ---------- Links (z. B. woher die Inspiration kommt) ---------- */
  // Findet Links auch in eingefügtem Text („Schau dir das an! https://vm.tiktok.com/…“)
  function linksAus(text) {
    const treffer = String(text || "").match(/(?:https?:\/\/|www\.)[^\s<>"']+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|de|at|ch|it|fr|net|org|be|eu|io|co|app|me)\/[^\s<>"']*/gi) || [];
    const out = [];
    for (let u of treffer) {
      u = u.replace(/[.,;:!?)\]]+$/, "");
      if (!/^https?:\/\//i.test(u)) u = "https://" + u;
      try { const url = new URL(u); if (/^https?:$/.test(url.protocol) && !out.includes(url.href)) out.push(url.href); } catch { /* kein gültiger Link */ }
    }
    return out.slice(0, 5);
  }
  const APPS = [[/tiktok/, "TikTok"], [/instagram|instagr\.am/, "Instagram"], [/youtube|youtu\.be/, "YouTube"], [/pinterest|pin\.it/, "Pinterest"], [/facebook|fb\.watch/, "Facebook"], [/chefkoch/, "Chefkoch"]];
  function linkName(href) {
    const host = new URL(href).hostname.replace(/^www\./, "");
    return (APPS.find(([re]) => re.test(host)) || [null, host])[1];
  }

  function alsRezept(e) {
    const basis = e.basis || 3;
    const grob = schaetzen(e.zutatenText, e.schritteText, basis);
    return {
      id: e.id, eigen: true, geteilt: !!e.geteilt, entwurf: !!e.entwurf, land: "eigen", typ: e.typ || "",
      naehr: { protein: e.protein ?? null, kh: e.kh ?? null, zucker: e.zucker ?? null, fett: e.fett ?? null },
      name: h(e.name || "Rezept ohne Namen"), kurz: h(e.kurz || ""), zeit: e.zeit ?? null, kcal: e.kcal ?? null,
      kcalCa: e.kcal == null ? grob.kcal : null,
      links: linksAus((e.links || []).join(" ")).map((u) => ({ url: h(u), name: h(linkName(u)) })),
      basis, laeden: e.laeden || [], bild: typeof e.bild === "string" && e.bild.startsWith("data:image/") ? e.bild : null,
      z: grob.liste.map(([b, m, n]) => [b, h(m), h(n)]),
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
      m.querySelector('[data-a="0"]').hidden = !nein;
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
      m.querySelector(nein ? '[data-a="0"]' : '[data-a="1"]').focus();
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

        <label class="ed-label" for="ed-links">Links <span class="ed-opt">optional</span></label>
        <textarea class="ed-field ed-area ed-links" id="ed-links" rows="2" placeholder="z. B. das TikTok-Video, von dem die Idee kommt">${esc((roh.links || []).join("\n"))}</textarea>
        <p class="ed-tip">Füge einen oder mehrere Links ein (einer pro Zeile). Sie stehen dann unter dem Namen und öffnen sich mit einem Tipp – TikTok- oder Instagram-Links direkt in der App.</p>

        <span class="ed-label" id="ed-typ-label">Kategorie</span>
        <div class="seg ed-seg" id="ed-typ" role="group" aria-labelledby="ed-typ-label">
          ${Object.entries(TYPEN).map(([k, n]) => `<button type="button" data-typ="${k}" aria-pressed="${roh.typ === k}">${n}</button>`).join("")}
        </div>

        <div class="ed-row">
          <div><label class="ed-label" for="ed-zeit">Zeit (Min.)</label><input class="ed-field" id="ed-zeit" type="number" inputmode="numeric" min="1" max="600" value="${roh.zeit ?? ""}"></div>
          <div><label class="ed-label" for="ed-kcal">kcal / Portion</label><input class="ed-field" id="ed-kcal" type="number" inputmode="numeric" min="0" max="5000" placeholder="wird geschätzt" value="${roh.kcal ?? ""}"></div>
          <div><label class="ed-label" for="ed-basis">Portionen</label><input class="ed-field" id="ed-basis" type="number" inputmode="numeric" min="1" max="12" value="${roh.basis || 3}"></div>
        </div>

        <span class="ed-label">Nährwerte pro Portion <span class="ed-opt">optional</span></span>
        <div class="ed-row ed-row4">
          <div><label class="ed-sub" for="ed-protein">Eiweiß (g)</label><input class="ed-field" id="ed-protein" type="text" inputmode="decimal" autocomplete="off" value="${roh.protein ?? ""}"></div>
          <div><label class="ed-sub" for="ed-kh">Kohlenhydrate (g)</label><input class="ed-field" id="ed-kh" type="text" inputmode="decimal" autocomplete="off" value="${roh.kh ?? ""}"></div>
          <div><label class="ed-sub" for="ed-zucker">davon Zucker (g)</label><input class="ed-field" id="ed-zucker" type="text" inputmode="decimal" autocomplete="off" value="${roh.zucker ?? ""}"></div>
          <div><label class="ed-sub" for="ed-fett">Fett (g)</label><input class="ed-field" id="ed-fett" type="text" inputmode="decimal" autocomplete="off" value="${roh.fett ?? ""}"></div>
        </div>

        <label class="ed-label" for="ed-zutaten">Einkaufsliste <span class="ed-opt">optional</span></label>
        <textarea class="ed-field ed-area" id="ed-zutaten" rows="6" placeholder="Eine Zutat pro Zeile, z. B.&#10;200 g Rote Linsen&#10;1 Dose Kokosmilch&#10;2 Zwiebeln">${esc(roh.zutatenText)}</textarea>
        <p class="ed-tip">Du musst hier nichts eintragen: Die Einkaufsliste wird automatisch aus deinen Schritten erstellt. Fehlende Mengen werden mit „ca.“ geschätzt.</p>

        <span class="ed-label">Schritte</span>
        <ol class="ed-steps" id="ed-steps"></ol>
        <button class="ed-add-step" type="button" id="ed-add-step"><span aria-hidden="true">${ICON_PLUS}</span> Schritt hinzufügen</button>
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
        : `<span class="ed-plus">${ICON_PLUS}</span><span>Foto hinzufügen (optional)</span>`;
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
      roh.links = linksAus($d("#ed-links").value);
      roh.zeit = zahlOder($d("#ed-zeit").value, 1, 600);
      roh.kcal = zahlOder($d("#ed-kcal").value, 0, 5000);
      roh.basis = zahlOder($d("#ed-basis").value, 1, 12) || 3;
      const gramm = (sel, max) => { const v = $d(sel).value.replace(",", "."); const n = Math.round(Number(v) * 10) / 10; return v !== "" && Number.isFinite(n) && n >= 0 && n <= max ? n : null; };
      roh.protein = gramm("#ed-protein", 500); roh.kh = gramm("#ed-kh", 1000); roh.zucker = gramm("#ed-zucker", 1000); roh.fett = gramm("#ed-fett", 500);
      roh.zutatenText = $d("#ed-zutaten").value.trim();
      // Jedes Feld ist ein Schritt (Zeilenumbrüche innerhalb eines Feldes werden zu Leerzeichen)
      roh.schritteText = [...stepsBox.querySelectorAll("textarea")].map((t) => t.value.replace(/\s*\n+\s*/g, " ").trim()).filter(Boolean).join("\n");
    };
    // Ohne Namen heißt ein Rezept „Rezept 1“, „Rezept 2“, … (fortlaufend)
    const naechsterName = () => {
      const nummern = laden().filter((x) => x.id !== roh.id).map((x) => (String(x.name || "").match(/^Rezept (\d+)$/) || [])[1]).filter(Boolean).map(Number);
      return "Rezept " + (Math.max(0, ...nummern) + 1);
    };
    const ablegen = (entwurf) => {
      roh.entwurf = entwurf;
      if (!roh.name) roh.name = naechsterName();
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
      // Keine Pflichtfelder: Unvollständiges wird einfach gespeichert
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

  /* ---------- Teilen per Link (z. B. WhatsApp) ----------
     Das Rezept steckt im Link hinter „#teilen=“. Dieser Teil der Adresse wird nie an einen
     Server geschickt – das Rezept geht nur an die Person, die den Link bekommt.
     Aufbau: 2.<Länge>.<Rezepttext>.<Länge>.<Foto>.0
     Text und Foto sind getrennt und tragen ihre Länge mit: Schneidet eine App den langen
     Link ab, kommt das Rezept trotzdem an (dann nur ohne Foto). Ohne Packen, damit es in
     jedem Handy-Browser klappt (ältere Samsung-Browser können das Entpacken nicht). */
  const FELDER = ["name", "kurz", "zeit", "kcal", "basis", "protein", "kh", "zucker", "fett", "zutatenText", "schritteText", "typ", "laeden", "links"];
  const b64 = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const packen = async (text, packer) => new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(packer)).arrayBuffer());
  const fehler = (art) => Object.assign(new Error(art), { art });

  // Foto für den Link stark verkleinern, damit der Link nicht zu lang wird
  async function fotoFuerLink(dataUrl) {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    for (const [max, q] of [[380, 0.55], [320, 0.5], [260, 0.45], [200, 0.4]]) {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const url = c.toDataURL("image/jpeg", q);
      if (url.startsWith("data:image/jpeg;base64,") && url.length <= 16000) return url.slice(23).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    }
    return null;
  }

  async function teilenLink(id) {
    const e = laden().find((x) => x.id === id);
    if (!e) return null;
    const daten = {};
    for (const k of FELDER) if (e[k] != null && e[k] !== "" && !(Array.isArray(e[k]) && !e[k].length)) daten[k] = e[k];
    const text = b64(new TextEncoder().encode(JSON.stringify(daten)));
    const foto = e.bild ? await fotoFuerLink(e.bild).catch(() => null) : null;
    const code = ["2", text.length, text, ...(foto ? [foto.length, foto] : []), "0"].join(".");
    return location.origin + location.pathname + "#teilen=" + code;
  }

  // Link auslesen -> { roh, foto, fotoFehlt }
  async function auslesen(code) {
    if (code.startsWith("2.")) {
      const [, tLen, text, fLen, foto] = code.split(".");
      if (!text || text.length !== Number(tLen)) throw fehler("abgeschnitten");
      const roh = JSON.parse(new TextDecoder().decode(unb64(text)));
      const fotoOk = foto && fLen !== "0" && foto.length === Number(fLen);
      return { roh, schluessel: text, foto: fotoOk ? "data:image/jpeg;base64," + foto.replace(/-/g, "+").replace(/_/g, "/") : null, fotoFehlt: !!fLen && fLen !== "0" && !fotoOk };
    }
    // Links aus der ersten Version (gepackt)
    let bytes;
    try { bytes = unb64(code.slice(1)); } catch { throw fehler("abgeschnitten"); }
    let text;
    if (code[0] === "z") {
      if (typeof DecompressionStream !== "function") throw fehler("alt");
      try { text = new TextDecoder().decode(await packen(bytes, new DecompressionStream("deflate-raw"))); } catch { throw fehler(code.length > 3000 ? "abgeschnitten" : "alt"); }
    } else text = new TextDecoder().decode(bytes);
    const roh = JSON.parse(text);
    return { roh, schluessel: code, foto: roh.bild, fotoFehlt: false };
  }

  // Link öffnen: Rezept prüfen, unter „Meine Rezepte“ ablegen
  async function empfangen(code) {
    const { roh, schluessel, foto, fotoFehlt } = await auslesen(code).catch((e) => { throw e.art ? e : fehler("kaputt"); });
    if (!roh || typeof roh !== "object") throw fehler("kaputt");
    const daten = {};
    const zahl = (v, max) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? v : null);
    for (const k of ["name", "kurz", "zutatenText", "schritteText", "typ"]) if (typeof roh[k] === "string") daten[k] = roh[k].slice(0, 20000);
    for (const [k, max] of [["zeit", 600], ["kcal", 5000], ["basis", 12], ["protein", 500], ["kh", 1000], ["zucker", 1000], ["fett", 500]]) { const v = zahl(roh[k], max); if (v != null) daten[k] = v; }
    if (Array.isArray(roh.links)) daten.links = linksAus(roh.links.filter((x) => typeof x === "string").join(" "));
    if (Array.isArray(roh.laeden)) daten.laeden = roh.laeden.filter((x) => typeof x === "string" && x.length < 30).slice(0, 10);
    if (typeof foto === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(foto)) daten.bild = foto;
    if (!daten.name && !daten.zutatenText && !daten.schritteText) throw fehler("kaputt");
    // Gleiches Rezept = gleiche ID: zweimal öffnen legt es nicht doppelt an
    let hash = 0;
    for (let i = 0; i < schluessel.length; i++) hash = (hash * 31 + schluessel.charCodeAt(i)) | 0;
    const id = "g" + (hash >>> 0).toString(36);
    const alt = laden().find((x) => x.id === id);
    if (!alt) {
      if (!speichern({ ...daten, id, geteilt: true })) throw fehler("voll");
    } else if (daten.bild && !alt.bild) speichern({ ...alt, bild: daten.bild }); // Foto nachliefern
    return { id, fotoFehlt: fotoFehlt && !alt?.bild };
  }

  return { liste, get, renderEditor, fragen, schaetzen, teilenLink, empfangen };
})();
