// Draws the pig and its scene. Ported from the ASCII branch of the CYD Porkchop
// project (namespace Avatar): same frames, same 5x7 font, same filled body with the
// eye and snout cut out, same grass, walk, blink, sniff and breathing timings.
(function () {
  "use strict";

  var W = 320, H = 192;          // canvas pixels; the CYD is 320 px wide too
  var PX = 4;                    // one "fat pixel" of the scenery
  var GROUND = 188;              // top of the ground line
  var BLADES = 41, STRIDE = 8;

  // [ears, face, body] facing right. The left-facing frames mirror the face.
  var FACES = {
    NEUTRAL: [" ?  ? ", "o"], HAPPY:   [" ^  ^ ", "^"], EXCITED: [" !  ! ", "@"],
    HUNTING: [" |  | ", "="], SLEEPY:  [" v  v ", "-"], SAD:     [" .  . ", "T"],
    ANGRY:   [" \\  / ", "#"]
  };
  // Where the inside starts/ends on each font row of the ( and ) glyphs.
  var OPEN = [4, 3, 2, 2, 2, 3, 4], CLOSE = [1, 2, 3, 3, 3, 2, 1];

  function rand(a, b) { return a + Math.random() * (b - a); }
  function irand(a, b) { return Math.floor(rand(a, b)); }

  function Scene(canvas) {
    canvas.width = W; canvas.height = H;
    this.ctx = canvas.getContext("2d");
    this.fg = "#ff2452"; this.bg = "#000"; this.ink = this.fg; this.filled = true;
    this.size = 2; this.x = 60; this.faceRight = true;
    this.walk = null; this.moving = 0; this.jumpAt = -1e9; this.wiggleAt = -1e9;
    this.sniffAt = -1e9; this.sniffFor = 600; this.earAt = -1e9; this.blinkAt = -1e9;
    this.excitedUntil = 0; this.shakeAt = -1e9;
    var now = performance.now();
    this.nextBlink = now + 4000; this.nextLook = now + 3000; this.nextWalk = now + 9000;
    this.nextEar = now + 8000; this.nextSniff = now + 6000;
    this.parts = []; this.food = null; this.bubble = ""; this.bubbleUntil = 0;
    this.blades = []; this.stars = [];
    for (var i = 0; i < BLADES; i++) {
      this.blades.push({ h: irand(8, 26), lean: irand(-4, 5) });
    }
    for (i = 0; i < 16; i++) {
      this.stars.push({ x: irand(1, 79) * PX, y: irand(1, 22) * PX, p: rand(0, 6000) });
    }
  }

  var P = Scene.prototype;

  P.rect = function (x, y, w, h, c) {
    this.ctx.fillStyle = c;
    this.ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };

  P.char = function (ch, x, y, s, c) {
    var i = (ch.charCodeAt(0) - 32) * 10, font = window.CLAWD_FONT;
    if (i < 0 || i + 10 > font.length) return;
    this.ctx.fillStyle = c;
    for (var col = 0; col < 5; col++) {
      var bits = parseInt(font.substr(i + col * 2, 2), 16);
      for (var row = 0; row < 8; row++) {
        if (bits >> row & 1) this.ctx.fillRect(x + col * s, y + row * s, s, s);
      }
    }
  };

  P.text = function (str, x, y, s, c) {
    for (var i = 0; i < str.length; i++) this.char(str[i], x + i * 6 * s, y, s, c);
  };

  // --- pig -------------------------------------------------------------
  P.pigWidth = function () { return 36 * this.size; };
  P.maxX = function () { return W - this.pigWidth() - 6 * this.size; };
  P.minX = function () { return 6 * this.size; };

  P.pigLine = function (line, x, y, kind) {
    var ts = this.size, cw = 6 * ts, lh = Math.floor(22 * ts / 3), bump = Math.round(ts * 0.75);
    var open = line.indexOf("("), close = line.lastIndexOf(")");
    if (open >= 0) {
      var inside = this.filled ? this.ink : this.bg;
      var lx = x + open * cw, rx = x + close * cw;
      for (var r = 0; r < 7; r++) {
        var x0 = lx + OPEN[r] * ts, x1 = rx + CLOSE[r] * ts;
        this.rect(x0, y + r * ts, x1 - x0, r < 6 ? ts : lh - 6 * ts, inside);
      }
      if (this.filled && kind === 1) {
        var bw = Math.round(75 * ts / 4);
        this.rect((lx + rx + cw) / 2 - bw / 2, y - bump, bw, bump, this.ink);
      } else if (this.filled && kind === 2) {
        this.rect(lx + OPEN[6] * ts, y + lh, rx + CLOSE[6] * ts - lx - OPEN[6] * ts, bump, this.ink);
      }
    }
    var eye = kind === 1 ? (this.faceRight ? 1 : 4) : -1;
    for (var i = 0; i < line.length; i++) {
      if (line[i] === " ") continue;
      var isIn = open >= 0 && i > open && i < close;
      var c = this.ink;
      if (isIn && this.filled) c = this.bg;
      else if (i === eye) c = this.fg;
      this.char(line[i], x + i * cw, y, ts, c);
    }
  };

  P.pigTop = function () {
    var ts = this.size;
    return GROUND + 3 - 3 * Math.floor(22 * ts / 3) - Math.round(ts * 0.75);
  };

  P.drawPig = function (now, mood) {
    var ts = this.size, lh = Math.floor(22 * ts / 3), right = this.faceRight, dy = 0, dx = 0;
    var jt = (now - this.jumpAt) / 400;
    var walking = this.walk || this.moving;
    if (jt >= 0 && jt < 1) dy = -4 * jt * (1 - jt) * 5 * ts;
    else if (walking) dy = [0, -4, -1, -3][Math.floor(now / 80) % 4];
    else if (!this.still) dy = -Math.floor((1500 - Math.abs(now % 3000 - 1500)) * 3 / 1500);
    if (now - this.shakeAt < 400) dx = Math.floor(now / 50) % 2 ? 3 : -3;

    var x = Math.round(this.x + dx), y = Math.round(this.pigTop() + dy);
    var face = FACES[mood], ears = face[0], eye = face[1];
    if (now - this.earAt < 120) ears = " ^  ^ ";
    if (now - this.blinkAt < 150) eye = "-";
    var nose = "00", st = now - this.sniffAt;
    if (st < this.sniffFor) nose = ["oo", "oO", "Oo"][Math.floor(st / 100) % 3];

    var tail = now - this.wiggleAt < 800 && Math.floor(now / 120) % 2 ? "~" : "z";
    this.pigLine(ears, x, y - Math.round(5 * ts / 4), 0);
    this.pigLine(right ? "(" + eye + " " + nose + ")" : "(" + nose + " " + eye + ")", x, y + lh, 1);
    if (right) this.pigLine(tail + "(    )", x - 6 * ts, y + 2 * lh, 2);
    else this.pigLine("(    )" + tail, x, y + 2 * lh, 2);
  };

  // --- scenery -----------------------------------------------------------
  P.fatLine = function (x1, y1, x2, y2, c) {
    var gx1 = Math.floor(x1 / PX), gy1 = Math.floor(y1 / PX);
    var gx2 = Math.floor(x2 / PX), gy2 = Math.floor(y2 / PX);
    var dx = Math.abs(gx2 - gx1), dy = Math.abs(gy2 - gy1);
    var sx = gx1 < gx2 ? 1 : -1, sy = gy1 < gy2 ? 1 : -1, err = dx - dy;
    for (;;) {
      this.rect(gx1 * PX, gy1 * PX, PX, PX, c);
      if (gx1 === gx2 && gy1 === gy2) break;
      var e2 = 2 * err;
      if (e2 > -dy) { err -= dy; gx1 += sx; }
      if (e2 < dx) { err += dx; gy1 += sy; }
    }
  };

  P.drawGrass = function (now) {
    this.rect(0, GROUND, W, PX, this.fg);
    var ts = this.size, left = this.x + 3 * ts, right = this.x + 33 * ts;
    var mid = (left + right) / 2, half = (right - left) / 2;
    var onGround = now - this.jumpAt > 400 && !this.hidePig;
    for (var i = 0; i < BLADES; i++) {
      var b = this.blades[i], cx = i * STRIDE, h = b.h * (0.3 + 0.175 * ts), lean = b.lean;
      var wave = (now + i * 197) % 2500;
      if (!this.still) lean += ((wave < 1250 ? wave - 625 : 1875 - wave) * PX) / 625;
      var under = onGround && cx >= left && cx <= right;
      if (under) {
        var bend = 1 - Math.abs(cx - mid) / half;
        h = Math.max(PX, h * (1 - 0.7 * bend));
        lean = b.lean + (cx < mid ? -5 : 5) * bend;
      }
      this.fatLine(cx, GROUND, cx + lean, GROUND - h, under && this.filled ? this.bg : this.fg);
    }
  };

  var POOP = ["...#...", "..##...", "..####.", ".#.##..", ".######", "#######"];
  var TRUFFLE = [".##.", "####", "#.##", ".##."];
  var APPLE = ["..#.", "####", "####", ".##."];
  var CAKE = [".#.#.", "#####", "#...#", "#####"];
  var SLOP = ["#...#", "#####", ".###."];
  var SPRITES = { slop: SLOP, apple: APPLE, truffle: TRUFFLE, cake: CAKE };

  P.sprite = function (rows, x, y, s, c) {
    for (var r = 0; r < rows.length; r++) {
      for (var i = 0; i < rows[r].length; i++) {
        if (rows[r][i] === "#") this.rect(x + i * s, y + r * s, s, s, c);
      }
    }
  };

  P.drawPoops = function (now, n) {
    for (var i = 0; i < n; i++) {
      var x = [284, 8, 244, 48][i], y = GROUND - 24, w = this.still ? 0 : Math.floor(now / 400 + i) % 2;
      this.rect(x - 4, y - 8, 36, 32, this.bg);     // clears the grass behind it
      this.sprite(POOP, x, y, PX, this.fg);
      this.sprite(w ? ["#...#", ".#.#."] : [".#.#.", "#...#"], x + 4, y - 16, PX, this.fg);
    }
  };

  P.drawStars = function (now) {
    for (var i = 0; i < this.stars.length; i++) {
      var s = this.stars[i];
      if (this.still || (now + s.p) % 6000 > 700) this.rect(s.x, s.y, 2, 2, this.fg);
    }
  };

  // Text particles: hearts, bubbles, crumbs, Zs.
  P.burst = function (chars, n, spread) {
    var cx = this.x + this.pigWidth() / 2, top = this.pigTop();
    for (var i = 0; i < n; i++) {
      this.parts.push({
        ch: chars[irand(0, chars.length)], x: cx + rand(-spread, spread), y: top + rand(0, 40),
        vx: rand(-12, 12), vy: rand(-45, -15), t: performance.now(), life: rand(700, 1500)
      });
    }
    if (this.parts.length > 80) this.parts.splice(0, this.parts.length - 80);
  };

  P.drawParts = function (now) {
    var self = this;
    this.parts = this.parts.filter(function (p) { return now - p.t < p.life; });
    this.parts.forEach(function (p) {
      var t = (now - p.t) / 1000;
      self.char(p.ch, Math.round(p.x + p.vx * t), Math.round(p.y + p.vy * t), 2, self.fg);
    });
  };

  P.say = function (text, ms) {
    this.bubble = text;
    this.bubbleUntil = performance.now() + (ms || 5000);
  };

  P.drawBubble = function (now) {
    if (!this.bubble || now > this.bubbleUntil) return;
    var lines = [""];
    this.bubble.split(" ").forEach(function (w) {
      var l = lines.length - 1;
      if (lines[l] && lines[l].length + w.length + 1 > 24) lines.push(w);
      else lines[l] += (lines[l] ? " " : "") + w;
    });
    lines = lines.slice(0, 3);
    var chars = Math.max.apply(null, lines.map(function (l) { return l.length; }));
    var w = chars * 12 + 16, h = lines.length * 18 + 10;
    var head = this.x + this.pigWidth() / 2;
    var x = Math.round(Math.max(4, Math.min(W - w - 4, head - w / 2)));
    var y = Math.max(4, this.pigTop() - h - 22);
    this.rect(x + 2, y, w - 4, h, this.fg);
    this.rect(x, y + 2, w, h - 4, this.fg);
    this.rect(head - 4, y + h, 8, 4, this.fg);
    this.rect(head - 2, y + h + 4, 4, 4, this.fg);
    for (var i = 0; i < lines.length; i++) this.text(lines[i], x + 9, y + 7 + i * 18, 2, this.bg);
  };

  // --- reactions -----------------------------------------------------------
  P.jump = function () { this.jumpAt = performance.now(); };
  P.wiggle = function () { this.wiggleAt = performance.now(); };
  P.excite = function (ms) { this.excitedUntil = performance.now() + ms; };
  P.shake = function () { this.shakeAt = performance.now(); };
  P.eat = function (id) {
    var now = performance.now();
    this.walk = null;
    this.food = { sprite: SPRITES[id], t: now };
    this.sniffAt = now; this.sniffFor = 1800;
  };

  P.drawFood = function (now) {
    if (!this.food) return;
    var t = now - this.food.t;
    if (t > 1800) { this.food = null; this.sniffFor = 600; return; }
    var rows = this.food.sprite.slice(Math.floor(t / 1800 * this.food.sprite.length));
    var x = this.faceRight ? this.x + this.pigWidth() + 6 : this.x - 26;
    x = Math.max(0, Math.min(W - 20, x));
    var y = GROUND - rows.length * PX;
    this.rect(x - 4, GROUND - 32, 28, 32, this.bg);
    this.sprite(rows, x, y, PX, this.fg);
  };

  // --- idle behaviour -----------------------------------------------------
  P.idle = function (now, mood, asleep) {
    if (this.walk) {
      var t = (now - this.walk.t) / this.walk.ms;
      if (t >= 1) { this.x = this.walk.to; this.walk = null; }
      else {
        var e = t * t * (3 - 2 * t);
        this.x = this.walk.from + (this.walk.to - this.walk.from) * e;
      }
    }
    this.x = Math.max(this.minX(), Math.min(this.maxX(), this.x));
    if (asleep) {
      this.walk = null;
      if (now > this.nextLook) {
        this.nextLook = now + 1400;
        this.parts.push({ ch: "z", x: this.x + this.pigWidth() * 0.7, y: this.pigTop() - 8,
          vx: 8, vy: -16, t: now, life: 2600 });
      }
      return;
    }
    if (now > this.nextBlink) { this.blinkAt = now; this.nextBlink = now + rand(3000, 7000); }
    if (now > this.nextEar) { this.earAt = now; this.nextEar = now + rand(8000, 15000); }
    if (now > this.nextSniff && !this.food) { this.sniffAt = now; this.nextSniff = now + rand(6000, 16000); }
    if (this.walk || this.food) return;
    if (now > this.nextLook) { this.faceRight = !this.faceRight; this.nextLook = now + rand(3000, 11000); }
    if (now > this.nextWalk && !this.still) {
      var to = rand(this.minX(), this.maxX()), d = Math.abs(to - this.x);
      if (d > 30) {
        this.faceRight = to > this.x;
        this.walk = { from: this.x, to: to, t: now, ms: 500 + d * 12 };
      }
      this.nextWalk = now + (mood === "SAD" ? rand(20000, 40000) : rand(8000, 22000));
    }
  };

  // s: {mood, asleep, poops, night, dead}
  P.draw = function (now, s) {
    this.hidePig = s.dead;
    this.rect(0, 0, W, H, this.bg);
    if (s.night || s.asleep || s.dead) this.drawStars(now);
    if (s.dead) {
      this.drawGrass(now);
      this.rect(124, 108, 72, 80, this.fg);
      this.rect(132, 100, 56, 8, this.fg);
      this.text("RIP", 142, 118, 2, this.bg);
      this.text("(00)", 136, 142, 2, this.bg);
      return;
    }
    this.idle(now, s.mood, s.asleep);
    this.drawPig(now, now < this.excitedUntil && !s.asleep ? "EXCITED" : s.mood);
    this.drawGrass(now);
    this.drawPoops(now, s.poops);
    this.drawFood(now);
    this.drawParts(now);
    this.drawBubble(now);
  };

  // --- truffle hunt mini-game ---------------------------------------------
  // Catch truffles (1) and golden $ (5), dodge X (-3). 30 seconds.
  P.startHunt = function (onEvent) {
    var now = performance.now();
    this.walk = null; this.food = null; this.parts = []; this.bubble = "";
    this.hunt = { left: 30, last: now, next: 0.6, score: 0, items: [], target: this.x, dir: 0, on: onEvent };
    this.realSize = this.size;
    this.size = Math.min(3, this.size);
  };

  P.endHunt = function () {
    var score = this.hunt.score;
    this.hunt = null; this.moving = 0; this.size = this.realSize;
    this.nextWalk = performance.now() + 8000;
    return score;
  };

  // Returns false when the time is up.
  P.drawHunt = function (now) {
    var h = this.hunt, dt = Math.min(0.05, (now - h.last) / 1000), self = this;
    h.last = now; h.left -= dt; h.next -= dt;
    var min = 0, max = W - this.pigWidth(), speed = 230 * dt;
    if (h.dir) h.target = Math.max(min, Math.min(max, this.x + h.dir * 40));
    var d = Math.max(min, Math.min(max, h.target)) - this.x;
    this.moving = Math.abs(d) > 1 ? 1 : 0;
    if (this.moving) { this.faceRight = d > 0; this.x += Math.sign(d) * Math.min(speed, Math.abs(d)); }

    var hard = 1 - h.left / 30;
    if (h.next <= 0) {
      var r = Math.random();
      h.items.push({ x: irand(8, W - 24), y: 24, v: rand(60, 90) + hard * 70,
        kind: r < 0.07 ? "gold" : r < 0.32 + hard * 0.12 ? "bad" : "good" });
      h.next = rand(0.45, 0.8) - hard * 0.25;
    }
    var top = this.pigTop(), l = this.x, rgt = this.x + this.pigWidth();
    h.items = h.items.filter(function (it) {
      it.y += it.v * dt;
      if (it.y + 14 > top + 6 && it.y < GROUND - 8 && it.x + 14 > l && it.x < rgt) {
        h.score = Math.max(0, h.score + (it.kind === "good" ? 1 : it.kind === "gold" ? 5 : -3));
        if (it.kind === "bad") self.shake(); else self.excite(300);
        h.on(it.kind);
        return false;
      }
      return it.y < GROUND - 12;
    });

    this.rect(0, 0, W, H, this.bg);
    this.drawPig(now, now < this.excitedUntil ? "EXCITED" : "HUNTING");
    this.drawGrass(now);
    h.items.forEach(function (it) {
      if (it.kind === "good") self.sprite(TRUFFLE, it.x, it.y, PX, self.fg);
      else self.char(it.kind === "gold" ? "$" : "X", it.x, Math.round(it.y), 3, self.fg);
    });
    this.text("SCORE " + h.score, 6, 5, 2, this.fg);
    var tl = Math.max(0, Math.ceil(h.left)) + "s";
    this.text(tl, W - 6 - tl.length * 12, 5, 2, this.fg);
    return h.left > 0;
  };

  window.ClawdScene = Scene;
  window.ClawdScene.W = W;
})();
