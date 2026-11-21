// The review cards, shared by the saved review sheet (review.html) and the live
// page (live.ts). Plain browser JavaScript, no build step. All event text comes
// from a model, so it is only ever put on the page as text, never as HTML.
//
// The page must contain: #sources, #progress, #filter-source, #filter-open,
// #reviewer and #download. mount() can be called again with new data.
(function () {
  "use strict";

  var VERDICTS = [
    ["right", "Right"],
    ["wrong", "Wrong detail"],
    ["invented", "Not on the page"],
    ["unsure", "Unsure"]
  ];
  var FIELDS = [["time", "Time"], ["date", "Date"], ["venue", "Venue"], ["price", "Price"], ["link", "Link"], ["other", "Other"]];
  var REVIEWER_KEY = "eventuo-reviewer";

  function el(tag, props, children) {
    var node = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) {
      if (k === "className") node.className = props[k];
      else if (k === "text") node.textContent = props[k];
      else node.setAttribute(k, props[k]);
    });
    (children || []).forEach(function (c) { if (c) node.appendChild(c); });
    return node;
  }
  function safeUrl(u) { return typeof u === "string" && /^https?:\/\//i.test(u) ? u : null; }
  function link(href, text) {
    var u = safeUrl(href);
    if (!u) return document.createTextNode(text);
    return el("a", { href: u, target: "_blank", rel: "noopener noreferrer", text: text });
  }
  function byId(id) { return document.getElementById(id); }

  function mount(opts) {
    var DATA = opts.data;
    var KEY = opts.storageKey;
    var state = { reviewer: "", verdicts: {}, missed: {} };
    var hadSaved = false;
    try { var saved = localStorage.getItem(KEY); if (saved) { state = JSON.parse(saved); hadSaved = true; } } catch {}
    state.verdicts = state.verdicts || {};
    state.missed = state.missed || {};

    // A verdicts file saved earlier (live page) fills in marks the browser has lost.
    if (!hadSaved && opts.seed && Array.isArray(opts.seed.items)) {
      state.reviewer = opts.seed.reviewedBy || "";
      opts.seed.items.forEach(function (i) {
        if (i.verdict) state.verdicts[i.id] = { verdict: i.verdict, fields: i.wrongFields || [], note: i.note || "" };
      });
      Object.keys(opts.seed.missed || {}).forEach(function (id) { state.missed[id] = opts.seed.missed[id].join("\n"); });
    }
    if (!state.reviewer) { try { state.reviewer = localStorage.getItem(REVIEWER_KEY) || ""; } catch {} }

    var timer = null;
    function save() {
      try {
        localStorage.setItem(KEY, JSON.stringify(state));
        if (state.reviewer) localStorage.setItem(REVIEWER_KEY, state.reviewer);
      } catch {}
      progress();
      if (opts.onSave) {
        clearTimeout(timer);
        timer = setTimeout(function () { opts.onSave(buildExport()); }, 400);
      }
    }
    function allItems() {
      var out = [];
      DATA.sources.forEach(function (s) { s.clusters.forEach(function (c) { c.items.forEach(function (i) { out.push(i); }); }); });
      return out;
    }
    function progress() {
      var items = allItems();
      var done = items.filter(function (i) { return state.verdicts[i.id] && state.verdicts[i.id].verdict; }).length;
      byId("progress").textContent = done + " of " + items.length + " reviewed";
      applyFilters();
    }
    function verdictFor(id) {
      if (!state.verdicts[id]) state.verdicts[id] = { verdict: null, fields: [], note: "" };
      return state.verdicts[id];
    }
    function row(dl, label, value) {
      if (value === null || value === undefined || value === "") return;
      dl.appendChild(el("dt", { text: label }));
      var dd = el("dd");
      if (typeof value === "string") dd.textContent = value; else dd.appendChild(value);
      dl.appendChild(dd);
    }

    function renderItem(item, versionCount) {
      var v = verdictFor(item.id);
      var node = el("div", { className: "item", "data-id": item.id });
      node.appendChild(el("h3", { text: item.title }));
      var dl = el("dl", { className: "fields" });
      row(dl, "Starts", item.startText + (item.timeGiven ? "" : " (time not given)"));
      row(dl, "Ends", item.endText);
      row(dl, "Venue", item.venue);
      row(dl, "Address", item.address);
      row(dl, "Price", item.price);
      row(dl, "Link", item.url ? link(item.url, item.url) : null);
      row(dl, "Summary", item.description);
      node.appendChild(dl);
      if (versionCount > 1) node.appendChild(el("div", { className: "versions", text: "Strategies disagree on this event: judge each version." }));
      node.appendChild(el("div", { className: "by", text: "Returned by: " + Object.keys(item.strategies).join(", ") }));

      var detail = el("div", { className: "detail" });
      function showDetail() { detail.className = "detail" + (v.verdict === "wrong" ? "" : " hidden"); }
      var group = el("div", { className: "verdicts", role: "radiogroup", "aria-label": "Verdict for " + item.title });
      VERDICTS.forEach(function (pair) {
        var input = el("input", { type: "radio", name: "v-" + item.id, value: pair[0] });
        if (v.verdict === pair[0]) input.checked = true;
        input.addEventListener("change", function () { v.verdict = pair[0]; showDetail(); save(); });
        group.appendChild(el("label", { className: "v-" + pair[0] }, [input, document.createTextNode(" " + pair[1])]));
      });
      node.appendChild(group);

      FIELDS.forEach(function (pair) {
        var box = el("input", { type: "checkbox" });
        if (v.fields.indexOf(pair[0]) >= 0) box.checked = true;
        box.addEventListener("change", function () {
          v.fields = v.fields.filter(function (f) { return f !== pair[0]; });
          if (box.checked) v.fields.push(pair[0]);
          save();
        });
        detail.appendChild(el("label", null, [box, document.createTextNode(" " + pair[1] + " is wrong")]));
      });
      var note = el("input", { type: "text", placeholder: "Note (optional)" });
      note.value = v.note || "";
      note.addEventListener("input", function () { v.note = note.value; save(); });
      detail.appendChild(note);
      showDetail();
      node.appendChild(detail);
      return node;
    }

    function applyFilters() {
      var only = byId("filter-source").value;
      var open = byId("filter-open").checked;
      Array.prototype.forEach.call(document.querySelectorAll("section.source"), function (s) {
        s.classList.toggle("hidden", !!only && s.getAttribute("data-source") !== only);
      });
      Array.prototype.forEach.call(document.querySelectorAll(".cluster"), function (c) {
        var items = c.querySelectorAll(".item");
        var anyOpen = Array.prototype.some.call(items, function (i) {
          var v = state.verdicts[i.getAttribute("data-id")];
          return !(v && v.verdict);
        });
        c.classList.toggle("hidden", open && !anyOpen);
      });
    }

    function buildExport() {
      var items = [];
      DATA.sources.forEach(function (s) {
        s.clusters.forEach(function (c) {
          c.items.forEach(function (i) {
            var v = state.verdicts[i.id] || {};
            items.push({
              id: i.id, clusterId: i.clusterId, source: s.id, title: i.title, start: i.startIso,
              strategies: i.strategies,
              verdict: v.verdict || null,
              wrongFields: v.verdict === "wrong" ? (v.fields || []) : [],
              note: v.note || ""
            });
          });
        });
      });
      var missed = {};
      Object.keys(state.missed).forEach(function (id) {
        var lines = String(state.missed[id] || "").split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
        if (lines.length) missed[id] = lines;
      });
      return { run: DATA.run, reviewedBy: state.reviewer || "", reviewedOn: new Date().toISOString().slice(0, 10), items: items, missed: missed };
    }

    function download() {
      var blob = new Blob([JSON.stringify(buildExport(), null, 2) + "\n"], { type: "application/json" });
      var a = el("a", { href: URL.createObjectURL(blob), download: "verdicts.json" });
      document.body.appendChild(a);
      a.click();
      a.remove();
    }

    // ---- draw ----
    var root = byId("sources");
    var select = byId("filter-source");
    root.textContent = "";
    select.textContent = "";
    select.appendChild(el("option", { value: "", text: "All" }));
    DATA.sources.forEach(function (s) {
      var count = s.clusters.reduce(function (n, c) { return n + c.items.length; }, 0);
      select.appendChild(el("option", { value: s.id, text: s.name + " (" + count + ")" }));

      var section = el("section", { className: "source", "data-source": s.id });
      section.appendChild(el("h2", { text: s.name }));
      var meta = el("div", { className: "meta" });
      meta.appendChild(document.createTextNode("Source page: "));
      meta.appendChild(link(s.url, s.url));
      s.pages.forEach(function (p) {
        meta.appendChild(document.createTextNode(" · "));
        meta.appendChild(el("a", { href: p.file, target: "_blank", text: "text saved at run time (" + p.strategy + ")" }));
      });
      section.appendChild(meta);
      if (s.failed.length) section.appendChild(el("div", { className: "meta warn", text: "Could not read this page: " + s.failed.join(", ") }));
      if (!s.clusters.length) section.appendChild(el("div", { className: "meta", text: "No events were returned by any strategy." }));

      s.clusters.forEach(function (c) {
        var box = el("div", { className: "cluster" });
        c.items.forEach(function (i) { box.appendChild(renderItem(i, c.items.length)); });
        section.appendChild(box);
      });

      var missed = el("div", { className: "missed" });
      missed.appendChild(el("h3", { text: "Events on the page that no strategy returned" }));
      var ta = el("textarea", { placeholder: "One per line: title, date. Leave empty if none." });
      ta.value = state.missed[s.id] || "";
      ta.addEventListener("input", function () { state.missed[s.id] = ta.value; save(); });
      missed.appendChild(ta);
      section.appendChild(missed);
      root.appendChild(section);
    });

    var reviewer = byId("reviewer");
    reviewer.value = state.reviewer || "";
    reviewer.oninput = function () { state.reviewer = reviewer.value; save(); };
    select.onchange = applyFilters;
    byId("filter-open").onchange = applyFilters;
    byId("download").onclick = download;

    var api = { buildExport: buildExport };
    window.__review = api;
    progress();
    return api;
  }

  window.ReviewUI = { mount: mount };
})();
