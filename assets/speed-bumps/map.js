/* The speed bump map. It opens with plain borough outlines. Streets appear when you zoom in.
   They come from OpenStreetMap, which needs no key. The rest comes from map.json, which the notebook writes. */
(function () {
  "use strict";
  const box = document.getElementById("bump-map");
  if (!box || !window.L) return;
  const source = document.currentScript.dataset.source;
  const colors = getComputedStyle(document.documentElement);
  const color = { bumps: colors.getPropertyValue("--chart-main").trim(), waiting: colors.getPropertyValue("--chart-second").trim(), slow: colors.getPropertyValue("--chart-third").trim() };
  const status = document.getElementById("map-status"), year = document.getElementById("map-year"), yearText = document.getElementById("map-year-text"), play = document.getElementById("map-play");
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const people = n => n === 0 ? "No pedestrians" : n === 1 ? "1 pedestrian" : n + " pedestrians";

  const map = L.map(box, { preferCanvas: true, scrollWheelZoom: false, minZoom: 9.5, maxZoom: 18, zoomSnap: 0.25, maxBounds: [[40.35, -74.5], [41.05, -73.45]] });
  const home = [[40.5, -74.257], [40.916, -73.7]];
  map.fitBounds(home);
  map.attributionControl.setPrefix(false);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { minZoom: 12, maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Blocks: <a href="https://opendata.cityofnewyork.us">NYC Open Data</a>' }).addTo(map);

  /* On a phone, a swipe scrolls the page until the map is zoomed in. Then it moves the map. */
  const start = map.getZoom();
  const swipe = () => { if (matchMedia("(pointer: coarse)").matches) map.dragging[map.getZoom() > start ? "enable" : "disable"](); };
  map.on("zoomend", swipe);
  swipe();
  map.on("focus click", () => map.scrollWheelZoom.enable());
  map.on("blur mouseout", () => map.scrollWheelZoom.disable());
  const pen = L.canvas({ tolerance: 7, padding: 0.3 });
  map.createPane("under").style.zIndex = 150;   // the outlines go below the streets

  const thick = () => { const z = map.getZoom(); return z < 11.5 ? 2 : z < 13 ? 3 : z < 15 ? 4.5 : z < 17 ? 7 : 10; };
  const groups = { bumps: L.layerGroup().addTo(map), waiting: L.layerGroup().addTo(map), slow: L.layerGroup() };
  const found = L.layerGroup().addTo(map);
  const blocks = [];

  function popup(b) {
    const div = document.createElement("div");
    const put = (tag, text) => { const n = document.createElement(tag); n.textContent = text; div.appendChild(n); };
    put("strong", b.title);
    put("p", b.where);
    b.lines.forEach(t => put("p", t));
    return div;
  }

  function prepare(data) {
    L.polygon(data.land.map(shape => [shape]), { pane: "under", renderer: L.svg({ pane: "under", padding: 0.3 }), color: "#3f7a63", weight: 1, fillColor: "#0b2219", fillOpacity: 1, interactive: false }).addTo(map);
    data.bumps.forEach(([shape, street, from, to, borough, date, before, after]) => {
      const [y, m] = date.split("-");
      const lines = [`Speed bumps since ${months[m - 1]} ${y}.`];
      lines.push(before === null ? "There aren’t three full years of crash data on both sides to compare." : `${people(before)} hurt in the three years before, ${after === 0 ? "none" : after} in the three years after.`);
      blocks.push({ kind: "bumps", shape, title: street, where: `${from} to ${to}, ${borough}`, lines, year: +y });
    });
    data.waiting.forEach(([shape, name, borough, years, hurt]) => {
      const [street, rest] = name.split(" from ");
      blocks.push({ kind: "waiting", shape, title: street, where: `${rest || ""}, ${borough}`, lines: [`Approved. ${years < 1 ? "Requested less than a year ago" : `Waiting ${Math.round(years)} ${Math.round(years) === 1 ? "year" : "years"} since it was requested`}.`, `${people(hurt)} hurt in the last five years.`] });
    });
    data.slow.forEach(([shape, street, from, to, borough, asked, hurt]) => {
      blocks.push({ kind: "slow", shape, title: street, where: `${from} to ${to}, ${borough}`, lines: [`Requested in ${asked}. Turned down because traffic was too slow.`, `${people(hurt)} hurt in the last five years.`] });
    });
    blocks.forEach(b => {
      b.layer = L.polyline(b.shape, { renderer: pen, color: color[b.kind], weight: thick(), opacity: 0.95, lineCap: "round" });
      b.layer.bindPopup(() => popup(b), { maxWidth: 260 });
    });
    ["slow", "bumps", "waiting"].forEach(fill);
    map.on("zoomend", () => {
      const w = thick();
      blocks.forEach(b => b.layer.setStyle({ weight: w }));
      found.eachLayer(l => l.setStyle({ weight: l.options.halo ? w + 8 : w + 1 }));
    });
    say();
  }

  function fill(kind) {
    groups[kind].clearLayers();
    blocks.forEach(b => { if (b.kind === kind && (kind !== "bumps" || b.year <= +year.value)) groups[kind].addLayer(b.layer); });
  }
  function say() {
    const n = groups.bumps.getLayers().length;
    yearText.textContent = year.value;
    status.textContent = `${n.toLocaleString("en-US")} blocks had speed bumps by ${year.value === year.max ? "November 2026" : "the end of " + year.value}.`;
  }

  document.querySelectorAll("[data-layer]").forEach(button => button.addEventListener("click", () => {
    const g = groups[button.dataset.layer], on = !map.hasLayer(g);
    if (on) g.addTo(map); else g.remove();
    if (on && button.dataset.layer === "slow") g.eachLayer(l => l.bringToBack());
    button.setAttribute("aria-pressed", on);
  }));

  function clear() { found.clearLayers(); map.closePopup(); }

  let timer = null;
  const stop = () => { clearInterval(timer); timer = null; play.textContent = "Play"; };
  year.addEventListener("input", () => { if (timer) stop(); fill("bumps"); say(); });
  play.addEventListener("click", () => {
    if (timer) return stop();
    if (year.value === year.max) year.value = year.min;
    play.textContent = "Pause";
    timer = setInterval(() => {
      if (year.value === year.max) return stop();
      year.value = +year.value + 1; fill("bumps"); say();
    }, 280);
  });

  /* "E 94th St" and "East 94 Street" should find the same block. */
  const short = { avenue: "ave", av: "ave", street: "st", road: "rd", boulevard: "blvd", bl: "blvd", place: "pl", drive: "dr", parkway: "pkwy", lane: "ln", court: "ct", terrace: "ter", east: "e", west: "w", north: "n", south: "s", saint: "st", first: "1", second: "2", third: "3", fourth: "4", fifth: "5", sixth: "6", seventh: "7", eighth: "8", ninth: "9", tenth: "10" };
  const plain = t => t.toLowerCase().replace(/[.,']/g, "").replace(/(\d+)(st|nd|rd|th)\b/g, "$1").split(/\s+/).filter(Boolean).map(w => short[w] || w).join(" ");
  document.getElementById("map-search").addEventListener("submit", event => {
    event.preventDefault();
    const box = document.getElementById("map-street"), typed = box.value.trim(), want = plain(typed);
    clear();
    if (!want) { map.fitBounds(home); return say(); }
    const matches = blocks.filter(b => (" " + plain(b.title) + " ").includes(" " + want + " ") || plain(b.title).startsWith(want));
    if (!matches.length) { status.textContent = `No blocks found on “${typed}”. Try a street name, like Dahill Road.`; return; }
    const w = thick();
    matches.forEach(b => found.addLayer(L.polyline(b.shape, { renderer: pen, color: "#ffb59b", weight: w + 8, halo: true, interactive: false })));
    const copies = matches.map(b => L.polyline(b.shape, { renderer: pen, color: color[b.kind], weight: w + 1 }).bindPopup(() => popup(b), { maxWidth: 260 }));
    copies.forEach(c => found.addLayer(c));
    map.fitBounds(L.featureGroup(copies).getBounds(), { maxZoom: 16, padding: [40, 40] });
    status.textContent = `${matches.length} ${matches.length === 1 ? "block" : "blocks"} found for “${typed}”, outlined on the map. Select one for details.`;
    if (copies.length === 1) copies[0].openPopup();
  });
  document.getElementById("map-street").addEventListener("input", event => { if (!event.target.value) { clear(); say(); } });

  fetch(source).then(r => r.json()).then(prepare).catch(() => { status.textContent = "The map data didn’t load. Try refreshing the page."; });
})();
