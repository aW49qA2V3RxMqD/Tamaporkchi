// Game rules only: no drawing, no page access. Everything here works on a plain
// "pet" object, so it can be saved as JSON and tested on its own.
(function (root) {
  "use strict";

  var MIN = 60 * 1000;
  var DAY = 24 * 60 * MIN;
  var MAX_POOPS = 4;

  // While the game is closed, hidden or left untouched, needs drop slower, health never falls below
  // AWAY_HEALTH_FLOOR, and at most MAX_AWAY is simulated. A pig can only be lost
  // while someone is there to help it.
  var AWAY_RATE = 0.35;
  var AWAY_HEALTH_FLOOR = 15;
  var MAX_AWAY = 7 * DAY;
  var AWAY_AFTER = 3 * MIN;

  var FOODS = {
    slop:    { name: "SLOP",         cost: 0, food: 35, fun: 0,  health: 0, weight: 0.4 },
    apple:   { name: "APPLE",        cost: 1, food: 18, fun: 4,  health: 6, weight: 0.1 },
    truffle: { name: "TRUFFLE",      cost: 2, food: 15, fun: 22, health: 0, weight: 0.2 },
    cake:    { name: "CAKE",         cost: 5, food: 45, fun: 35, health: -3, weight: 1.2 }
  };

  var STAGES = [
    { name: "PIGLET", from: 0,       size: 2 },
    { name: "SHOAT",  from: 1 * DAY, size: 3 },
    { name: "HOG",    from: 3 * DAY, size: 4 }
  ];

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function newPet(name, now) {
    return {
      v: 1, name: cleanName(name), born: now, last: now, alive: true, diedAt: 0,
      food: 70, fun: 70, clean: 90, energy: 85, health: 100,
      weight: 1.5, truffles: 3, poops: 0, sick: false, asleep: false,
      best: 0, games: 0
    };
  }

  function cleanName(name) {
    var s = String(name == null ? "" : name).replace(/\s+/g, " ").trim().slice(0, 12);
    return s || "PORKCHOP";
  }

  // Accepts anything (old saves, hand-edited backups) and returns a valid pet or null.
  function sanitize(raw, now) {
    if (!raw || typeof raw !== "object" || raw.v !== 1) return null;
    var p = newPet(raw.name, now);
    function num(key, lo, hi) {
      if (typeof raw[key] === "number" && isFinite(raw[key])) p[key] = clamp(raw[key], lo, hi);
    }
    ["food", "fun", "clean", "energy", "health"].forEach(function (k) { num(k, 0, 100); });
    num("born", 0, now);
    num("last", p.born, now);          // a clock set back can't produce negative time
    num("diedAt", 0, now);
    num("weight", 0.5, 999);
    num("truffles", 0, 99999);
    num("poops", 0, MAX_POOPS);
    num("best", 0, 99999);
    num("games", 0, 1e9);
    p.truffles = Math.floor(p.truffles);
    p.poops = Math.floor(p.poops);
    p.sick = raw.sick === true;
    p.asleep = raw.asleep === true;
    p.alive = raw.alive !== false;
    return p;
  }

  function age(p, now) { return Math.max(0, (p.alive ? now : p.diedAt) - p.born); }

  function stage(p, now) {
    var a = age(p, now), s = STAGES[0];
    STAGES.forEach(function (x) { if (a >= x.from) s = x; });
    return s;
  }

  // Advance by m minutes (m <= 1). away: nobody was looking after the pig.
  function step(p, m, away, rnd) {
    var r = m * (away ? AWAY_RATE : 1);
    if (p.asleep) {
      p.food -= 0.08 * r;
      p.clean -= 0.04 * r;
      p.energy += 2 * m;               // +1 every 30 seconds, empty to full in 50 minutes
      if (p.energy >= 100) p.asleep = false;
    } else {
      p.food -= 0.21 * r;
      p.fun -= 0.24 * r;
      p.clean -= (0.12 + 0.1 * p.poops) * r;
      p.energy -= 0.1 * r;
      if (p.poops < MAX_POOPS && rnd() < 0.006 * r) p.poops++;
      if (p.energy <= 5) p.asleep = true;
    }
    ["food", "fun", "clean", "energy"].forEach(function (k) { p[k] = clamp(p[k], 0, 100); });

    if (!p.sick) {
      var risk = (p.poops >= 3 ? 0.004 : 0) + (p.clean < 15 ? 0.004 : 0) + (p.food < 5 ? 0.003 : 0);
      if (risk && rnd() < risk * r) p.sick = true;
    }

    var loss = (p.food <= 5 ? 0.18 : 0) + (p.clean <= 5 ? 0.08 : 0) + (p.sick ? 0.15 : 0);
    if (loss) {
      var floor = away ? Math.min(p.health, AWAY_HEALTH_FLOOR) : 0;
      p.health = Math.max(floor, p.health - loss * r);
    } else {
      p.health = Math.min(100, p.health + 0.12 * m);
    }
  }

  // Bring the pet up to date. idle: the page is open but nobody is there. Returns the time that passed while the game was closed (ms).
  function advance(p, now, rnd, idle) {
    rnd = rnd || Math.random;
    var dt = now - p.last;
    if (dt <= 0 || !p.alive) { p.last = now; return 0; }
    var away = dt > AWAY_AFTER;
    var left = Math.min(dt, MAX_AWAY) / MIN;
    while (left > 0 && p.alive) {
      var m = Math.min(1, left);
      step(p, m, away || !!idle, rnd);
      left -= m;
      if (p.health <= 0) { p.alive = false; p.diedAt = now; p.asleep = false; }
    }
    p.last = now;
    return away ? dt : 0;
  }

  // Actions return {ok, msg}. They never touch the page.
  function no(msg) { return { ok: false, msg: msg }; }
  function yes(msg) { return { ok: true, msg: msg }; }

  function feed(p, id) {
    var f = FOODS[id];
    if (!f) return no("that's not food");
    if (p.asleep) return no("zzz... let pig sleep");
    if (p.truffles < f.cost) return no("need more truffles. go hunt");
    if (p.food > 95) return no("pig is stuffed");
    p.truffles -= f.cost;
    p.food = clamp(p.food + f.food, 0, 100);
    p.fun = clamp(p.fun + f.fun, 0, 100);
    p.health = clamp(p.health + f.health, 1, 100);
    p.weight = clamp(p.weight + f.weight, 0.5, 999);
    return yes("nom nom nom");
  }

  function wash(p) {
    if (p.asleep) return no("zzz... let pig sleep");
    if (p.clean > 97) return no("already squeaky clean");
    p.clean = 100;
    return yes("mud life... paused");
  }

  function scoop(p) {
    if (!p.poops) return no("nothing to scoop");
    p.poops = 0;
    p.clean = clamp(p.clean + 8, 0, 100);
    return yes("barn sorted proper");
  }

  function toggleSleep(p) {
    if (p.asleep) {
      p.asleep = false;
      if (p.energy < 40) p.fun = clamp(p.fun - 8, 0, 100);
      return yes(p.energy < 40 ? "oi! was sleepin" : "mornin");
    }
    if (p.energy > 92) return no("not tired mate");
    p.asleep = true;
    return yes("night night");
  }

  function heal(p) {
    if (!p.sick) return no("pig ain't sick");
    p.sick = false;
    p.health = clamp(p.health + 25, 0, 100);
    p.fun = clamp(p.fun - 5, 0, 100);
    return yes("yuck. better tho");
  }

  function pet(p) {
    if (p.asleep) return no("zzz...");
    p.fun = clamp(p.fun + 1.5, 0, 100);
    return yes("oink!");
  }

  function canPlay(p) {
    if (p.asleep) return no("zzz... let pig sleep");
    if (p.sick) return no("too poorly. need meds");
    if (p.energy < 12) return no("knackered. need sleep");
    return yes("");
  }

  function finishGame(p, score) {
    score = Math.max(0, Math.floor(score));
    var won = Math.floor(score / 3);
    var record = score > p.best;
    p.truffles += won;
    p.best = Math.max(p.best, score);
    p.games++;
    p.fun = clamp(p.fun + 12 + Math.min(28, score), 0, 100);
    p.energy = clamp(p.energy - 7, 0, 100);
    p.food = clamp(p.food - 3, 0, 100);
    p.weight = clamp(p.weight - 0.2, 0.5, 999);
    return { won: won, record: record };
  }

  // Index into the pig's original faces.
  function mood(p) {
    if (p.asleep) return "SLEEPY";
    if (p.sick || p.health < 30) return "SAD";
    if (p.food < 20) return "ANGRY";
    if (p.energy < 18) return "SLEEPY";
    if (p.fun < 25 || p.clean < 20) return "SAD";
    if (p.food + p.fun + p.clean + p.energy > 260) return "HAPPY";
    return "NEUTRAL";
  }

  root.ClawdCore = {
    MIN: MIN, DAY: DAY, MAX_POOPS: MAX_POOPS, FOODS: FOODS, STAGES: STAGES,
    newPet: newPet, cleanName: cleanName, sanitize: sanitize, age: age, stage: stage,
    advance: advance, feed: feed, wash: wash, scoop: scoop, toggleSleep: toggleSleep,
    heal: heal, pet: pet, canPlay: canPlay, finishGame: finishGame, mood: mood
  };
})(typeof window !== "undefined" ? window : globalThis);
