// Page, input, sound and saving. Rules live in core.js, drawing in pig.js.
(function () {
  "use strict";

  var C = window.PorkCore, G = window.PorkProgress;
  // Every github.io project of one user shares the same storage, hence the prefix.
  // It is the game's first name: changing it would lose everyone's pig.
  var PET_KEY = "clawdagotchi.pet", SET_KEY = "clawdagotchi.settings",
    PROG_KEY = "clawdagotchi.progress";

  // Colours from the CYD build (name, foreground, background), in RGB565.
  var THEMES = [
    ["P1NK", 0xF92A, 0x0000], ["CYB3R", 0x07E0, 0x0000], ["PCMDR64", 0xDED5, 0x4A4A],
    ["MSD0SEXE", 0xFFE0, 0x001F], ["AMB3R", 0xFDA0, 0x0000], ["BL00D", 0xF800, 0x0000],
    ["GH0ST", 0xFFFF, 0x0000], ["N0STR0M0", 0x4A4A, 0x0000], ["PAP3R", 0x0000, 0xFFFF],
    ["BUBBLEGUM", 0x0000, 0xF92A], ["M1NT", 0x0000, 0x07E0], ["SUNBURN", 0x0000, 0xFDA0],
    ["L1TTL3M1XY", 0x0360, 0x95AA], ["B4NSH33", 0x27E0, 0x0000],
    ["M1XYL1TTL3", 0x95AA, 0x0360], ["jader0xF2", 0xD81F, 0x0000]
  ];
  var PIGS = [
    ["THEME", -1], ["PINK", 0xFB56], ["L1GHT P1NK", 0xFDB8], ["R3D", 0xF800], ["0RANG3", 0xFD20],
    ["G0LD", 0xFEA0], ["GR33N", 0x07E0], ["CY4N", 0x07FF], ["BLU3", 0x3B7F], ["PURPL3", 0xA81F]
  ];

  // Mostly the pig's own lines from the CYD build.
  var PHRASES = {
    HAPPY: ["snout proper owns it", "oi oi oi", "got that truffle bruv", "hog on a mad one",
      "mud life innit", "truffle shuffle mate", "chaos tastes mint", "right proper mood",
      "horse lookin better", "sorted snout yeah"],
    NEUTRAL: ["pick ur poison", "awaiting chaos", "idle hooves...", "snout calibrated",
      "oink//null", "sudo make bacon", "oi where's me truffles", "horse ok today?",
      "barn still standing?", "big truffle energy", "curly tail chaos", "snout of justice",
      "hack the planet", "never trust a pig", "pig silent. pig sees all."],
    SLEEPY: ["knackered piggy", "zzz proper tired", "dead bored bruv", "/dev/null init"],
    ANGRY: ["starvin proper", "404 no truffle mate", "trough bone dry", "need truffles bad"],
    BORED: ["this place sucks", "grass tastes bad", "bored outta mind", "tumbleweed.exe",
      "where horse at", "barn too quiet"],
    DIRTY: ["pig stinks. even for pig", "bath time innit?", "flies love me"],
    SICK: ["proper poorly", "need meds bruv", "miserable piggy"],
    SAD: ["proper gutted", "bloody depressing", "sad innit", "horse wandered off"],
    STORM: ["snout is wet", "thunder. pig flinched.", "who ordered rain", "sky feels it too"],
    HORSE: ["check on da horse", "horse found the k", "horse vibin hard", "horse WAS the barn", "miss u horse"],
    BACK: ["pig waited. pig always waits.", "snout remembers. pig ready.", "back already bruv?"]
  };

  function $(id) { return document.getElementById(id); }
  function css565(v) {
    var r = v >> 11 & 31, g = v >> 5 & 63, b = v & 31;
    return "rgb(" + Math.round(r * 255 / 31) + "," + Math.round(g * 255 / 63) + "," + Math.round(b * 255 / 31) + ")";
  }

  // --- saving -----------------------------------------------------------
  var canSave = true;
  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); canSave = true; }
    catch (e) { canSave = false; }
  }
  function save() { if (pet) { write(PET_KEY, pet); write(PROG_KEY, prog); } }
  function saveSettings() { write(SET_KEY, set); }

  function loadSettings() {
    var s = read(SET_KEY) || {};
    function idx(v, n) { return Number.isInteger(v) && v >= 0 && v < n ? v : 0; }
    return { theme: idx(s.theme, THEMES.length), pig: idx(s.pig, PIGS.length),
      filled: s.filled !== false, sound: s.sound !== false };
  }

  var set = loadSettings();
  var pet = C.sanitize(read(PET_KEY), Date.now());
  var prog = G.sanitize(read(PROG_KEY), pet);
  var scene = new window.PorkScene($("screen"));
  var nextPhrase = 0, stageName = "", wasSick = false;

  // --- sound --------------------------------------------------------------
  var audio = null;
  function beep(notes) {            // [[frequency, milliseconds], ...]
    if (!set.sound) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      audio = audio || new AC();
      if (audio.state !== "running") audio.resume();
      var t = audio.currentTime + 0.01;
      notes.forEach(function (n) {
        var o = audio.createOscillator(), g = audio.createGain(), len = n[1] / 1000;
        o.type = "square"; o.frequency.value = n[0];
        g.gain.setValueAtTime(0.05, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + len);
        o.connect(g); g.connect(audio.destination);
        o.start(t); o.stop(t + len);
        t += len;
      });
    } catch (e) { /* no sound is fine */ }
  }
  var SFX = {
    ok: [[520, 60], [780, 90]], no: [[180, 120]], oink: [[240, 50], [170, 70], [260, 60]],
    eat: [[300, 60], [220, 60], [300, 60], [220, 60]], good: [[880, 50]], bad: [[120, 140]],
    gold: [[880, 60], [1175, 60], [1568, 110]], win: [[523, 90], [659, 90], [784, 90], [1047, 180]],
    sleep: [[440, 120], [330, 120], [220, 200]], dead: [[330, 200], [262, 200], [196, 400]],
    jump: [[330, 40], [520, 60]], thunder: [[70, 160], [55, 260]]
  };

  // --- page ---------------------------------------------------------------
  function applyLook() {
    var t = THEMES[set.theme], fg = css565(t[1]), bg = css565(t[2]);
    var st = document.documentElement.style;
    st.setProperty("--fg", fg); st.setProperty("--bg", bg);
    $("themeColor").content = bg;
    scene.fg = fg; scene.bg = bg; scene.filled = set.filled;
    scene.ink = PIGS[set.pig][1] < 0 ? fg : css565(PIGS[set.pig][1]);
  }

  function ageText(ms) {
    var m = Math.floor(ms / C.MIN), h = Math.floor(m / 60), d = Math.floor(h / 24);
    return d ? d + "d " + h % 24 + "h" : h ? h + "h " + m % 60 + "m" : m + "m";
  }

  var STATS = ["food", "fun", "clean", "energy", "health"];
  function text(id, value) { if ($(id).textContent !== value) $(id).textContent = value; }

  function render() {
    if (!pet) return;
    var now = Date.now(), st = C.stage(pet, now);
    if (!scene.game) scene.size = st.size;
    text("name", pet.name);
    text("info", st.name + " / " + ageText(C.age(pet, now)) + " / " + pet.weight.toFixed(1) + "kg");
    text("truffles", String(pet.truffles));
    STATS.forEach(function (k) {
      var v = Math.round(pet[k]), el = $("s-" + k);
      el.setAttribute("aria-valuenow", v);
      el.firstChild.style.width = v + "%";
      el.parentNode.classList.toggle("low", v < 25);
      text("n-" + k, String(v));
    });
    var lv = G.level(prog), from = G.xpFor(lv), to = G.xpFor(lv + 1);
    text("rank", "LV " + lv + " " + G.title(prog));
    $("xp").style.width = (lv >= G.MAX_LEVEL ? 100 : (prog.xp - from) / (to - from) * 100) + "%";
    var hunting = !!scene.game;
    text("b-play-t", hunting ? "STOP" : "PLAY");
    text("b-sleep-t", pet.asleep ? "WAKE" : "SLEEP");
    ["feed", "wash", "scoop", "sleep", "meds"].forEach(function (k) {
      $("b-" + k).disabled = hunting || !pet.alive;
    });
    $("b-play").disabled = !pet.alive;
    $("b-meds").classList.toggle("alert", pet.sick);
    $("b-scoop").classList.toggle("alert", pet.poops > 0);
    $("b-menu").disabled = $("b-rank").disabled = hunting;
    $("saveWarning").hidden = canSave;
  }

  // Record an event for XP, demands and trophies, and show the news.
  function track(e) {
    var now = Date.now();
    e.hour = new Date(now).getHours();
    e.storm = scene.tier === 2;
    e.stage = C.STAGES.indexOf(C.stage(pet, now));
    var news = G.event(prog, pet, e, now);
    news.forEach(function (n) { scene.toast(n); });
    if (news.length) { announce(news.join(". ")); beep(SFX.win); scene.excite(2500); }
    if (news.length || e.type !== "tick") { save(); render(); }
  }

  function react(res, sound) {
    scene.say(res.msg);
    announce(res.msg);
    if (res.ok) { beep(sound || SFX.ok); save(); }
    else { beep(SFX.no); scene.shake(); }
    nextPhrase = performance.now() + 14000;
    render();
    return res.ok;
  }
  function announce(msg) { $("live").textContent = msg; }

  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
  function chatter() {
    if (pet.asleep) return "";
    if (pet.sick) return pick(PHRASES.SICK);
    var m = C.mood(pet);
    if (m === "SAD" && pet.clean < 20) return pick(PHRASES.DIRTY);
    if (m === "SAD" && pet.fun < 25) return pick(PHRASES.BORED);
    if (scene.tier === 2 && Math.random() < 0.4) return pick(PHRASES.STORM);
    return pick(PHRASES[m]);
  }

  // --- actions ---------------------------------------------------------------
  function openDialog(id) { if (!$(id).open) $(id).showModal(); $(id).scrollTop = 0; }

  function openFeed() {
    if (pet.asleep) return react(C.feed(pet, "slop"));
    var box = $("foods");
    box.textContent = "";
    Object.keys(C.FOODS).forEach(function (id) {
      var f = C.FOODS[id], cost = C.price(pet, id), b = document.createElement("button");
      b.type = "button";
      b.textContent = f.name + (cost ? "  -" + cost + " truffle" + (cost > 1 ? "s" : "") : "  free") +
        (id === "apple" && pet.apples ? " x" + pet.apples : "");
      b.disabled = pet.truffles < cost;
      b.onclick = function () {
        $("d-feed").close();
        var r = C.feed(pet, id);
        if (react(r, SFX.eat)) { scene.eat(id); scene.wiggle(); track({ type: "feed", id: id, n: r.gain }); }
      };
      box.appendChild(b);
    });
    openDialog("d-feed");
  }

  var HELP = {
    hunt: "Truffle hunt. Move with the arrow keys or drag. Catch truffles, dodge X.",
    run: "Warhog run. Tap, or press space, to jump over the antennas.",
    spec: "Spectrum. Tap, or press space, when the signal is between the brackets."
  };
  function play() {
    if (scene.game) return stopGame();
    var r = C.canPlay(pet);
    if (!r.ok) return react(r);
    Object.keys(C.GAMES).forEach(function (k) { text("best-" + k, String(prog.best[k])); });
    openDialog("d-play");
  }
  function startGame(kind) {
    $("d-play").close();
    if (document.activeElement) document.activeElement.blur();   // space must not press STOP
    scene.startGame(kind, function (what) { beep(SFX[what]); });
    announce(HELP[kind]);
    render();
  }
  document.querySelectorAll("[data-game]").forEach(function (b) {
    b.onclick = function () { startGame(b.getAttribute("data-game")); };
  });

  function stopGame() {
    var end = scene.endGame(), record = end.score > prog.best[end.kind];
    var res = C.finishGame(pet, end.kind, end.score);
    held = {};
    scene.say((record ? "NEW RECORD! " : "") + end.score + (end.kind === "run" ? "m" : " points") +
      ". +" + res.won + " truffles", 6000);
    announce("Score " + end.score + ", " + res.won + " truffles won");
    nextPhrase = performance.now() + 15000;
    beep(SFX.win); scene.excite(2500); scene.jump(); scene.wiggle();
    track({ type: "game", kind: end.kind, n: end.score, counts: res.counts });
  }

  var ACTIONS = {
    feed: openFeed,
    play: play,
    wash: function () {
      var r = C.wash(pet);
      if (react(r)) { scene.burst("oO.", 22, 60); track({ type: "wash", n: r.gain }); }
    },
    scoop: function () { var r = C.scoop(pet); if (react(r)) track({ type: "scoop", n: r.gain }); },
    sleep: function () { react(C.toggleSleep(pet), pet.asleep ? SFX.ok : SFX.sleep); },
    meds: function () {
      var r = C.heal(pet);
      if (react(r)) { scene.burst("+", 8, 40); track({ type: "meds", n: r.gain }); }
    }
  };
  function act(name) {
    if (!pet || !pet.alive || $("b-" + name).disabled) return;
    tick();
    if (pet.alive) ACTIONS[name]();
  }
  Object.keys(ACTIONS).forEach(function (k) { $("b-" + k).onclick = function () { act(k); }; });

  // --- touch, mouse, keyboard -----------------------------------------------
  var canvas = $("screen"), held = {}, lastPet = 0;
  function sceneX(e) {
    var r = canvas.getBoundingClientRect();
    return (e.clientX - r.left) * canvas.width / r.width;
  }
  function sceneY(e) {
    var r = canvas.getBoundingClientRect();
    return (e.clientY - r.top) * canvas.height / r.height;
  }
  function steer(e) { scene.game.target = sceneX(e) - scene.pigWidth() / 2; }
  function strokePig() {
    var now = performance.now();
    if (now - lastPet < 350) return;
    lastPet = now;
    var r = C.pet(pet);
    if (r.ok) {
      scene.burst("*+", 5, 30); scene.jump(); scene.wiggle(); beep(SFX.oink);
      track({ type: "pet" });
    } else scene.say(r.msg, 1500);
  }
  canvas.addEventListener("pointerdown", function (e) {
    if (!pet) return;
    if (!pet.alive) return openDialog("d-dead");
    if (scene.party) return scene.endParty();
    swipe = null;
    if (scene.game) {
      if (scene.game.kind !== "hunt") return scene.pressGame();
      canvas.setPointerCapture(e.pointerId);
      return steer(e);
    }
    swipe = { x: e.clientX, y: e.clientY };
    var x = sceneX(e), y = sceneY(e), r;
    if (x > scene.x - 10 && x < scene.x + scene.pigWidth() + 10 && y > scene.pigTop() - 10) strokePig();
    else if (scene.onHorse(x, y)) meetHorse();
    else if (scene.onTree(x, y, pet.tree / C.TREE_GROW)) {
      scene.treeShakeAt = performance.now();
      r = C.harvest(pet);
      if (react(r)) track({ type: "apple", n: r.gain });
    }
  });

  function meetHorse() {
    scene.horse = null;
    pet.truffles += 2;
    scene.say(pick(PHRASES.HORSE) + " +2 truffles", 6000);
    nextPhrase = performance.now() + 15000;
    track({ type: "horse" });
  }

  // Up up down down left right left right, by arrow keys or by swiping the screen.
  var CODE = "UUDDLRLR", typed = "", typedAt = 0, swipe = null;
  function secret(dir) {
    var now = performance.now();
    if (now - typedAt > 3000) typed = "";
    typedAt = now;
    typed = (typed + dir).slice(-CODE.length);
    if (typed !== CODE || !pet.alive || pet.asleep) return;
    typed = "";
    scene.startParty(); beep(SFX.gold.concat(SFX.win));
    track({ type: "party" });
  }
  canvas.addEventListener("pointerup", function (e) {
    if (!swipe || !pet || scene.game || scene.party) return;
    var dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
    secret(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "R" : "L") : (dy > 0 ? "D" : "U"));
  });
  canvas.addEventListener("pointermove", function (e) {
    if (scene.game && scene.game.kind === "hunt" && (e.pointerType === "mouse" || e.buttons)) steer(e);
  });

  var DIRS = { ArrowLeft: -1, a: -1, A: -1, ArrowRight: 1, d: 1, D: 1 };
  function setDir() {
    if (!scene.game || scene.game.kind !== "hunt") return;
    var dir = 0;
    Object.keys(held).forEach(function (k) { dir += DIRS[k]; });
    if (!dir && scene.game.dir) scene.game.target = scene.x;
    scene.game.dir = Math.sign(dir);
  }
  document.addEventListener("keydown", function (e) {
    if (!pet || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
    if (scene.game) {
      if (e.key === "Escape") return stopGame();
      if (scene.game.kind === "hunt") {
        if (DIRS[e.key]) { held[e.key] = 1; setDir(); e.preventDefault(); }
      } else if (e.key === " " || e.key === "ArrowUp" || e.key === "Enter") {
        e.preventDefault();
        if (!e.repeat) scene.pressGame();
      }
      return;
    }
    if (e.repeat) return;
    var arrow = { ArrowUp: "U", ArrowDown: "D", ArrowLeft: "L", ArrowRight: "R" }[e.key];
    if (arrow) { e.preventDefault(); return secret(arrow); }
    var name = Object.keys(ACTIONS)[Number(e.key) - 1];
    if (name) act(name);
    else if ((e.key === "p" || e.key === "P") && pet.alive) strokePig();
  });
  document.addEventListener("keyup", function (e) {
    if (DIRS[e.key]) { delete held[e.key]; setDir(); }
  });
  window.addEventListener("blur", function () { held = {}; setDir(); });

  // --- menu --------------------------------------------------------------
  THEMES.forEach(function (t, i) { $("theme").add(new Option(t[0], i)); });
  PIGS.forEach(function (t, i) { $("pigColor").add(new Option(t[0], i)); });
  $("b-menu").onclick = function () {
    $("theme").value = set.theme; $("pigColor").value = set.pig;
    $("filled").checked = set.filled; $("sound").checked = set.sound;
    $("rename").value = pet.name; $("backup").value = ""; $("backupMsg").textContent = "";
    THEMES.forEach(function (t, i) {
      var need = G.THEME_LEVEL[i], o = $("theme").options[i];
      // A theme already in use stays available.
      o.disabled = G.level(prog) < need && i !== set.theme;
      o.textContent = t[0] + (o.disabled ? " (LV " + need + ")" : "");
    });
    openDialog("d-menu");
  };
  function onSetting() {
    set.theme = Number($("theme").value); set.pig = Number($("pigColor").value);
    set.filled = $("filled").checked; set.sound = $("sound").checked;
    applyLook(); saveSettings();
  }
  ["theme", "pigColor", "filled", "sound"].forEach(function (id) { $(id).onchange = onSetting; });
  $("rename").onchange = function () { pet.name = C.cleanName(this.value); this.value = pet.name; save(); render(); };

  $("b-rank").onclick = function () {
    track({ type: "tick" });
    var lv = G.level(prog), max = lv >= G.MAX_LEVEL;
    text("rankTitle", "LV " + lv + " " + G.title(prog));
    text("rankInfo", "Class " + G.className(prog) + ". " + prog.xp + " XP" +
      (max ? "." : ", " + (G.xpFor(lv + 1) - prog.xp) + " to level " + (lv + 1) + "."));
    function fill(id, rows) {
      $(id).textContent = "";
      rows.forEach(function (r) {
        var li = document.createElement("li"), b = document.createElement("b"), s = document.createElement("span");
        b.textContent = r[0]; s.textContent = r[1];
        li.className = r[2] ? "done" : "";
        li.appendChild(b); li.appendChild(s); $(id).appendChild(li);
      });
    }
    fill("demands", G.demands(prog).map(function (d) {
      return [(d.done ? "[X] " : "[ ] ") + d.text, (d.done ? "done" : d.value + "/" + d.goal) +
        ", " + d.xp + " XP, " + d.truffles + " truffle" + (d.truffles > 1 ? "s" : ""), d.done];
    }));
    text("trophyCount", prog.ach.length + "/" + G.TROPHIES.length);
    fill("trophies", G.TROPHIES.map(function (t) {
      var got = prog.ach.indexOf(t[0]) >= 0;
      return [t[1], got ? t[2] : "???", got];
    }));
    openDialog("d-rank");
  };

  $("export").onclick = function () {
    tick(); save();
    var code = btoa(encodeURIComponent(JSON.stringify({ v: 2, pet: pet, progress: prog })));
    $("backup").value = code; $("backup").select();
    var done = function () { $("backupMsg").textContent = "Copied. Keep this code somewhere safe."; };
    var manual = function () { $("backupMsg").textContent = "Copy the code above and keep it safe."; };
    if (navigator.clipboard) navigator.clipboard.writeText(code).then(done, manual); else manual();
  };
  $("import").onclick = function () {
    var p = null, raw;
    try {
      raw = JSON.parse(decodeURIComponent(atob($("backup").value.trim())));
      // Codes from before ranks existed hold only the pig.
      p = C.sanitize(raw.v === 2 ? raw.pet : raw, Date.now());
    } catch (e) { /* handled below */ }
    if (!p) { $("backupMsg").textContent = "That is not a valid backup code."; return; }
    if (!confirm("Replace " + pet.name + " with " + p.name + " from this code?")) return;
    if (raw.v === 2) prog = G.sanitize(raw.progress, p);
    adopt(p); $("d-menu").close();
  };
  $("reset").onclick = function () {
    if (!confirm("Say goodbye to " + pet.name + " and start over? You keep your rank and trophies.")) return;
    $("d-menu").close(); openDialog("d-new");
  };
  function forget() {
    pet = null;                  // from here on, save() does nothing
    [PET_KEY, PROG_KEY, SET_KEY].forEach(function (k) {
      try { localStorage.removeItem(k); } catch (e) { /* storage is blocked: nothing was saved */ }
    });
    location.reload();
  }
  $("wipe").onclick = function () {
    if (confirm("Delete your pig, rank, trophies and settings from this browser? This can't be undone.")) forget();
  };
  document.querySelectorAll("[data-close]").forEach(function (b) {
    b.onclick = function () { b.closest("dialog").close(); };
  });
  // Click on the backdrop closes the optional dialogs.
  ["d-feed", "d-menu", "d-play", "d-rank"].forEach(function (id) {
    $(id).addEventListener("click", function (e) { if (e.target === this) this.close(); });
  });

  // --- life cycle ------------------------------------------------------------
  function adopt(p) {
    pet = p; stageName = C.stage(pet, Date.now()).name; wasSick = pet.sick;
    scene.size = C.stage(pet, Date.now()).size;
    scene.parts = []; scene.bubble = "";
    tick(); save(); render();
  }
  $("d-new").addEventListener("cancel", function (e) { if (!pet) e.preventDefault(); });
  $("newForm").onsubmit = function (e) {
    e.preventDefault();
    adopt(C.newPet($("newName").value, Date.now()));
    $("d-new").close();
    scene.say("oink"); scene.jump(); beep(SFX.win);
    nextPhrase = performance.now() + 8000;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  };
  $("again").onclick = function () { $("d-dead").close(); openDialog("d-new"); };

  function showDead() {
    $("deadText").textContent = pet.name + " lived " + ageText(C.age(pet, Date.now())) +
      " and weighed " + pet.weight.toFixed(1) + "kg. Your rank and trophies live on.";
    openDialog("d-dead");
  }

  // An open but forgotten tab counts as away, so it can't starve the pig.
  var IDLE_AFTER = 5 * C.MIN, lastInput = Date.now();
  ["pointerdown", "pointermove", "keydown"].forEach(function (type) {
    document.addEventListener(type, function () { lastInput = Date.now(); }, { passive: true });
  });

  function tick() {
    if (!pet || !pet.alive) return;
    var now = Date.now(), slept = pet.asleep, away = C.advance(pet, now, null, document.hidden || now - lastInput > IDLE_AFTER);
    if (!pet.alive) {
      if (scene.game) scene.endGame();
      if (scene.party) scene.endParty();
      document.querySelectorAll("dialog[open]").forEach(function (d) { d.close(); });
      save(); beep(SFX.dead); showDead();
    } else {
      var st = C.stage(pet, now);
      if (away) {
        scene.say(pick(PHRASES.BACK), 6000);
        nextPhrase = performance.now() + 12000;
      }
      if (stageName && st.name !== stageName) {
        scene.say("GREW UP! now a " + st.name, 8000);
        scene.burst("*!+", 24, 60); scene.excite(4000); beep(SFX.win);
      } else if (pet.sick && !wasSick) {
        scene.say(pick(PHRASES.SICK)); beep(SFX.no);
      } else if (slept && !pet.asleep && !away) {
        scene.say("mornin"); beep(SFX.ok);
      }
      stageName = st.name; wasSick = pet.sick;
      if (!document.hidden) track({ type: "tick" });
    }
    render();
  }

  document.addEventListener("visibilitychange", function () { tick(); save(); });
  window.addEventListener("pagehide", save);
  // Another tab changed the pig: follow it instead of overwriting it.
  window.addEventListener("storage", function (e) {
    // Everything was deleted in another tab: don't save it back from this one.
    if (e.key === null || (e.key === PET_KEY && e.newValue === null)) return forget();
    if (scene.game) return;
    if (e.key === PROG_KEY) { prog = G.sanitize(read(PROG_KEY), pet); return render(); }
    if (e.key !== PET_KEY) return;
    var p = C.sanitize(read(PET_KEY), Date.now());
    if (p) { pet = p; render(); }
  });

  var lastFrame = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - lastFrame < 30) return;      // about 30 fps, easy on phone batteries
    lastFrame = now;
    if (scene.game) {
      if (!scene.drawGame(now)) stopGame();
      return;
    }
    if (scene.party && scene.drawParty(now)) return;
    if (pet && pet.alive && now > nextPhrase) {
      var line = chatter();
      if (line) scene.say(line, 5000);
      nextPhrase = now + 12000 + Math.random() * 10000;
    }
    var hour = new Date().getHours();
    scene.draw(now, {
      mood: pet ? C.mood(pet) : "NEUTRAL", asleep: !!pet && pet.asleep, poops: pet ? pet.poops : 0,
      night: hour >= 20 || hour < 6, dead: !!pet && !pet.alive,
      happy: pet ? C.happiness(pet) : 100, tree: pet ? pet.tree / C.TREE_GROW : 0, fruit: pet ? Math.floor(pet.fruit) : 0
    });
  }

  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  scene.still = motion.matches;
  if (motion.addEventListener) motion.addEventListener("change", function () { scene.still = motion.matches; });

  scene.onThunder = function () { beep(SFX.thunder); };
  applyLook();
  if (pet) {
    stageName = C.stage(pet, pet.last).name; wasSick = pet.sick;
    if (pet.alive) { nextPhrase = performance.now() + 1500; tick(); save(); }
    else { render(); showDead(); }
  } else {
    openDialog("d-new");
  }
  setInterval(tick, 5000);
  setInterval(function () { if (!document.hidden) save(); }, 15000);
  requestAnimationFrame(frame);

  // Hosted version: installable, with an offline copy. Opening index.html from disk
  // needs neither, and browsers refuse both there.
  if (/^https?:$/.test(location.protocol)) {
    var link = document.createElement("link");
    link.rel = "manifest"; link.href = "manifest.webmanifest";
    document.head.appendChild(link);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
  }
})();
