// Page, input, sound and saving. Rules live in core.js, drawing in pig.js.
(function () {
  "use strict";

  var C = window.PorkCore;
  // Every github.io project of one user shares the same storage, hence the prefix.
  // It is the game's first name: changing it would lose everyone's pig.
  var PET_KEY = "clawdagotchi.pet", SET_KEY = "clawdagotchi.settings";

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
  function save() { if (pet) write(PET_KEY, pet); }
  function saveSettings() { write(SET_KEY, set); }

  function loadSettings() {
    var s = read(SET_KEY) || {};
    function idx(v, n) { return Number.isInteger(v) && v >= 0 && v < n ? v : 0; }
    return { theme: idx(s.theme, THEMES.length), pig: idx(s.pig, PIGS.length),
      filled: s.filled !== false, sound: s.sound !== false };
  }

  var set = loadSettings();
  var pet = C.sanitize(read(PET_KEY), Date.now());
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
    sleep: [[440, 120], [330, 120], [220, 200]], dead: [[330, 200], [262, 200], [196, 400]]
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
    if (!scene.hunt) scene.size = st.size;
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
    var hunting = !!scene.hunt;
    text("b-play-t", hunting ? "STOP" : "PLAY");
    text("b-sleep-t", pet.asleep ? "WAKE" : "SLEEP");
    ["feed", "wash", "scoop", "sleep", "meds"].forEach(function (k) {
      $("b-" + k).disabled = hunting || !pet.alive;
    });
    $("b-play").disabled = !pet.alive;
    $("b-meds").classList.toggle("alert", pet.sick);
    $("b-scoop").classList.toggle("alert", pet.poops > 0);
    $("b-menu").disabled = hunting;
    $("saveWarning").hidden = canSave;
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
    return pick(PHRASES[m]);
  }

  // --- actions ---------------------------------------------------------------
  function openDialog(id) { if (!$(id).open) $(id).showModal(); }

  function openFeed() {
    if (pet.asleep) return react(C.feed(pet, "slop"));
    var box = $("foods");
    box.textContent = "";
    Object.keys(C.FOODS).forEach(function (id) {
      var f = C.FOODS[id], b = document.createElement("button");
      b.type = "button";
      b.textContent = f.name + (f.cost ? "  -" + f.cost + " truffle" + (f.cost > 1 ? "s" : "") : "  free");
      b.disabled = pet.truffles < f.cost;
      b.onclick = function () {
        $("d-feed").close();
        if (react(C.feed(pet, id), SFX.eat)) { scene.eat(id); scene.wiggle(); }
      };
      box.appendChild(b);
    });
    openDialog("d-feed");
  }

  function play() {
    if (scene.hunt) return stopHunt();
    var r = C.canPlay(pet);
    if (!r.ok) return react(r);
    scene.startHunt(function (kind) {
      beep(kind === "bad" ? SFX.bad : kind === "gold" ? SFX.gold : SFX.good);
    });
    announce("Truffle hunt. Move with the arrow keys or drag. Catch truffles, dodge X.");
    render();
  }

  function stopHunt() {
    var score = scene.endHunt(), res = C.finishGame(pet, score);
    held = {};
    save(); render();
    scene.say((res.record ? "NEW RECORD! " : "") + "score " + score + ". +" + res.won + " truffles", 6000);
    announce("Score " + score + ", " + res.won + " truffles won");
    nextPhrase = performance.now() + 15000;
    beep(SFX.win); scene.excite(2500); scene.jump(); scene.wiggle();
  }

  var ACTIONS = {
    feed: openFeed,
    play: play,
    wash: function () { if (react(C.wash(pet))) scene.burst("oO.", 22, 60); },
    scoop: function () { react(C.scoop(pet)); },
    sleep: function () { react(C.toggleSleep(pet), pet.asleep ? SFX.ok : SFX.sleep); },
    meds: function () { if (react(C.heal(pet))) scene.burst("+", 8, 40); }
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
  function steer(e) { scene.hunt.target = sceneX(e) - scene.pigWidth() / 2; }
  function strokePig() {
    var now = performance.now();
    if (now - lastPet < 350) return;
    lastPet = now;
    var r = C.pet(pet);
    if (r.ok) {
      scene.burst("*+", 5, 30); scene.jump(); scene.wiggle(); beep(SFX.oink);
      save(); render();
    } else scene.say(r.msg, 1500);
  }
  canvas.addEventListener("pointerdown", function (e) {
    if (!pet) return;
    if (!pet.alive) return openDialog("d-dead");
    if (scene.hunt) {
      canvas.setPointerCapture(e.pointerId);
      return steer(e);
    }
    var x = sceneX(e);
    if (x > scene.x - 10 && x < scene.x + scene.pigWidth() + 10) strokePig();
  });
  canvas.addEventListener("pointermove", function (e) {
    if (scene.hunt && (e.pointerType === "mouse" || e.buttons)) steer(e);
  });

  var DIRS = { ArrowLeft: -1, a: -1, A: -1, ArrowRight: 1, d: 1, D: 1 };
  function setDir() {
    if (!scene.hunt) return;
    var dir = 0;
    Object.keys(held).forEach(function (k) { dir += DIRS[k]; });
    if (!dir && scene.hunt.dir) scene.hunt.target = scene.x;
    scene.hunt.dir = Math.sign(dir);
  }
  document.addEventListener("keydown", function (e) {
    if (!pet || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
    if (scene.hunt) {
      if (DIRS[e.key]) { held[e.key] = 1; setDir(); e.preventDefault(); }
      else if (e.key === "Escape") stopHunt();
      return;
    }
    if (e.repeat) return;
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
    $("best").textContent = pet.best;
    openDialog("d-menu");
  };
  function onSetting() {
    set.theme = Number($("theme").value); set.pig = Number($("pigColor").value);
    set.filled = $("filled").checked; set.sound = $("sound").checked;
    applyLook(); saveSettings();
  }
  ["theme", "pigColor", "filled", "sound"].forEach(function (id) { $(id).onchange = onSetting; });
  $("rename").onchange = function () { pet.name = C.cleanName(this.value); this.value = pet.name; save(); render(); };

  $("export").onclick = function () {
    tick(); save();
    var code = btoa(encodeURIComponent(JSON.stringify(pet)));
    $("backup").value = code; $("backup").select();
    var done = function () { $("backupMsg").textContent = "Copied. Keep this code somewhere safe."; };
    var manual = function () { $("backupMsg").textContent = "Copy the code above and keep it safe."; };
    if (navigator.clipboard) navigator.clipboard.writeText(code).then(done, manual); else manual();
  };
  $("import").onclick = function () {
    var p = null;
    try { p = C.sanitize(JSON.parse(decodeURIComponent(atob($("backup").value.trim()))), Date.now()); }
    catch (e) { /* handled below */ }
    if (!p) { $("backupMsg").textContent = "That is not a valid backup code."; return; }
    if (!confirm("Replace " + pet.name + " with " + p.name + " from this code?")) return;
    adopt(p); $("d-menu").close();
  };
  $("reset").onclick = function () {
    if (!confirm("Say goodbye to " + pet.name + " and start over? This can't be undone.")) return;
    $("d-menu").close(); openDialog("d-new");
  };
  document.querySelectorAll("[data-close]").forEach(function (b) {
    b.onclick = function () { b.closest("dialog").close(); };
  });
  // Click on the backdrop closes the optional dialogs.
  ["d-feed", "d-menu"].forEach(function (id) {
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
      " and weighed " + pet.weight.toFixed(1) + "kg. Best hunt: " + pet.best + ".";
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
      if (scene.hunt) scene.endHunt();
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
    }
    render();
  }

  document.addEventListener("visibilitychange", function () { tick(); save(); });
  window.addEventListener("pagehide", save);
  // Another tab changed the pig: follow it instead of overwriting it.
  window.addEventListener("storage", function (e) {
    if (e.key !== PET_KEY || scene.hunt) return;
    var p = C.sanitize(read(PET_KEY), Date.now());
    if (p) { pet = p; render(); }
  });

  var lastFrame = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - lastFrame < 30) return;      // about 30 fps, easy on phone batteries
    lastFrame = now;
    if (scene.hunt) {
      if (!scene.drawHunt(now)) stopHunt();
      return;
    }
    if (pet && pet.alive && now > nextPhrase) {
      var line = chatter();
      if (line) scene.say(line, 5000);
      nextPhrase = now + 12000 + Math.random() * 10000;
    }
    var hour = new Date().getHours();
    scene.draw(now, {
      mood: pet ? C.mood(pet) : "NEUTRAL", asleep: !!pet && pet.asleep, poops: pet ? pet.poops : 0,
      night: hour >= 20 || hour < 6, dead: !!pet && !pet.alive
    });
  }

  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  scene.still = motion.matches;
  if (motion.addEventListener) motion.addEventListener("change", function () { scene.still = motion.matches; });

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
