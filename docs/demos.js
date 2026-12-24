// The guide's live demos. They run the game's real code (PorkCore, PorkProgress, PorkScene).
// Each gets the demo box and returns nothing; animations stop when the box leaves the page.
(function () {
  "use strict";
  var C = window.PorkCore, G = window.PorkProgress;

  function el(tag, props, kids) {
    var e = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) { e[k] = props[k]; });
    (kids || []).forEach(function (k) { e.append(k); });
    return e;
  }
  function row(kids) { return el("div", { className: "row" }, kids); }
  function button(text, fn) { return el("button", { type: "button", textContent: text, onclick: fn }); }
  // Buttons where one is chosen.
  function choice(names, now, fn) {
    var all = names.map(function (n) {
      var b = button(n, function () {
        all.forEach(function (x) { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
        fn(n);
      });
      b.classList.toggle("on", n === now); b.setAttribute("aria-pressed", n === now);
      return b;
    });
    return row(all);
  }
  function slider(label, min, max, value, step, fn, show) {
    var out = el("span"), i = el("input", { type: "range", min: min, max: max, step: step, value: value });
    function go() { out.textContent = label + ": " + (show ? show(+i.value) : i.value); fn(+i.value); }
    i.oninput = go;
    var l = el("label", {}, [out, i]);
    l.start = go;
    return l;
  }
  function bars(box, values) {
    box.textContent = "";
    Object.keys(values).forEach(function (k) {
      var v = Math.round(values[k]), fill = el("i");
      fill.style.width = v + "%";
      box.append(el("div", { className: "bar" }, [k.toUpperCase(), el("div", {}, [fill]), String(v)]));
    });
  }
  // Same dice every time, so moving a slider back gives the same result.
  function dice(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

  // A live pig scene. state is what the game passes to scene.draw.
  function stage(box, size, state) {
    var canvas = el("canvas");
    canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "Live demo of the pig");
    var s = new window.PorkScene(canvas), wait = 30, last = 0;
    s.size = size; s.x = 90;
    s.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    s.nextHorse = Infinity;
    s.state = Object.assign({ mood: "HAPPY", asleep: false, poops: 0, night: false, dead: false, happy: 100, tree: 0, fruit: 0 }, state);
    s.setWait = function (ms) { wait = ms; };
    box.append(canvas);
    requestAnimationFrame(function loop(now) {
      if (!canvas.isConnected) return;
      requestAnimationFrame(loop);
      if (now - last < wait) return;
      last = now;
      if (s.game) { if (!s.drawGame(now)) s.over(); return; }
      if (s.party && s.drawParty(now)) return;
      s.draw(now, s.state);
    });
    return s;
  }
  function panel(box) {
    box.classList.add("wide");
    var p = el("div", { className: "controls" });
    box.append(p);
    return p;
  }

  function play(kind) {
    return function (box) {
      var s = stage(box, 4), p = panel(box), g = C.GAMES[kind], out = el("p", { className: "out" });
      var help = { hunt: "Move with the mouse, your finger or the arrow keys.", run: "Click, tap or press space to jump.",
        spec: "Click, tap or press space when the signal is in the brackets." }[kind];
      var c = s.ctx.canvas, held = 0;
      var b = button("START", function () {
        if (s.game) return s.over();
        s.startGame(kind, function () {});
        b.textContent = "STOP"; b.blur(); c.classList.add("playing"); out.textContent = help;
      });
      s.over = function () {
        var r = s.endGame();
        b.textContent = "PLAY AGAIN"; c.classList.remove("playing");
        out.textContent = "Score: " + r.score + (kind === "run" ? "m" : "") + "\nIn the game this wins " +
          Math.floor(r.score / g.per) + " truffles (score / " + g.per + ", rounded down).\nIt isn't counted here.";
      };
      function steer(e) {
        var r = c.getBoundingClientRect();
        s.game.target = (e.clientX - r.left) * c.width / r.width - s.pigWidth() / 2;
      }
      c.onpointerdown = function (e) { if (s.game) { if (kind === "hunt") steer(e); else s.pressGame(); } };
      c.onpointermove = function (e) { if (s.game && kind === "hunt") steer(e); };
      function key(e) {
        if (!c.isConnected) { removeEventListener("keydown", key); removeEventListener("keyup", key); return; }
        if (!s.game) return;
        var dir = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (kind === "hunt" && dir) {
          e.preventDefault(); held = e.type === "keydown" ? dir : held === dir ? 0 : held;
          if (!held) s.game.target = s.x;
          s.game.dir = held;
        } else if (kind !== "hunt" && (e.key === " " || e.key === "ArrowUp")) {
          e.preventDefault(); if (e.type === "keydown" && !e.repeat) s.pressGame();
        }
      }
      addEventListener("keydown", key); addEventListener("keyup", key);
      out.textContent = help;
      p.append(b, out);
    };
  }

  window.DEMOS = {
    look: function (box) {
      var s = stage(box, 4), p = panel(box);
      s.nextWalk = s.nextLook = Infinity;
      p.append(el("b", { textContent: "Mood" }),
        choice(["NEUTRAL", "HAPPY", "EXCITED", "HUNTING", "SLEEPY", "SAD", "ANGRY"], "HAPPY", function (m) { s.state.mood = m; }),
        el("b", { textContent: "Size" }),
        choice(["2 PIGLET", "3 SHOAT", "4 HOG"], "4 HOG", function (n) { s.size = +n[0]; }),
        el("b", { textContent: "Style and direction" }),
        choice(["FILLED", "PLAIN ASCII"], "FILLED", function (n) { s.filled = n === "FILLED"; }),
        choice(["LEFT", "RIGHT"], "RIGHT", function (n) { s.faceRight = n === "RIGHT"; }),
        row([button("BLINK", function () { s.blinkAt = performance.now(); }), button("SNIFF", function () { s.sniffAt = performance.now(); }),
          button("WIGGLE", function () { s.wiggle(); }), button("JUMP", function () { s.jump(); })]));
    },
    font: function (box) {
      var grid = el("div", { className: "dots" }), out = el("p", { className: "out" });
      var input = el("input", { value: "@", maxLength: 1, size: 3, autocomplete: "off" });
      function show() {
        var ch = input.value || " ", i = (ch.charCodeAt(0) - 32) * 10, cols = [];
        grid.textContent = "";
        if (i < 0 || i + 10 > window.PORK_FONT.length) { out.textContent = "This character isn't in the font."; return; }
        for (var c = 0; c < 5; c++) cols.push(parseInt(window.PORK_FONT.substr(i + c * 2, 2), 16));
        for (var r = 0; r < 8; r++) cols.forEach(function (bits) { grid.append(el("i", { className: bits >> r & 1 ? "on" : "" })); });
        out.textContent = "The 5 columns of \"" + ch + "\":\n" + cols.map(function (v) {
          return v.toString(16).padStart(2, "0") + " = " + v.toString(2).padStart(8, "0");
        }).join("\n") + "\n(the last bit is the top dot)";
      }
      input.oninput = show;
      input.onfocus = function () { input.select(); };
      box.append(grid); panel(box).append(el("label", {}, ["Type a character", input]), out);
      box.classList.remove("wide");
      show();
    },
    motion: function (box) {
      var s = stage(box, 3), p = panel(box);
      p.append(el("b", { textContent: "Pictures per second" }),
        choice(["2", "8", "30"], "30", function (n) { s.setWait(+n === 30 ? 30 : 1000 / +n); }),
        row([button("WALK NOW", function () { s.nextWalk = 0; }), button("LOOK ROUND", function () { s.nextLook = 0; })]),
        el("label", {}, [el("span", {}, [el("input", { type: "checkbox", checked: s.still, onchange: function () { s.still = this.checked; } }), " Reduce motion"])]),
        el("p", { textContent: "At 2 pictures a second you can see each still picture." }));
    },
    needs: function (box) {
      var out = el("div", { className: "controls" }), p = el("div", { className: "controls" }), note = el("p", { className: "out" });
      var asleep = false, poops = 0, minutes = 120;
      function show() {
        var t = 1.8e12, pet = C.newPet("DEMO", t), rnd = dice(42);
        pet.food = pet.fun = pet.clean = 80; pet.energy = 50; pet.asleep = asleep; pet.poops = poops;
        for (var i = 0; i < minutes && pet.alive; i++) C.advance(pet, t += C.MIN, rnd);
        bars(out, { food: pet.food, fun: pet.fun, clean: pet.clean, energy: pet.energy, health: pet.health });
        note.textContent = (pet.alive ? (pet.sick ? "It's sick. " : "") + (pet.asleep ? "It's asleep. " : "It's awake. ") + "Poops: " + pet.poops : "It didn't survive.") +
          "\nMood: " + C.mood(pet);
      }
      var time = slider("Minutes without care, with someone watching", 0, 900, minutes, 10, function (v) { minutes = v; show(); },
        function (v) { return Math.floor(v / 60) + "h " + v % 60 + "m"; });
      p.append(time, el("b", { textContent: "Starts" }), choice(["AWAKE", "ASLEEP"], "AWAKE", function (n) { asleep = n === "ASLEEP"; show(); }),
        slider("Poops at the start", 0, 4, 0, 1, function (v) { poops = v; show(); }));
      box.classList.add("wide"); box.append(p, el("div", { className: "controls" }, [out, note]));
      p.querySelectorAll("label").forEach(function (l) { l.start(); });
    },
    feed: function (box) {
      var s = stage(box, 4), p = panel(box), pet, list = el("ol", { className: "flow" }), at = -1, res, prog;
      var steps = [
        ["The click: you choose SLOP", function () {}],
        ["core.js: the rules run", function () { res = C.feed(pet, "slop"); return "food is now " + Math.round(pet.food); }],
        ["The answer comes back", function () { return "ok: " + res.ok + ", msg: \"" + res.msg + "\", gain: " + Math.round(res.gain); }],
        ["react: the pig answers", function () { s.say(res.msg, 4000); s.eat("slop"); s.wiggle(); }],
        ["track: XP is counted", function () {
          var news = G.event(prog, pet, { type: "feed", id: "slop", n: res.gain, hour: 12, stage: 0 }, Date.now());
          news.forEach(function (n) { s.toast(n); });
          return prog.xp + " XP. News: " + (news.join(", ") || "none");
        }]];
      function reset() {
        at = -1; pet = C.newPet("DEMO", Date.now()); pet.food = 40; prog = G.create(pet);
        list.textContent = "";
        steps.forEach(function (x, i) { list.append(el("li", { textContent: i + 1 + ". " + x[0] })); });
        b.textContent = "NEXT STEP";
      }
      var b = button("", function () {
        if (++at >= steps.length) return reset();
        var extra = steps[at][1](), li = list.children[at];
        li.classList.add("on");
        if (extra) li.textContent += " > " + extra;
        if (at === steps.length - 1) b.textContent = "START AGAIN";
      });
      p.append(b, list); reset();
    },
    away: function (box) {
      var out = el("div", { className: "controls" }), p = el("div", { className: "controls" }), note = el("p", { className: "out" });
      var time = slider("Game closed for", 0, 168, 8, 1, function (h) {
        var t = 1.8e12, pet = C.newPet("DEMO", t);
        C.advance(pet, t + h * 60 * C.MIN, dice(7));
        bars(out, { food: pet.food, fun: pet.fun, clean: pet.clean, energy: pet.energy, health: pet.health });
        note.textContent = "step ran " + h * 60 + " times to catch up.\n" + (pet.sick ? "It got sick, but it's alive.\n" : "") + "Poops: " + pet.poops;
      }, function (h) { return h < 24 ? h + " hours" : Math.floor(h / 24) + " days " + h % 24 + " hours"; });
      p.append(time, note); box.classList.add("wide"); box.append(p, out); time.start();
    },
    grow: function (box) {
      var s = stage(box, 2), p = panel(box);
      var time = slider("Age", 0, 5, 0, 0.25, function (d) {
        var st = C.stage(C.newPet("DEMO", 0), d * C.DAY);
        s.size = st.size; s.say(st.name, 1e9);
      }, function (d) { return d + " days"; });
      p.append(time); time.start();
    },
    weather: function (box) {
      var s = stage(box, 3), p = panel(box), out = el("p", { className: "out" });
      var mood = slider("Happiness", -100, 100, -60, 5, function (h) {
        s.state.happy = h; s.state.mood = h > 40 ? "HAPPY" : h > -20 ? "NEUTRAL" : "SAD";
      });
      p.append(mood, row([button("LIGHTNING", function () { s.nextBolt = 0; s.state.happy = mood.querySelector("input").value = -80; mood.start(); }),
        button("WIND", function () { s.gust = { t: performance.now(), dir: 1, y: 80 }; })]), out);
      mood.start();
      var timer = setInterval(function () {
        if (!out.isConnected) return clearInterval(timer);
        out.textContent = "Tier: " + ["fine", "meh", "storm"][Math.max(0, s.tier)] + "\nRaining: " + (s.raining ? "yes" : "no");
      }, 300);
    },
    tree: function (box) {
      var s = stage(box, 3, { tree: 1, fruit: 3 }), p = panel(box);
      var grow = slider("Hours since it was planted", 0, 24, 24, 1, function (h) { s.state.tree = h / 24; if (h < 24) s.state.fruit = 0; });
      p.append(grow, row([button("RIPEN AN APPLE", function () { if (s.state.tree >= 1) s.state.fruit = Math.min(3, s.state.fruit + 1); }),
        button("PICK THEM", function () {
          var pet = C.newPet("DEMO", 0);
          pet.tree = s.state.tree * C.TREE_GROW; pet.fruit = s.state.fruit;
          s.say(C.harvest(pet).msg, 3000); s.treeShakeAt = performance.now(); s.state.fruit = Math.floor(pet.fruit);
        })]));
      grow.start();
    },
    visitors: function (box) {
      var s = stage(box, 3), p = panel(box);
      function horse(barn) { if (s.party) s.endParty(); s.summonHorse(); s.horse.barn = barn; s.horse.t -= 3000; }
      p.append(row([button("HORSE", function () { horse(false); }), button("HORSE OR BARN?", function () { horse(true); }),
        button("PARTY PIG", function () { if (!s.party) s.startParty(); })]),
        el("p", { textContent: "The code in the game: up, up, down, down, left, right, left, right. Use the arrow keys, or swipe on the pig's screen." }));
    },
    hunt: play("hunt"), run: play("run"), spec: play("spec"),
    ranks: function (box) {
      var out = el("p", { className: "out" }), bar = el("div", { className: "controls" });
      var xp = slider("Total XP", 0, 37000, 500, 10, function (v) {
        var g = G.create(); g.xp = v;
        var l = G.level(g), max = l >= G.MAX_LEVEL, from = G.xpFor(l), to = G.xpFor(l + 1);
        out.textContent = "LEVEL " + l + "  " + G.title(g) + "\nClass " + G.className(g) + "\n" + (max ? "Top level!" : to - v + " XP to level " + (l + 1));
        bars(bar, { next: max ? 100 : (v - from) / (to - from) * 100 });
      });
      box.append(xp, bar, out); xp.start();
    },
    demands: function (box) {
      var list = el("ol", { className: "flow" }), d = new Date();
      function two(n) { return String(n).padStart(2, "0"); }
      var input = el("input", { type: "date", value: d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()) });
      function show() {
        var v = input.value.split("-").map(Number), g = G.create();
        if (v.length !== 3) return;
        g.day = v.join("-"); list.textContent = "";
        G.demands(g).forEach(function (x, i) {
          list.append(el("li", { className: "on", textContent: ["Gentle", "Firm", "Unreasonable"][i] + ": " + x.text + " (" + x.xp + " XP, " + x.truffles + (x.truffles > 1 ? " truffles)" : " truffle)") }));
        });
      }
      input.oninput = show;
      box.append(el("label", { className: "controls" }, ["Pick a day to see its demands", input]), list); show();
    },
    trophies: function (box) {
      var out = el("p", { className: "out" }), list = el("ol", { className: "flow", hidden: true });
      var g = G.create(), pet = C.newPet("DEMO", Date.now());
      g.day = "x";
      function send(e) {
        return function () {
          var news = G.event(g, pet, Object.assign({ hour: 12, stage: 0 }, e), Date.now());
          out.textContent = "event: " + JSON.stringify(e) + "\nnews: " + (news.join(", ") || "nothing new. Each trophy is only earned once.");
        };
      }
      G.TROPHIES.forEach(function (t) { list.append(el("li", { className: "on", textContent: t[1] + ": " + t[2] })); });
      box.append(el("p", { textContent: "Send an event and see what the trophy checks answer:" }),
        row([button("FEED CAKE", send({ type: "feed", id: "cake", n: 20 })), button("SCORE 25 IN A HUNT", send({ type: "game", kind: "hunt", n: 25, counts: true })),
          button("PET IN A STORM", send({ type: "pet", storm: true })), button("FEED AT 2AM", send({ type: "feed", id: "slop", n: 5, hour: 2 }))]), out,
        row([button("SHOW ALL 31 (SPOILERS)", function () { list.hidden = !list.hidden; this.textContent = list.hidden ? "SHOW ALL 31 (SPOILERS)" : "HIDE"; })]), list);
    },
    saving: function (box) {
      var pet = C.newPet("PORKCHOP", Date.now()), out = el("p", { className: "out" });
      var t = el("textarea", { rows: 9, spellcheck: false, value: JSON.stringify(pet, null, 1) });
      function check() {
        var p = null;
        try { p = C.sanitize(JSON.parse(t.value), Date.now()); } catch (e) { out.textContent = "Not readable at all: the game would start with a new pig."; return; }
        out.textContent = p ? "What the game keeps:\n" + ["name", "food", "fun", "clean", "energy", "health", "poops", "truffles"].map(function (k) {
          return k + ": " + p[k]; }).join("\n") : "Not a pig: the game would start with a new one.";
      }
      t.oninput = check;
      var left = el("div", { className: "controls" }, [el("label", {}, ["Edit this save and try to break it", t]),
        row([button("FOOD = 9999", function () { edit("food", 9999); }), button("HEALTH = \"hello\"", function () { edit("health", "hello"); }),
          button("99 POOPS", function () { edit("poops", 99); }), button("DAMAGE IT", function () { t.value = t.value.slice(0, 40); check(); }),
          button("RESET", function () { t.value = JSON.stringify(pet, null, 1); check(); })])]);
      function edit(k, v) {
        var o; try { o = JSON.parse(t.value); } catch (e) { o = Object.assign({}, pet); }
        o[k] = v; t.value = JSON.stringify(o, null, 1); check();
      }
      box.classList.add("wide"); box.append(left, out); check();
    },
    themes: function (box) {
      var s = stage(box, 4), p = panel(box), out = el("p", { className: "out" }), list = [], m;
      var re = /\["([^"]+)", (0x\w{4}), (0x\w{4})\]/g;
      while ((m = re.exec(window.SOURCE["js/game.js"]))) list.push([m[1], +m[2], +m[3]]);
      function parts(v) { return [v >> 11 & 31, v >> 5 & 63, v & 31]; }
      function css(v) { var c = parts(v); return "rgb(" + [c[0] * 255 / 31, c[1] * 255 / 63, c[2] * 255 / 31].map(Math.round).join(",") + ")"; }
      function pick(name) {
        var t = list.find(function (x) { return x[0] === name; }), c = parts(t[1]);
        s.fg = s.ink = css(t[1]); s.bg = css(t[2]);
        out.textContent = "0x" + t[1].toString(16).toUpperCase().padStart(4, "0") + "\nred " + c[0] + "/31, green " + c[1] + "/63, blue " + c[2] + "/31\n= " + css(t[1]) +
          "\nUnlocked at level " + G.THEME_LEVEL[list.indexOf(t)];
      }
      p.append(choice(list.map(function (t) { return t[0]; }), "P1NK", pick), out); pick("P1NK");
    },
    sound: function (box) {
      var text = window.SOURCE["js/game.js"], from = text.indexOf("var SFX = {"), sfx = text.slice(from, text.indexOf("};", from));
      var out = el("p", { className: "out", textContent: "Pick a sound to hear it and see its notes." }), re = /(\w+): (\[\[.*?\]\])/g, m, all = [], audio;
      function make(name, notes) {
        return button(name.toUpperCase(), function () {
          out.textContent = name + ":\n" + notes.map(function (n) { return n[0] + " Hz for " + n[1] + " ms"; }).join("\n");
          var AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          audio = audio || new AC(); audio.resume();
          var t = audio.currentTime + 0.01;
          notes.forEach(function (n) {
            var o = audio.createOscillator(), g = audio.createGain(), len = n[1] / 1000;
            o.type = "square"; o.frequency.value = n[0];
            g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
            o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + len); t += len;
          });
        });
      }
      while ((m = re.exec(sfx))) all.push(make(m[1], JSON.parse(m[2])));
      box.append(row(all), out);
    }
  };
})();
