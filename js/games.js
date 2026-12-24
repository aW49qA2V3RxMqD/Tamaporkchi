// The mini-games. Adds to the scene from pig.js.
// scene.game is {kind, score, ...} while one runs; drawGame returns false when it is over.
(function () {
  "use strict";

  var P = window.PorkScene.prototype, W = 320, H = 192, PX = 4, GROUND = 188;
  var TRUFFLE = [".##.", "####", "#.##", ".##."];

  function rand(a, b) { return a + Math.random() * (b - a); }

  // on(what) is called for sounds: "good", "gold", "bad" or "jump".
  P.startGame = function (kind, on) {
    var now = performance.now();
    this.walk = null; this.food = null; this.parts = []; this.bubble = ""; this.horse = null;
    this.realSize = this.size; this.realX = this.x;
    this.size = kind === "hunt" ? Math.min(3, this.size) : 2;
    this.lift = 0; this.scroll = 0;
    var g = this.game = { kind: kind, score: 0, last: now, on: on };
    if (kind === "hunt") { g.left = 30; g.next = 0.6; g.items = []; g.target = this.x; g.dir = 0; }
    if (kind === "run") { g.speed = 170; g.vy = 0; g.next = 1.4; g.things = []; g.dist = 0; this.x = 36; this.faceRight = true; }
    if (kind === "spec") { g.lives = 3; g.round = 0; g.t = 0; this.x = 24; this.faceRight = true; nextSignal(g); }
  };

  P.endGame = function () {
    var g = this.game;
    this.game = null; this.moving = 0; this.lift = 0; this.scroll = 0;
    this.size = this.realSize;
    if (g.kind !== "hunt") this.x = this.realX;
    this.nextWalk = performance.now() + 8000;
    return { kind: g.kind, score: Math.floor(g.score) };
  };

  P.drawGame = function (now) {
    var g = this.game, dt = Math.max(0, Math.min(0.05, (now - g.last) / 1000));  // frame times can precede the start
    g.last = now;
    this.rect(0, 0, W, H, this.bg);
    return this[g.kind + "Frame"](g, now, dt);
  };

  // Tap, click, space or up.
  P.pressGame = function () {
    var g = this.game;
    if (g.kind === "run" && this.lift <= 0) { g.vy = 360; this.lift = 0.1; g.on("jump"); }
    if (g.kind === "spec" && !g.pause) judge(this, g);
  };

  P.hud = function (left, right) {
    this.text(left, 6, 5, 2, this.fg);
    this.text(right, W - 6 - right.length * 12, 5, 2, this.fg);
  };

  // --- truffle hunt: catch truffles (1) and golden $ (5), dodge X (-3), 30 seconds -----
  P.huntFrame = function (g, now, dt) {
    var self = this, min = 0, max = W - this.pigWidth(), speed = 230 * dt;
    g.left -= dt; g.next -= dt;
    if (g.dir) g.target = Math.max(min, Math.min(max, this.x + g.dir * 40));
    var d = Math.max(min, Math.min(max, g.target)) - this.x;
    this.moving = Math.abs(d) > 1 ? 1 : 0;
    if (this.moving) { this.faceRight = d > 0; this.x += Math.sign(d) * Math.min(speed, Math.abs(d)); }

    var hard = 1 - g.left / 30;
    if (g.next <= 0) {
      var r = Math.random();
      g.items.push({ x: Math.floor(rand(8, W - 24)), y: 24, v: rand(60, 90) + hard * 70,
        kind: r < 0.07 ? "gold" : r < 0.32 + hard * 0.12 ? "bad" : "good" });
      g.next = rand(0.45, 0.8) - hard * 0.25;
    }
    var top = this.pigTop(), l = this.x, rgt = this.x + this.pigWidth();
    g.items = g.items.filter(function (it) {
      it.y += it.v * dt;
      if (it.y + 14 > top + 6 && it.y < GROUND - 8 && it.x + 14 > l && it.x < rgt) {
        g.score = Math.max(0, g.score + (it.kind === "good" ? 1 : it.kind === "gold" ? 5 : -3));
        if (it.kind === "bad") self.shake(); else self.excite(300);
        g.on(it.kind);
        return false;
      }
      return it.y < GROUND - 12;
    });

    this.drawPig(now, now < this.excitedUntil ? "EXCITED" : "HUNTING");
    this.drawGrass(now);
    g.items.forEach(function (it) {
      if (it.kind === "good") self.sprite(TRUFFLE, it.x, it.y, PX, self.fg);
      else self.char(it.kind === "gold" ? "$" : "X", it.x, Math.round(it.y), 3, self.fg);
    });
    this.hud("SCORE " + g.score, Math.max(0, Math.ceil(g.left)) + "s");
    return g.left > 0;
  };

  // --- warhog: run and jump over the antennas. One bump ends it ----------------------
  P.runFrame = function (g, now, dt) {
    var self = this;
    g.speed = Math.min(290, g.speed + 2.2 * dt);
    g.dist += g.speed * dt; g.score = g.dist / 10;
    this.scroll = g.dist;
    if (this.lift > 0) {
      g.vy -= 950 * dt;
      this.lift = Math.max(0, this.lift + g.vy * dt);
    }
    this.moving = this.lift > 0 ? 0 : 1;
    g.next -= dt;
    if (g.next <= 0) {
      g.things.push({ x: W + 10, h: 12 + 4 * Math.floor(rand(0, 3)), w: Math.random() < 0.3 ? 16 : 8 });
      g.next = rand(0.95, 1.8);
    }
    // The hit box is smaller than the pig, so a near miss is a miss.
    var l = this.x + 14, r = this.x + this.pigWidth() - 14, hit = false;
    g.things = g.things.filter(function (o) {
      o.x -= g.speed * dt;
      if (o.x < r && o.x + o.w > l && self.lift < o.h - 2) hit = true;
      return o.x > -30;
    });
    this.drawPig(now, this.lift > 0 ? "EXCITED" : "HUNTING");
    this.drawGrass(now);
    g.things.forEach(function (o) {
      var top = GROUND - o.h - 6;
      self.rect(o.x - 6, top - 10, o.w + 12, o.h + 16, self.bg);
      self.rect(o.x, top, o.w, o.h + 6, self.fg);
      self.rect(o.x - 4, top, o.w + 8, 4, self.fg);
      self.rect(o.x + o.w / 2 - 1, top - 8, 2, 8, self.fg);
    });
    this.hud(Math.floor(g.score) + "m", "JUMP!");
    if (hit) g.on("bad");
    return !hit;
  };

  // --- spectrum: stop the signal inside the brackets. Three misses end it ----------------
  function nextSignal(g) {
    g.round++; g.t = 0; g.pause = 0;
    g.zone = rand(70, W - 70);
    g.half = Math.max(9, 24 - g.round);
    g.rate = 1.5 + g.round * 0.13;
    g.phase = rand(0, 6.28);
  }
  function signalX(g) { return W / 2 + Math.sin(g.phase + g.t * g.rate) * (W / 2 - 20); }
  function judge(s, g) {
    var off = Math.abs(signalX(g) - g.zone);
    g.pause = 0.7;
    if (off <= g.half) {
      var perfect = off <= 4;
      g.score += perfect ? 2 : 1; g.msg = perfect ? "PERFECT +2" : "LOCKED +1";
      s.excite(700); g.on(perfect ? "gold" : "good");
    } else { g.lives--; g.msg = "MISSED"; s.shake(); g.on("bad"); }
  }
  P.specFrame = function (g, now, dt) {
    if (g.pause) {
      g.pause -= dt;
      if (g.pause <= 0) {
        if (g.lives <= 0) return false;
        nextSignal(g);
      }
    } else {
      g.t += dt;
      if (g.t > 9) { g.lives--; g.pause = 0.7; g.msg = "TOO SLOW"; this.shake(); g.on("bad"); }
    }
    var sx = signalX(g), base = 122;
    for (var x = 2; x < W; x += 6) {
      var u = (x + 2 - sx) / 11, lobe = Math.abs(u) < 0.01 ? 1 : Math.abs(Math.sin(u * 1.6) / (u * 1.6));
      var h = 4 + 72 * lobe + (this.still ? 2 : (Math.sin(x * 12.9 + Math.floor(now / 90) * 7.3) + 1) * 3);
      this.rect(x, base - h, 4, h, this.fg);
    }
    this.rect(0, base + 2, W, 2, this.fg);
    var l = g.zone - g.half - 3, r = g.zone + g.half;
    this.rect(l, 32, 3, base - 32, this.fg); this.rect(r, 32, 3, base - 32, this.fg);
    this.rect(l, 32, 9, 3, this.fg); this.rect(r - 6, 32, 9, 3, this.fg);
    this.char("^", Math.round(g.zone) - 5, base + 7, 2, this.fg);
    this.drawPig(now, now < this.excitedUntil ? "EXCITED" : "HUNTING");
    this.drawGrass(now);
    if (g.pause) this.text(g.msg, 150, 146, 2, this.fg);
    this.hud("SCORE " + g.score, "LIVES " + Math.max(0, g.lives));
    return true;
  };
})();
