/* ===================================================================
   booster.js – optionale Kalorien-Booster für jedes Rezept
   Aufbau: [Schritt-Nummer (ab 0), Name, kcal pro Portion, Satz im Rezept,
            Laden-Bereich, Menge, Zutat für die Einkaufsliste]
   Mengen gelten für 3 Portionen und werden mit umgerechnet.
   =================================================================== */

const BOOSTER = {
  cornetti: [
    [5, "Schlagsahne", 100, "Schlage zusätzlich **100 ml Sahne** steif und hebe sie unter die Creme.", "kuehl", "100 ml", "Sahne"],
    [7, "Weiße Schokolade", 110, "Schmelze **60 g weiße Schokolade** und träufle sie über die Cornetti.", "backen", "60 g", "weiße Schokolade"],
  ],
  carbonara: [
    [4, "Butter", 70, "Gib zusätzlich **30 g Butter** zum Guanciale in die Pfanne.", "kuehl", "30 g", "Butter"],
    [7, "Extra Pecorino", 70, "Reibe zusätzlich **50 g Pecorino** über jede Portion.", "kuehl", "50 g", "Pecorino Romano"],
  ],
  gnocchi: [
    [6, "Burrata", 110, "Lege nach dem Backen **1 Burrata** in die Mitte und reiße sie auf.", "kuehl", "1", "Burrata"],
    [7, "Olivenöl", 120, "Träufle zusätzlich **3 Esslöffel Olivenöl** darüber.", "gewuerz", "3 EL", "gutes Olivenöl"],
  ],
  tiramisu: [
    [3, "Schlagsahne", 100, "Schlage zusätzlich **100 ml Sahne** steif und rühre sie unter die Creme.", "kuehl", "100 ml", "Sahne"],
    [7, "Schokoraspel", 90, "Streue zusätzlich **50 g Schokoraspel** über den Kakao.", "backen", "50 g", "Schokoraspel"],
  ],
  croque: [
    [4, "Butter außen", 70, "Bestreiche die Toastscheiben außen zusätzlich mit **30 g weicher Butter**.", "kuehl", "30 g", "Butter"],
    [5, "Extra Käse", 80, "Streue zusätzlich **60 g Gruyère** obendrauf.", "kuehl", "60 g", "geriebener Gruyère"],
  ],
  tartiflette: [
    [2, "Mehr Speck", 130, "Brate zusätzlich **100 g Speckwürfel** mit.", "fleisch", "100 g", "Speckwürfel"],
    [5, "Sahne", 100, "Gieße zusätzlich **100 ml Sahne** über die Kartoffeln.", "kuehl", "100 ml", "Sahne"],
  ],
  poulet: [
    [5, "Sahne", 100, "Rühre zusätzlich **100 ml Sahne** in die Soße.", "kuehl", "100 ml", "Sahne"],
    [7, "Salzbutter", 120, "Bestreiche das warme Baguette mit **50 g gesalzener Butter**.", "kuehl", "50 g", "gesalzene Butter"],
  ],
  suzette: [
    [4, "Mandeln", 60, "Streue zusätzlich **30 g Mandelblättchen** in die Butter.", "backen", "30 g", "Mandelblättchen"],
    [7, "Schlagsahne", 150, "Gib auf jede Portion einen Klecks Sahne – insgesamt **150 ml geschlagene Sahne**.", "kuehl", "150 ml", "Sahne"],
  ],
  rava: [
    [4, "Cashewkerne", 95, "Streue zusätzlich **50 g Cashewkerne** darüber.", "backen", "50 g", "Cashewkerne"],
    [6, "Kondensmilch", 70, "Träufle zusätzlich **3 Esslöffel gezuckerte Kondensmilch** über den warmen Kuchen.", "backen", "3 EL", "gezuckerte Kondensmilch"],
  ],
  butterchicken: [
    [6, "Mehr Sahne", 100, "Rühre zusätzlich **100 ml Sahne** ein.", "kuehl", "100 ml", "Sahne"],
    [7, "Naanbrot", 260, "Serviere zusätzlich **3 Naanbrote** dazu (kurz im Toaster aufwärmen).", "brot", "3", "Naanbrote"],
    [7, "Cashewkerne", 95, "Streue **50 g Cashewkerne** über das Butter Chicken.", "backen", "50 g", "Cashewkerne"],
  ],
  keema: [
    [6, "Butter-Naan", 100, "Bestreiche die warmen Naan mit **40 g Butter**.", "kuehl", "40 g", "Butter"],
    [7, "Ghee-Topping", 80, "Träufle zusätzlich **2 Esslöffel geschmolzenes Ghee** über das Keema.", "kuehl", "2 EL", "Ghee"],
  ],
  kheer: [
    [3, "Sahne", 100, "Rühre zusätzlich **100 ml Sahne** ein.", "kuehl", "100 ml", "Sahne"],
    [4, "Cashewkerne", 75, "Röste zusätzlich **40 g Cashewkerne** mit.", "backen", "40 g", "Cashewkerne"],
  ],
  tamagosando: [
    [3, "Frischkäse", 40, "Rühre zusätzlich **50 g Frischkäse** unter den Eiersalat.", "kuehl", "50 g", "Frischkäse"],
    [5, "Avocado", 80, "Lege zusätzlich **1 Avocado** in Scheiben auf den Eiersalat.", "obst", "1", "reife Avocado"],
  ],
  katsu: [
    [3, "Butter", 50, "Rühre zusätzlich **20 g Butter** in die Currysoße.", "kuehl", "20 g", "Butter"],
    [8, "Spiegelei", 90, "Brate zusätzlich **3 Spiegeleier** und lege je eins auf eine Portion.", "kuehl", "3", "Eier"],
  ],
  yakiudon: [
    [6, "Butter", 70, "Gib zusätzlich **30 g Butter** dazu – das macht die Nudeln glänzend.", "kuehl", "30 g", "Butter"],
    [7, "Kewpie-Mayo", 100, "Spritze zusätzlich **3 Esslöffel Kewpie-Mayonnaise** in Streifen darüber.", "asia", "3 EL", "Kewpie-Mayonnaise"],
  ],
  dorayaki: [
    [5, "Erdnussmus", 95, "Streiche zusätzlich **3 Esslöffel Erdnussmus** auf den Anko.", "asia", "3 EL", "Erdnussmus"],
    [5, "Schlagsahne", 100, "Gib zusätzlich **100 ml geschlagene Sahne** zum Anko.", "kuehl", "100 ml", "Sahne"],
  ],
  chilaquiles: [
    [3, "Käse", 110, "Streue zusätzlich **100 g geriebenen Käse** auf die heißen Chips.", "kuehl", "100 g", "geriebener Käse"],
    [4, "Extra Avocado", 80, "Schneide zusätzlich **1 Avocado** dazu.", "obst", "1", "reife Avocado"],
  ],
  pastor: [
    [6, "Guacamole", 80, "Gib zusätzlich **150 g Guacamole** auf die Tacos.", "kuehl", "150 g", "Guacamole"],
    [6, "Saure Sahne", 60, "Gib zusätzlich **150 g saure Sahne** dazu.", "kuehl", "150 g", "saure Sahne"],
  ],
  enchiladas: [
    [6, "Extra Käse", 110, "Streue zusätzlich **100 g geriebenen Käse** darüber.", "kuehl", "100 g", "geriebener Käse"],
    [7, "Avocado", 80, "Serviere zusätzlich **1 Avocado** in Würfeln dazu.", "obst", "1", "reife Avocado"],
  ],
  churros: [
    [7, "Erdnussmus", 65, "Rühre zusätzlich **2 Esslöffel Erdnussmus** in den Schoko-Dip.", "backen", "2 EL", "Erdnussmus"],
    [7, "Karamellcreme", 160, "Stelle zusätzlich **150 g Karamellcreme (Dulce de Leche)** zum Dippen dazu.", "backen", "150 g", "Karamellcreme (Dulce de Leche)"],
  ],
  gyeranppang: [
    [3, "Schinken", 30, "Lege zusätzlich **3 Scheiben Kochschinken** in Stücken in die Mulden.", "fleisch", "3 Scheiben", "Kochschinken"],
    [4, "Cheddar", 65, "Streue zusätzlich **50 g geriebenen Cheddar** auf die Eier.", "kuehl", "50 g", "geriebener Cheddar"],
  ],
  kimchirice: [
    [5, "Butter", 70, "Gib zusätzlich **30 g Butter** zum Reis.", "kuehl", "30 g", "Butter"],
    [7, "Käsescheiben", 70, "Lege zusätzlich **3 Scheiben Cheddar** auf den heißen Reis, damit sie schmelzen.", "kuehl", "3 Scheiben", "Cheddar"],
  ],
  rabokki: [
    [6, "Käsescheiben", 70, "Lege zusätzlich **3 Scheiben Cheddar** obenauf.", "kuehl", "3 Scheiben", "Cheddar"],
    [6, "Sesamöl", 40, "Träufle zusätzlich **1 Esslöffel Sesamöl** darüber.", "asia", "1 EL", "Sesamöl"],
  ],
  hotteok: [
    [2, "Erdnussmus", 65, "Rühre zusätzlich **2 Esslöffel Erdnussmus** in die Füllung.", "asia", "2 EL", "Erdnussmus"],
    [6, "Vanilleeis", 130, "Serviere zusätzlich **300 ml Vanilleeis** dazu.", "tk", "300 ml", "Vanilleeis"],
  ],
};
