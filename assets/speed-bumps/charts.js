/* Charts for the NYC speed bumps page and its one-page summary.
   Each <figure data-chart="..."> is drawn from summary.json, which the notebook writes.
   Colors come from the page's CSS, so the same code draws on dark and light backgrounds. */
(function () {
  "use strict";
  const SVG = "http://www.w3.org/2000/svg";
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const whole = n => Math.round(n).toLocaleString("en-US");
  const fewer = r => { const n = Math.round(Math.abs(r) * 100); return n === 0 ? "no change" : n + "% " + (r < 0 ? "fewer" : "more"); };
  const signed = r => { const n = Math.round(r * 100); return n === 0 ? "0%" : (n < 0 ? "−" : "+") + Math.abs(n) + "%"; };

  function add(parent, name, attributes, text) {
    const node = document.createElementNS(SVG, name);
    for (const key in attributes) node.setAttribute(key, attributes[key]);
    if (text !== undefined) node.textContent = text;
    parent.appendChild(node);
    return node;
  }
  function html(parent, name, className, text) {
    const node = document.createElement(name);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    parent.appendChild(node);
    return node;
  }
  const line = points => points.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");

  /* Sets up the drawing area, redraws it when the page changes width, and runs the tooltip. */
  function stage(figure, label, height, draw) {
    const plot = figure.querySelector(".plot");
    const tip = html(plot, "div", "tip"); tip.hidden = true;
    let svg, last = 0;
    function render() {
      const width = Math.round(plot.clientWidth);
      if (!width || width === last) return;
      last = width;
      if (svg) svg.remove();
      tip.hidden = true;
      const h = typeof height === "function" ? height(width) : height;
      svg = add(plot, "svg", { width, height: h, viewBox: `0 0 ${width} ${h}`, role: "img", "aria-label": label });
      draw(svg, width, h, show);
    }
    function show(x, y, title, rows) {
      if (title === null) { tip.hidden = true; return; }
      tip.textContent = "";
      html(tip, "b", "", title);
      for (const row of rows) {
        const item = html(tip, "span", "");
        if (row.key) html(item, "i", row.key);
        html(item, "strong", "", row.value);
        if (row.name) item.append(" " + row.name);
      }
      tip.hidden = false;
      const half = tip.offsetWidth / 2;
      tip.style.left = Math.max(half, Math.min(last - half, x)) + "px";
      const above = y - tip.offsetHeight - 14;
      tip.style.top = (above < -20 ? y + 16 : above) + "px";
    }
    render();
    new ResizeObserver(render).observe(plot);
  }

  function rows(svg, ticks, y, left, right, format) {
    for (const t of ticks) {
      add(svg, "line", { x1: left, x2: right, y1: y(t), y2: y(t), class: t === 0 ? "base" : "grid" });
      add(svg, "text", { x: left - 8, y: y(t) + 4, class: "tick", "text-anchor": "end" }, format(t));
    }
  }

  /* Lets people move along a chart with a pointer or the arrow keys. */
  function scrub(svg, w, h, count, at, pick) {
    let now = -1;
    const cover = add(svg, "rect", { width: w, height: h, class: "cover", tabindex: 0, role: "slider", "aria-label": "Move through the chart", "aria-valuemin": 1, "aria-valuemax": count, "aria-valuenow": count });
    const go = i => { now = Math.max(0, Math.min(count - 1, i)); cover.setAttribute("aria-valuenow", now + 1); const said = pick(now); if (said) cover.setAttribute("aria-valuetext", said); };
    const near = e => { const x = e.clientX - svg.getBoundingClientRect().left; let best = 0; for (let i = 1; i < count; i++) if (Math.abs(at(i) - x) < Math.abs(at(best) - x)) best = i; go(best); };
    cover.addEventListener("pointermove", near);
    cover.addEventListener("pointerdown", near);
    cover.addEventListener("pointerleave", () => pick(-1));
    cover.addEventListener("blur", () => pick(-1));
    cover.addEventListener("focus", () => { if (cover.matches(":focus-visible")) go(now < 0 ? count - 1 : now); });
    cover.addEventListener("keydown", e => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (step) { e.preventDefault(); go(now + step); }
    });
  }

  const charts = {
    monthly(figure, data) {
      const { month, no_injury, with_injury } = data.monthly;
      stage(figure, "Two lines from 2013 to 2026. Crashes where no one was hurt fall from about 14,000 a month to under 5,000 in April 2020 and stay low. Crashes where someone was hurt dip in 2020 and mostly recover.", w => w < 560 ? 290 : 330, (svg, w, h, show) => {
        const left = 40, right = w - 8, top = 14, bottom = h - 28, max = 18000;
        const x = i => left + (right - left) * i / (month.length - 1), y = v => bottom - (bottom - top) * v / max;
        rows(svg, [0, 5000, 10000, 15000], y, left, right, t => t ? t / 1000 + "K" : "0");
        for (let year = 2014; year <= 2026; year += w < 560 ? 4 : 2) add(svg, "text", { x: x((year - 2013) * 12), y: h - 8, class: "tick", "text-anchor": "middle" }, year);
        const rule = x(month.indexOf("2020-04"));
        add(svg, "line", { x1: rule, x2: rule, y1: top, y2: bottom, class: "rule" });
        const words = w < 560 ? ["April 2020:", "minor crashes no", "longer have to", "be reported"] : ["April 2020: crashes with only property", "damage no longer have to be reported"];
        words.forEach((t, i) => add(svg, "text", { x: rule + 8, y: top + 13 + i * 17, class: "note" }, t));
        add(svg, "path", { d: line(no_injury.map((v, i) => [x(i), y(v)])), class: "line context" });
        add(svg, "path", { d: line(with_injury.map((v, i) => [x(i), y(v)])), class: "line main" });
        const at = x(w < 560 ? 4 : 10);
        add(svg, "text", { x: at, y: y(11200) + (w < 560 ? 14 : 0), class: "name" }, "No one hurt");
        add(svg, "text", { x: at, y: y(5000), class: "name" }, "Someone hurt");
        const cross = add(svg, "line", { y1: top, y2: bottom, class: "cross", visibility: "hidden" });
        const dots = ["context", "main"].map(c => add(svg, "circle", { r: 4.5, class: "dot " + c, visibility: "hidden" }));
        scrub(svg, w, h, month.length, x, i => {
          const on = i < 0 ? "hidden" : "visible";
          [cross, ...dots].forEach(n => n.setAttribute("visibility", on));
          if (i < 0) return show(0, 0, null);
          cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i));
          [no_injury, with_injury].forEach((s, k) => { dots[k].setAttribute("cx", x(i)); dots[k].setAttribute("cy", y(s[i])); });
          const [yy, mm] = month[i].split("-"), title = months[mm - 1] + " " + yy;
          show(x(i), y(Math.max(no_injury[i], with_injury[i])), title, [{ key: "context", value: whole(no_injury[i]), name: "with no one hurt" }, { key: "main", value: whole(with_injury[i]), name: "with someone hurt" }]);
          return `${title}: ${whole(no_injury[i])} with no one hurt, ${whole(with_injury[i])} with someone hurt`;
        });
      });
      const years = {};
      month.forEach((m, i) => { const k = m.slice(0, 4); years[k] = years[k] || [0, 0]; years[k][0] += no_injury[i]; years[k][1] += with_injury[i]; });
      table(figure, ["Year", "No one hurt", "Someone hurt"], Object.entries(years).map(([k, v]) => [k === "2026" ? "2026, through September" : k, whole(v[0]), whole(v[1])]));
    },

    timeline(figure, data) {
      const points = data.timeline, when = p => { const m = Math.round(Math.abs(p.years) * 12); return `About ${m < 12 ? m + " months" : (m / 12).toFixed(1).replace(".0", "") + " years"} ${p.years < 0 ? "before" : "after"}`; };
      stage(figure, "Before speed bumps go in, the two groups of blocks match. In the three years after, 7 to 18 percent fewer pedestrians are hurt than on the blocks still waiting.", w => w < 560 ? 300 : 340, (svg, w, h, show) => {
        const left = 48, right = w - 10, top = 12, bottom = h - 46;
        const x = v => left + (right - left) * (v + 3.05) / 6.1, y = v => bottom - (bottom - top) * (v + 0.4) / 0.8;
        rows(svg, [-0.4, -0.2, 0.2, 0.4, 0], y, left, right, signed);
        for (let t = -3; t <= 3; t++) add(svg, "text", { x: x(t), y: bottom + 20, class: "tick", "text-anchor": "middle" }, t < 0 ? "−" + -t : t);
        add(svg, "text", { x: (left + right) / 2, y: h - 6, class: "tick", "text-anchor": "middle" }, "Years since the speed bumps went in");
        add(svg, "line", { x1: x(0), x2: x(0), y1: top, y2: bottom, class: "rule" });
        (w < 560 ? ["Speed bumps", "go in"] : ["Speed bumps go in"]).forEach((t, i) => add(svg, "text", { x: x(0) + 8, y: top + 14 + i * 17, class: "note" }, t));
        for (const [part, c] of [[points.filter(p => p.years < 0), "context"], [points.filter(p => p.years > 0), "main"]]) {
          add(svg, "path", { d: line(part.map(p => [x(p.years), y(p.high - 1)]).concat(part.slice().reverse().map(p => [x(p.years), y(p.low - 1)]))) + "Z", class: "band " + c });
          add(svg, "path", { d: line(part.map(p => [x(p.years), y(p.ratio - 1)])), class: "line " + c });
          part.forEach(p => add(svg, "circle", { cx: x(p.years), cy: y(p.ratio - 1), r: 5, class: "dot " + c }));
        }
        const ring = add(svg, "circle", { r: 9, class: "ring", visibility: "hidden" });
        scrub(svg, w, h, points.length, i => x(points[i].years), i => {
          ring.setAttribute("visibility", i < 0 ? "hidden" : "visible");
          if (i < 0) return show(0, 0, null);
          const p = points[i];
          ring.setAttribute("cx", x(p.years)); ring.setAttribute("cy", y(p.ratio - 1));
          show(x(p.years), y(p.ratio - 1), when(p), [{ key: p.years < 0 ? "context" : "main", value: fewer(p.ratio - 1) }, { value: "", name: `Likely range: ${signed(p.low - 1)} to ${signed(p.high - 1)}` }]);
          return `${when(p)}: ${fewer(p.ratio - 1)}, likely range ${signed(p.low - 1)} to ${signed(p.high - 1)}`;
        });
      });
      table(figure, ["Time", "Pedestrians hurt, compared with waiting blocks", "Likely range"], points.map(p => [when(p), signed(p.ratio - 1), `${signed(p.low - 1)} to ${signed(p.high - 1)}`]));
    },

    approved(figure, data) { columns(figure, data.approved_by_year, 0.3, [0, 0.1, 0.2, 0.3], v => Math.round(v * 100) + "%", "main", "Approved requests by year asked. The share falls from 29 percent in 2011 to 7 percent in 2025.", "Year asked", "Approved"); },
    wait(figure, data) {
      const years = Object.assign({}, data.wait_by_year); delete years[2020];
      columns(figure, years, 7, [0, 2, 4, 6], v => v === Math.round(v) ? String(v) : v.toFixed(1), "second", "Median wait in years by year built. It grows from about 1 year in 2011 to more than 5 in 2026.", "Year built", "Median wait in years");
    },

    checks(figure, data) {
      const names = Object.keys(data.checks), zero = new Set(["Pretend they went in 3 years early", "Streets 100 to 400 feet away"]);
      const step = w => w < 640 ? 46 : 32, extra = 34;
      stage(figure, "Every version of the comparison shows fewer pedestrians hurt, from 7 to 37 percent. The two checks that should find nothing land near zero.", w => names.length * step(w) + extra + 34, (svg, w, h, show) => {
        const narrow = w < 640, left = narrow ? 8 : 320, right = w - 14, bottom = h - 28;
        const x = v => left + (right - left) * (v + 0.55) / 0.72;
        for (const t of [-0.4, -0.2, 0]) {
          add(svg, "line", { x1: x(t), x2: x(t), y1: 0, y2: bottom, class: t ? "grid" : "base" });
          add(svg, "text", { x: x(t), y: h - 8, class: "tick", "text-anchor": "middle" }, signed(t));
        }
        let y = narrow ? 32 : 18;
        names.forEach(name => {
          const r = data.checks[name], c = zero.has(name) ? "context" : "main";
          if (name === "Pretend they went in 3 years early") {
            add(svg, "text", { x: narrow ? 8 : left - 14, y: y + (narrow ? -8 : 10), class: "note", "text-anchor": narrow ? "start" : "end" }, "Two checks that should find nothing:");
            y += extra;
          }
          add(svg, "text", { x: narrow ? 8 : left - 14, y: narrow ? y - 14 : y + 5, class: name === "Main result" ? "name" : "row", "text-anchor": narrow ? "start" : "end" }, name);
          add(svg, "line", { x1: x(r.low), x2: x(r.high), y1: y, y2: y, class: "range " + c });
          add(svg, "circle", { cx: x(r.change), cy: y, r: name === "Main result" ? 6.5 : 5, class: "dot " + c });
          const say = `${signed(r.change)}, likely range ${signed(r.low)} to ${signed(r.high)}`;
          const hit = add(svg, "rect", { x: 0, y: y - (narrow ? 30 : 16), width: w, height: step(w), class: "cover", tabindex: 0, role: "img", "aria-label": `${name}: ${say}` });
          const on = ((yy) => () => show(x(r.change), yy, name, [{ key: c, value: signed(r.change) }, { value: "", name: `Likely range: ${signed(r.low)} to ${signed(r.high)}` }]))(y);
          hit.addEventListener("pointerenter", on); hit.addEventListener("focus", () => { if (hit.matches(":focus-visible")) on(); });
          hit.addEventListener("pointerleave", () => show(0, 0, null)); hit.addEventListener("blur", () => show(0, 0, null));
          y += step(w);
        });
      });
      table(figure, ["Test", "Change", "Likely range"], names.map(n => [n, signed(data.checks[n].change), `${signed(data.checks[n].low)} to ${signed(data.checks[n].high)}`]));
    }
  };

  function columns(figure, values, max, ticks, format, color, label, firstHead, secondHead) {
    const keys = Object.keys(values);
    const first = +keys[0], last = +keys[keys.length - 1];
    stage(figure, label, 230, (svg, w, h, show) => {
      const left = 40, right = w - 4, top = 12, bottom = h - 26, slot = (right - left) / (last - first + 1), thick = Math.min(24, slot - 2);
      const x = k => left + slot * (k - first + 0.5), y = v => bottom - (bottom - top) * v / max;
      rows(svg, ticks, y, left, right, format);
      const every = slot < 24 ? 4 : 3;
      for (let k = first; k <= last; k++) if ((last - k) % every === 0) add(svg, "text", { x: x(k), y: h - 8, class: "tick", "text-anchor": "middle" }, k);
      for (const k of keys) {
        const v = values[k], x0 = x(k) - thick / 2, yy = y(v), r = Math.min(4, (bottom - yy) / 2);
        const bar = add(svg, "path", { d: `M${x0} ${bottom}V${yy + r}Q${x0} ${yy} ${x0 + r} ${yy}H${x0 + thick - r}Q${x0 + thick} ${yy} ${x0 + thick} ${yy + r}V${bottom}Z`, class: "bar " + color });
        const hit = add(svg, "rect", { x: x(k) - slot / 2, y: top, width: slot, height: bottom - top, class: "cover", tabindex: 0, role: "img", "aria-label": `${k}: ${format(v)}` });
        const on = () => { bar.classList.add("on"); show(x(k), yy, k, [{ key: color, value: format(v), name: secondHead.toLowerCase().replace("median wait in ", "") }]); }, off = () => { bar.classList.remove("on"); show(0, 0, null); };
        hit.addEventListener("pointerenter", on); hit.addEventListener("focus", () => { if (hit.matches(":focus-visible")) on(); }); hit.addEventListener("pointerleave", off); hit.addEventListener("blur", off);
      }
    });
    table(figure, [firstHead, secondHead], keys.map(k => [k, format(values[k])]));
  }

  /* Every chart also comes as a table. */
  function table(figure, head, body) {
    const box = figure.querySelector(".numbers");
    if (!box) return;
    html(box, "summary", "", "See the numbers");
    const wrap = html(box, "div", "scroll"), t = html(wrap, "table"), tr = html(html(t, "thead"), "tr");
    head.forEach(c => { html(tr, "th", "", c).scope = "col"; });
    const tb = html(t, "tbody");
    body.forEach(r => { const row = html(tb, "tr"); r.forEach((c, i) => { const cell = html(row, i ? "td" : "th", "", c); if (!i) cell.scope = "row"; }); });
  }

  const figures = document.querySelectorAll("figure[data-chart]");
  if (!figures.length) return;
  const source = document.currentScript.dataset.source;
  const start = data => { figures.forEach(f => charts[f.dataset.chart](f, data)); document.documentElement.dataset.charts = "ready"; };
  if (window.speedBumpSummary) start(window.speedBumpSummary);
  else fetch(source).then(r => r.json()).then(start).catch(() => figures.forEach(f => { f.querySelector(".plot").textContent = "This chart didn't load. Try refreshing the page."; }));
})();
