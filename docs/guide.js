// The guide's pages: a list of features, one page per feature, and the files.
(function () {
  "use strict";
  var view = document.getElementById("view"), F = window.FEATURES, SRC = window.SOURCE;

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;      // only ever the guide's own text
    return e;
  }
  function byId(id) { return F.find(function (f) { return f.id === id; }); }

  // --- code excerpts --------------------------------------------------------------
  // Finds the line starting with "at" and returns it up to its closing bracket.
  function excerpt(file, at) {
    var lines = SRC[file].split("\n");
    var start = lines.findIndex(function (l) { return l.trim().startsWith(at); });
    if (start < 0) return null;
    var indent = lines[start].match(/^ */)[0], end = start;
    var open = lines[start].replace(/\s+\/\/ .*$/, "");      // without its comment
    if (/[{[(,]$/.test(open)) {
      do end++; while (end < lines.length - 1 &&
        !(lines[end].startsWith(indent) && /^[}\])]/.test(lines[end].slice(indent.length))) &&
        !(lines[end].slice(-2) === "];" && /\[/.test(open) && !/[[{]$/.test(open)));
    }
    return { first: start + 1, cut: indent.length, lines: lines.slice(start, end + 1) };
  }

  function codeLine(tag, text, n) {
    var e = document.createElement(tag), c = text.match(/^(.*?)((?:^|\s)\/\/ .*)$/);
    e.className = "line"; e.dataset.n = n;
    e.append(c ? c[1] : text || " ");
    if (c) { var s = el("span", "cm"); s.textContent = c[2]; e.append(s); }
    return e;
  }

  function codeBox(c) {
    var box = el("div", "code"), ex = excerpt(c.file, c.at), head = el("header");
    head.innerHTML = "<a href=\"#file/" + c.file + "\">" + c.file + "</a>";
    box.append(head);
    if (!ex) { box.append(el("p", "missing", "This code has moved since the guide was written. Open the file to look for it.")); return box; }
    head.append("lines " + ex.first + " to " + (ex.first + ex.lines.length - 1));
    var pre = el("pre"), note = el("div", "note", "Click a highlighted line to see what it does."), on = [], used = [];
    note.setAttribute("aria-live", "polite");
    ex.lines.forEach(function (text, i) {
      var hit = c.notes.find(function (n) { return used.indexOf(n) < 0 && text.includes(n[0]); });
      var line = codeLine(hit ? "button" : "span", text.slice(ex.cut), ex.first + i);
      if (hit) {
        used.push(hit); on.push(line); line.type = "button";
        line.onclick = function () {
          on.forEach(function (l) { l.classList.toggle("on", l === line); });
          note.innerHTML = hit[1];
        };
      }
      pre.append(line);
    });
    if (used.length < c.notes.length) box.dataset.lost = c.notes.length - used.length;
    box.append(pre, note);
    return box;
  }

  // --- pages -------------------------------------------------------------------------
  function home() {
    view.append(el("h1", "", "Click a feature to see how it works"),
      el("p", "lead", "Each page has a plain explanation, a demo you can play with, and the real code. No experience needed."));
    var search = el("input"), groups = el("div");
    search.id = "search"; search.type = "search"; search.placeholder = "Search: sleep, save, jump...";
    search.setAttribute("aria-label", "Search features");
    function list() {
      var q = search.value.trim().toLowerCase(), any = false;
      groups.textContent = "";
      window.GROUPS.forEach(function (name, g) {
        var cards = el("div", "cards");
        F.forEach(function (f) {
          if (f.group !== g) return;
          if (q && (f.name + f.short + f.what + f.how.join()).replace(/<[^>]+>/g, "").toLowerCase().indexOf(q) < 0) return;
          var a = el("a", "card", "<div class=\"ascii\" aria-hidden=\"true\"></div><b>" + f.name + "</b><span>" + f.short + "</span>");
          a.firstChild.textContent = f.icon; a.href = "#" + f.id; cards.append(a);
        });
        if (cards.children.length) { any = true; groups.append(el("h2", "", name), cards); }
      });
      if (!any) groups.append(el("p", "lead", "Nothing found. Try another word."));
    }
    search.oninput = list; list();
    view.append(search, groups);
  }

  function feature(f) {
    var i = F.indexOf(f), next = F[i + 1], prev = F[i - 1];
    view.append(el("h1", "", f.name), el("p", "lead", f.what));
    if (f.demo) {
      var box = el("div", "demo");
      view.append(el("h2", "", "Try it"), box);
      window.DEMOS[f.demo](box);
    }
    view.append(el("h2", "", "How it works"),
      el("ol", "steps", f.how.map(function (h) { return "<li><span>" + h + "</span></li>"; }).join("")),
      el("h2", "", "The code"));
    f.code.forEach(function (c) { view.append(codeBox(c)); });
    if (f.tips) {
      view.append(el("h2", "", "Change it yourself"));
      f.tips.forEach(function (t) { view.append(el("p", "tip", t)); });
    }
    var pager = el("div", "pager");
    pager.append(el("a", "", prev ? "&lt; " + prev.name : "&lt; All features"), el("a", "", next ? next.name + " &gt;" : "All features &gt;"));
    pager.children[0].href = "#" + (prev ? prev.id : ""); pager.children[1].href = "#" + (next ? next.id : "");
    view.append(pager);
  }

  function files() {
    view.append(el("h1", "", "The files"),
      el("p", "lead", "The game is split by job. The rules know nothing about the page, and the drawing knows nothing about the rules. game.js connects them."));
    var cards = el("div", "cards");
    cards.style.marginTop = "24px";
    Object.keys(window.FILE_INFO).forEach(function (name) {
      var a = el("a", "card", "<b>" + name + "</b><span>" + window.FILE_INFO[name] + "</span>");
      a.href = "#file/" + name; cards.append(a);
    });
    view.append(cards);
  }

  function file(name) {
    view.append(el("h1", "", name), el("p", "lead", window.FILE_INFO[name]));
    var uses = F.filter(function (f) { return f.code.some(function (c) { return c.file === name; }); });
    if (uses.length) {
      var chips = el("div", "chips");
      uses.forEach(function (f) { var a = el("a", "", f.name); a.href = "#" + f.id; chips.append(a); });
      view.append(el("h2", "", "Features that use it"), chips);
    }
    var box = el("div", "code"), pre = el("pre"), lines = SRC[name].replace(/\n$/, "").split("\n");
    lines.forEach(function (l, i) { pre.append(codeLine("span", l, i + 1)); });
    box.append(pre);
    view.append(el("h2", "", "The whole file (" + lines.length + " lines)"), box);
  }

  function show() {
    var id = decodeURIComponent(location.hash.slice(1)), name = id.replace(/^file\//, ""), f = byId(id);
    view.textContent = "";
    var isFile = id === "files" || (id !== name && window.FILE_INFO[name]);
    if (id === "files") files(); else if (isFile) file(name); else if (f) feature(f); else home();
    document.getElementById("tab-files").classList.toggle("on", !!isFile);
    document.getElementById("tab-features").classList.toggle("on", !isFile);
    document.title = (f ? f.name + " - " : "") + "How Tamaporkchi works";
    scrollTo(0, 0);
  }
  addEventListener("hashchange", function () { show(); view.focus({ preventScroll: true }); });

  // Online, use the live files so the code shown is always the code running.
  if (/^https?:$/.test(location.protocol)) {
    Promise.all(Object.keys(SRC).map(function (n) {
      return fetch("../" + n).then(function (r) { return r.ok ? r.text() : null; })
        .then(function (t) { if (t) SRC[n] = t.replace(/\r\n/g, "\n"); }).catch(function () {});
    })).then(show);
  } else show();
})();
