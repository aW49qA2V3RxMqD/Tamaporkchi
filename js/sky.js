// Everything around the pig: mood weather, the fruit tree, the horse and the party.
// Adds to the scene from pig.js. Weather tiers follow M5PORKCHOP's (piglet/weather.cpp).
(function () {
  "use strict";

  var P = window.PorkScene.prototype, W = 320, H = 192, PX = 4, GROUND = 188;
  var TREE_X = 288;

  function rand(a, b) { return a + Math.random() * (b - a); }

  P.initSky = function () {
    var i, now = performance.now();
    this.tier = -1; this.raining = false; this.happy = 100;
    this.clouds = []; this.drops = []; this.gust = null; this.horse = null; this.party = null;
    this.toasts = []; this.toastAt = 0;
    this.nextGust = now + 12000; this.nextBolt = now + 15000; this.boltAt = -1e9; this.skyAt = now;
    this.nextHorse = now + rand(60000, 240000);
    for (i = 0; i < 8; i++) {
      var puffs = [];
      for (var k = 0; k < 4; k++) puffs.push({ dx: (k - 1.5) * 11, dy: rand(-4, 4), r: rand(7, 12) });
      this.clouds.push({ x: (i * 3 % 8) * 45 + rand(0, 20), y: rand(14, 28), puffs: puffs, scale: 0 });
    }
    for (i = 0; i < 25; i++) this.drops.push({ x: rand(0, W), y: rand(30, GROUND), v: rand(220, 340) });
  };

  // --- weather ----------------------------------------------------------------
  // Same tiers as the original, with the same hysteresis: 0 fine, 1 meh, 2 storm.
  function nextTier(h, tier) {
    if (tier < 0) return h <= -40 ? 2 : h <= -20 ? 1 : 0;
    if (tier === 0) return h <= -45 ? 2 : h <= -25 ? 1 : 0;
    if (tier === 1) return h <= -45 ? 2 : h > -15 ? 0 : 1;
    return h > -15 ? 0 : h > -35 ? 1 : 2;
  }

  P.updateSky = function (now, happy) {
    var dt = Math.max(0, Math.min(0.1, (now - this.skyAt) / 1000)), self = this;
    this.skyAt = now; this.happy = happy;
    var tier = nextTier(happy, this.tier);
    if (tier !== this.tier) {
      this.tier = tier;
      this.raining = tier === 2 || (tier === 1 && Math.random() < 0.5);
    }
    var want = this.raining ? 8 : Math.max(0, Math.min(8, Math.round((50 - happy) / 130 * 8)));
    this.clouds.forEach(function (c, i) {
      c.scale = Math.max(0, Math.min(1, c.scale + (i < want ? 1 : -1) * dt / 2));
      if (!self.still) c.x = (c.x + dt * (2 + i % 3)) % (W + 80);
    });
    if (this.raining && !this.still) {
      this.drops.forEach(function (d) {
        d.y += d.v * dt;
        if (d.y > GROUND - 8) { d.y = rand(28, 40); d.x = rand(0, W); }
      });
    }
    if (tier >= 1 && now > this.nextGust && !this.still) {
      this.gust = { t: now, dir: Math.random() < 0.5 ? -1 : 1, y: rand(60, 130) };
      this.nextGust = now + rand(15000, 30000);
    }
    if (this.gust && now - this.gust.t > 1800) this.gust = null;
    if (tier === 2 && now > this.nextBolt) {
      this.boltAt = now; this.boltX = rand(40, 280);
      this.nextBolt = now + rand(30000, 60000);
      if (this.onThunder) this.onThunder();
      if (now - this.jumpAt > 500) this.shake();
    }
  };

  // Lightning swaps the colours. At most two flashes, half a second apart: fast
  // flicker can trigger seizures. None at all with "reduce motion".
  P.flashing = function (now) {
    var t = now - this.boltAt;
    return !this.still && (t < 120 || (t > 520 && t < 620));
  };

  function puff(s, cx, cy, r, c) {
    cx = Math.round(cx / 2) * 2; cy = Math.round(cy / 2) * 2; r = Math.round(r / 2) * 2;
    if (r < 2) return;
    var inset = Math.round(r / 2);
    s.rect(cx - r, cy - r + inset, r * 2, r * 2 - inset * 2, c);
    s.rect(cx - r + inset, cy - r, (r - inset) * 2, r * 2, c);
  }

  P.drawWeather = function (now) {
    var self = this, big = this.raining ? 1.4 : 1;
    if (now - this.boltAt < 700) {
      var x = Math.round(this.boltX), y = 36;
      [[0, 20], [-10, 16], [4, 26], [-8, 20]].forEach(function (s) {
        self.fatLine(x, y, x + s[0], y + s[1], self.fg); x += s[0]; y += s[1];
      });
    }
    this.clouds.forEach(function (c) {
      if (c.scale <= 0) return;
      c.puffs.forEach(function (p) { puff(self, c.x - 40 + p.dx * big, c.y + p.dy, p.r * c.scale * big, self.fg); });
    });
    if (this.raining) this.drops.forEach(function (d) { self.rect(d.x, d.y, 2, 6, self.fg); });
    if (this.gust) {
      var t = (now - this.gust.t) / 1800;
      for (var i = 0; i < 6; i++) {
        var gx = (this.gust.dir > 0 ? -60 : W + 20) + this.gust.dir * (t * 480 - i * 14);
        this.rect(gx, this.gust.y + (i * 23) % 50, 20, 2, this.fg);
      }
    }
  };
  // Extra lean for the grass while the wind blows.
  P.windLean = function (now) {
    return this.gust ? this.gust.dir * 9 * Math.sin((now - this.gust.t) / 1800 * Math.PI) : 0;
  };

  // --- fruit tree ----------------------------------------------------------------
  // grow: 0 to 1. fruit: ripe apples, 0 to 3.
  P.drawTree = function (now, grow, fruit) {
    if (grow <= 0) return;
    var h = 10 + 74 * grow, c = this.fg, sway = this.still ? 0 : Math.sin(now / 950) * 3 + this.windLean(now) / 2;
    if (now - this.treeShakeAt < 400) sway += Math.floor(now / 50) % 2 ? 4 : -4;
    var top = GROUND - h, x = TREE_X;
    this.fatLine(x, GROUND, x + sway, top, c);
    if (grow > 0.35) this.fatLine(x + 4, GROUND, x + 4 + sway, top + h * 0.3, c);
    if (grow > 0.2) {
      var r = 26 * grow;
      this.fatLine(x + sway / 2, top + h * 0.45, x - r * 0.8 + sway, top + h * 0.1, c);
      this.fatLine(x + sway / 2, top + h * 0.35, x + r * 0.8 + sway, top + h * 0.05, c);
      // Leaves: a round crown of dots, open enough for the apples to show.
      var cx = x + sway, cy = top + 2;
      for (var gy = -7; gy <= 7; gy++) {
        for (var gx = -7; gx <= 7; gx++) {
          var d = Math.sqrt(gx * gx + gy * gy) * PX;
          if (d > r || (gx + gy) % 2 || (d < r * 0.6 && (gx * 5 + gy * 3) % 4)) continue;
          this.rect(Math.round(cx / PX) * PX + gx * PX, Math.round(cy / PX) * PX + gy * PX, PX, PX, c);
        }
      }
      var spots = [[-14, 2], [6, -12], [8, 10]];
      for (var i = 0; i < fruit; i++) {
        var ax = Math.round(cx + spots[i][0]), ay = Math.round(cy + spots[i][1]);
        this.rect(ax - 4, ay - 2, 20, 18, this.bg);
        this.sprite(["..#.", "####", "####", ".##."], ax, ay, 3, c);
      }
    }
  };
  P.onTree = function (x, y, grow) { return grow > 0.2 && x > 256 && y > GROUND - 40 - 80 * grow; };

  // --- the horse. or the barn -------------------------------------------------------
  var HORSE_R = ["     /\\__ ", "~___/  o_)", " (    )   ", " ||  ||   "];
  var HORSE_L = [" __/\\     ", "(_o  \\___~", "   (    ) ", "   ||  || "];
  var BARN = ["    /\\    ", "   /  \\   ", "  | [] |  ", "  |_[]_|  "];

  P.summonHorse = function () {
    var right = Math.random() < 0.5;
    this.horse = { t: performance.now(), right: right, barn: Math.random() < 0.35 };
  };
  P.updateHorse = function (now, welcome) {
    if (!this.horse) {
      if (now < this.nextHorse) return;
      this.nextHorse = now + rand(240000, 720000);
      if (welcome) this.summonHorse();
      return;
    }
    if (now - this.horse.t > 16000) this.horse = null;
  };
  P.horseX = function (now) {
    var t = (now - this.horse.t) / 16000, x = -120 + t * (W + 120);
    return Math.round(this.horse.right ? x : W - 120 - x);
  };
  P.drawHorse = function (now) {
    if (!this.horse) return;
    var x = this.horseX(now), t = (now - this.horse.t) / 16000;
    // Halfway across, it may turn out to have been the barn all along.
    var art = this.horse.barn && t > 0.4 && t < 0.6 ? BARN : this.horse.right ? HORSE_R : HORSE_L;
    var bob = art === BARN || this.still ? 0 : Math.floor(now / 200) % 2 * 2;
    for (var i = 0; i < art.length; i++) this.text(art[i], x, GROUND - 62 + i * 15 - bob, 2, this.fg);
  };
  P.onHorse = function (x, y) {
    if (!this.horse) return false;
    var hx = this.horseX(performance.now());
    return x > hx - 6 && x < hx + 126 && y > GROUND - 74;
  };

  // --- news bar ---------------------------------------------------------------------
  P.toast = function (text) { if (this.toasts.length < 12) this.toasts.push(text); };
  P.drawToast = function (now) {
    if (!this.toasts.length) return;
    if (!this.toastAt) this.toastAt = now;
    if (now - this.toastAt > 2600) { this.toasts.shift(); this.toastAt = 0; return; }
    var s = this.toasts[0].slice(0, 26), w = s.length * 12;
    this.rect(0, 0, W, 28, this.bg);
    this.rect(0, 0, W, 24, this.fg);
    this.text(s, Math.round((W - w) / 2) + 1, 5, 2, this.bg);
  };

  // --- party pig ---------------------------------------------------------------------
  P.startParty = function () {
    var bits = [];
    for (var i = 0; i < 24; i++) bits.push({ x: rand(0, W), y: rand(-H, H), v: rand(40, 110), hue: rand(0, 360) });
    this.party = { t: performance.now(), bits: bits, x: this.x, right: this.faceRight };
    this.walk = null;
  };
  P.endParty = function () {
    this.x = this.party.x; this.faceRight = this.party.right; this.party = null;
  };
  // Slow colour drift instead of a strobe, like the CYD version.
  P.drawParty = function (now) {
    var p = this.party, t = now - p.t, self = this, fg = this.fg, bg = this.bg, ink = this.ink;
    if (t > 15000) { this.endParty(); return false; }
    this.bg = "hsl(" + Math.floor(t / 28) % 360 + ",70%,28%)";
    this.fg = this.ink = "#fff";
    this.rect(0, 0, W, H, this.bg);
    p.bits.forEach(function (b) {
      var y = self.still ? (b.y + H) / 2 : (b.y + H + b.v * t / 1000) % (H + 10) - 8;
      self.rect(b.x, y, 4, 4, "hsl(" + b.hue + ",90%,65%)");
    });
    var cat = (t % 6000) / 6000 * (W + 100) - 90;
    [" /\\_/\\ ", "( o.o )", " > ^ < "].forEach(function (l, i) { self.text(l, Math.round(cat), 126 + i * 16, 2, "#fff"); });
    var beat = this.still ? 0 : t / 300, mid = (W - this.pigWidth()) / 2;
    this.x = mid + Math.sin(beat) * 46;
    this.faceRight = Math.cos(beat) >= 0;
    this.drawPig(now, "EXCITED");
    this.drawGrass(now);
    this.text("PARTY PIG!!", 94, 14, 2, "#fff");
    this.fg = fg; this.bg = bg; this.ink = ink;
    return true;
  };
})();
