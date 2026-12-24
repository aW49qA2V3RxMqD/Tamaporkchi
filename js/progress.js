// Ranks, daily demands, trophies and theme unlocks. Rules only, like core.js.
// Progress belongs to the player, not the pig: it survives a pig's death.
(function (root) {
  "use strict";

  // Rank titles from M5PORKCHOP, one per level.
  var TITLES = ("BACON N00B|0INK Z3R0|SCRIP7 H4M|P1N6 P1GL3T|NMAP NIBBL3|PR0B3 P0RK|CH4N CH0P|" +
    "B34C0N B0AR|SS1D SN0UT|P4CK3T PR0D|4SS0C SW1N3|EAP0L E4T3R|PMK1D P1CK3R|R5N R4Z0R|" +
    "C4PTUR3 C00K|D34UTH DU3L|0FFCH4N 0PS|M1TM MUDP1G|1NJ3CT J0K3|5P00F CH3F|SAE S1ZZL3|" +
    "PMF SH13LD|TR4NS1T TR0T|6GHZ GR1NT|0WE 0NK|C3RT CH0MP|EAP-TLS TUSK|R4D10 R4NG3R|" +
    "R04M M4ST3R|EHT BR15TL3|FR4G 4TT4CK|KR4CK CRU5H|DR4G0NBL00D|C0R3DUMP P1G|R00TK1T R1ND|" +
    "PHR4CK P1G|2600 B0AR|BLU3B0X H4M|C0NS0L3 C0W|0xDE4D B4C0N|SPRAWL PR0XY|N3UR0 N0S3|" +
    "ICEBR34K B0AR|D3CK D1V3R|C0RP N3TW0RK|K3RN3L H0G|SYSC4LL SW1N|NULL M4TR1X|R00T 0F R00T|" +
    "B4C0NM4NC3R").split("|");
  // Class names, one per five levels.
  var CLASSES = ["SH0AT", "SN1FF3R", "PR0B3R", "PWN3R", "H4ND5H4K3R", "M1TM B0AR", "R00T BR1STL3",
    "PMF W4RD3N", "MLO L3G3ND", "B4C0NM4NC3R"];
  var MAX_LEVEL = TITLES.length;

  // Level needed for each theme, in the order of THEMES in game.js.
  var THEME_LEVEL = [1, 1, 3, 4, 2, 5, 1, 12, 1, 6, 7, 8, 10, 15, 20, 25];

  function xpFor(level) { return 15 * level * (level - 1); }
  function level(g) {
    var l = 1;
    while (l < MAX_LEVEL && g.xp >= xpFor(l + 1)) l++;
    return l;
  }

  // --- daily demands: [id, text, goal, how far along] ---------------------------
  function f(key) { return function (t) { return t[key]; }; }
  var DEMANDS = [
    [ // gentle
      ["feed2", "feed pig 2 times", 2, f("feed")],
      ["pet10", "pet pig 10 times", 10, f("pet")],
      ["wash1", "give pig a bath", 1, f("wash")],
      ["game1", "play any game", 1, f("games")],
      ["scoop1", "scoop a poop", 1, f("scoop")]
    ],
    [ // firm
      ["hunt12", "score 12 in a truffle hunt", 12, f("hunt")],
      ["games3", "play 3 games", 3, f("games")],
      ["foods3", "feed pig 3 different foods", 3, function (t) { return t.foods.length; }],
      ["run300", "run 300m in warhog", 300, f("run")],
      ["spec6", "score 6 in spectrum", 6, f("spec")]
    ],
    [ // unreasonable
      ["hunt25", "score 25 in a truffle hunt", 25, f("hunt")],
      ["run900", "run 900m in warhog", 900, f("run")],
      ["spec14", "score 14 in spectrum", 14, f("spec")],
      ["low85", "get every stat to 85 at once", 85, f("low")]
    ]
  ];
  var DEMAND_XP = [25, 50, 100], DEMAND_TRUFFLES = [1, 3, 6];

  function dayKey(now) {
    var d = new Date(now);
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }
  function demands(g) {
    return DEMANDS.map(function (pool, tier) {
      var h = 7 + tier * 131, s = g.day + "/" + tier;
      for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000003;
      var d = pool[h % pool.length];
      return { id: d[0], text: d[1], goal: d[2], value: Math.min(d[2], Math.floor(d[3](g.today))),
        done: g.today.done.indexOf(d[0]) >= 0, xp: DEMAND_XP[tier], truffles: DEMAND_TRUFFLES[tier] };
    });
  }

  // --- trophies: [id, name, how it was earned, test] ------------------------------
  // e is the event being handled: {type, n, kind, id, hour, storm}
  function is(type) { return function (g, p, e) { return e.type === type; }; }
  function best(kind, n) { return function (g) { return g.best[kind] >= n; }; }
  function total(key, n) { return function (g) { return g.total[key] >= n; }; }
  function lvl(n) { return function (g) { return level(g) >= n; }; }
  var CARE = ["feed", "wash", "scoop", "meds", "pet"];
  function careAt(from, to) {
    return function (g, p, e) { return CARE.indexOf(e.type) >= 0 && e.hour >= from && e.hour < to; };
  }
  var TROPHIES = [
    ["slop", "F1RST SL0P", "fed the pig", is("feed")],
    ["blood", "F1RST BL00D", "played a game", function (g) { return g.today.games > 0; }],
    ["hunt20", "TRUFFL3 SHUFFL3", "scored 20 in a truffle hunt", best("hunt", 20)],
    ["hunt35", "B1G TRUFFL3 N3RGY", "scored 35 in a truffle hunt", best("hunt", 35)],
    ["run500", "W4RDR1V3R", "ran 500m in warhog", best("run", 500)],
    ["run1500", "T0UCH GR4SS", "ran 1500m in warhog", best("run", 1500)],
    ["spec8", "CH4NN3L H0PP3R", "scored 8 in spectrum", best("spec", 8)],
    ["spec20", "S1GN4L N0T N01S3", "scored 20 in spectrum", best("spec", 20)],
    ["pet100", "G00D P1G", "petted the pig 100 times", total("pet", 100)],
    ["wash10", "SQU34KY CL34N", "gave 10 baths", total("wash", 10)],
    ["scoop25", "B4RN J4N1T0R", "scooped 25 poops", total("scoop", 25)],
    ["cake", "L3T 1T 34T C4K3", "served cake", function (g, p, e) { return e.type === "feed" && e.id === "cake"; }],
    ["apples", "4PPL3 F4RM3R", "picked 10 apples", total("apples", 10)],
    ["rich", "TRUFFL3 B4R0N", "held 50 truffles", function (g, p) { return p.truffles >= 50; }],
    ["unit", "4BS0LUT3 UN1T", "raised a 10kg pig", function (g, p) { return p.weight >= 10; }],
    ["zen", "Z3N M4ST3R", "had every stat at 95", function (g) { return g.today.low >= 95; }],
    ["close", "CL0S3 C4LL", "saved a pig with less than 20 health", function (g, p, e) { return e.type === "meds" && e.n < 20; }],
    ["owl", "N1GHT 0WL", "cared for the pig after midnight", careAt(0, 4)],
    ["bird", "34RLY B1RD", "cared for the pig before 7am", careAt(5, 7)],
    ["storm", "ST0RM CH4S3R", "petted the pig in a storm", function (g, p, e) { return e.type === "pet" && e.storm; }],
    ["shoat", "GR0W1N UP", "raised a shoat", function (g, p, e) { return e.stage >= 1; }],
    ["hog", "WH0L3 H0G", "raised a hog", function (g, p, e) { return e.stage >= 2; }],
    ["week", "S3SS10N V3T", "came back on 7 different days", function (g) { return g.days >= 7; }],
    ["month", "0LD F41THFUL", "came back on 30 different days", function (g) { return g.days >= 30; }],
    ["demand", "P1G PL34S3D", "met a demand", total("demands", 1)],
    ["clear", "FULL CL34R", "met all three demands in a day", function (g) { return g.today.done.length >= 3; }],
    ["horse", "H0RS3 = B4RN", "met the horse. or the barn", is("horse")],
    ["party", "P4RTY 4N1M4L", "found the party pig", is("party")],
    ["lv10", "D0UBL3 D1G1TS", "reached level 10", lvl(10)],
    ["lv25", "H4LF M4CH1N3", "reached level 25", lvl(25)],
    ["lv50", "M4X L3V3L", "reached level 50", lvl(50)]
  ];
  var TROPHY_XP = 40;

  // --- state --------------------------------------------------------------------
  function newDay() {
    return { feed: 0, pet: 0, wash: 0, scoop: 0, games: 0, hunt: 0, run: 0, spec: 0, low: 0,
      foods: [], done: [] };
  }
  function create(pet) {
    return { v: 1, xp: 0, day: "", days: 0, ach: [], today: newDay(),
      total: { pet: 0, wash: 0, scoop: 0, apples: 0, demands: 0 },
      best: { hunt: pet ? pet.best : 0, run: 0, spec: 0 } };
  }

  // Accepts anything and returns valid progress; missing progress starts from the pet.
  function sanitize(raw, pet) {
    var g = create(pet);
    if (!raw || typeof raw !== "object" || raw.v !== 1) return g;
    function copy(from, to) {
      Object.keys(to).forEach(function (k) {
        if (typeof to[k] === "number" && from && typeof from[k] === "number" && isFinite(from[k])) {
          to[k] = Math.max(0, Math.min(1e9, from[k]));
        }
      });
    }
    function ids(list, known) {
      return Array.isArray(list) ? known.filter(function (id) { return list.indexOf(id) >= 0; }) : [];
    }
    copy(raw, g); copy(raw.today, g.today); copy(raw.total, g.total); copy(raw.best, g.best);
    g.v = 1;
    if (typeof raw.day === "string") g.day = raw.day.slice(0, 10);
    g.ach = ids(raw.ach, TROPHIES.map(function (t) { return t[0]; }));
    if (raw.today) {
      g.today.foods = ids(raw.today.foods, ["slop", "apple", "truffle", "cake"]);
      g.today.done = ids(raw.today.done, [].concat.apply([], DEMANDS).map(function (d) { return d[0]; }));
    }
    return g;
  }

  // Record something that happened. Returns the news to show, as short texts.
  // e: {type, n, id, kind, hour, storm, stage}
  function event(g, pet, e, now) {
    var news = [], before = level(g), t = g.today, xp = 0, n = e.n || 0;
    var key = dayKey(now);
    if (g.day !== key) {
      g.day = key; g.days++; t = g.today = newDay(); xp += 20;
    }
    switch (e.type) {
      case "feed":
        t.feed++; xp += Math.round(n / 4);
        if (t.foods.indexOf(e.id) < 0) t.foods.push(e.id);
        break;
      case "wash": t.wash++; g.total.wash++; xp += Math.round(n / 5); break;
      case "scoop": t.scoop += n; g.total.scoop += n; xp += 4 * n; break;
      case "meds": xp += 10; break;
      case "pet": t.pet++; g.total.pet++; if (t.pet <= 20) xp += 1; break;
      case "apple": g.total.apples += n; xp += 3 * n; break;
      case "horse": xp += 25; break;
      case "game":
        t[e.kind] = Math.max(t[e.kind], n);
        g.best[e.kind] = Math.max(g.best[e.kind], n);
        if (e.counts) {
          t.games++;
          xp += Math.min(40, 5 + Math.round({ hunt: n, run: n / 40, spec: n * 2 }[e.kind]));
        }
        break;
    }
    t.low = Math.max(t.low, Math.min(pet.food, pet.fun, pet.clean, pet.energy, pet.health));
    g.xp += xp;

    demands(g).forEach(function (d) {
      if (d.done || d.value < d.goal) return;
      t.done.push(d.id); g.total.demands++;
      g.xp += d.xp; pet.truffles += d.truffles;
      news.push("DEMAND MET! +" + d.truffles + " truffle" + (d.truffles > 1 ? "s" : ""));
    });
    TROPHIES.forEach(function (a) {
      if (g.ach.indexOf(a[0]) >= 0 || !a[3](g, pet, e)) return;
      g.ach.push(a[0]); g.xp += TROPHY_XP;
      news.push("TROPHY! " + a[1]);
    });
    var after = level(g), themes = 0;
    if (after > before) {
      pet.truffles += 2 * (after - before);
      THEME_LEVEL.forEach(function (l) { if (l > before && l <= after) themes++; });
      news.unshift("LEVEL " + after + "! " + TITLES[after - 1]);
      if (themes) news.push("NEW THEME IN THE MENU");
    }
    return news;
  }

  root.PorkProgress = {
    MAX_LEVEL: MAX_LEVEL, THEME_LEVEL: THEME_LEVEL, TROPHIES: TROPHIES, DEMANDS: DEMANDS,
    create: create, sanitize: sanitize, event: event, demands: demands, level: level, xpFor: xpFor,
    title: function (g) { return TITLES[level(g) - 1]; },
    className: function (g) { return CLASSES[Math.floor((level(g) - 1) / 5)]; }
  };
})(typeof window !== "undefined" ? window : globalThis);
