// Apply the saved skin before first paint (no flash of the wrong theme).
// Mirrors Encrypted-DNS: system / dark / OLED / light + accent colour.
// External file on purpose: server.js and vercel.json both send a strict
// CSP (script-src 'self'), which blocks inline <script>. Loaded
// synchronously in <head>, so it still runs before first paint.
(function () {
  try {
    var saved = JSON.parse(localStorage.getItem("tanzirai:appearance") || "{}");
    var root = document.documentElement;
    var mode = saved.mode || "system";
    var resolved = mode === "system"
      ? (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")
      : mode;
    if (resolved !== "light" && resolved !== "oled") resolved = "dark";
    root.dataset.theme = resolved;
    if (saved.reduceMotion) root.dataset.motion = "reduce";
    if (/^#[0-9a-f]{6}$/i.test(saved.accent || "")) {
      root.style.setProperty("--accent", saved.accent);
      var c = saved.accent.slice(1).match(/../g).map(function (h) { return parseInt(h, 16); });
      root.style.setProperty("--accent-rgb", c.join(", "));
      var mixInk = function (hex, to, amt) {
        var a = hex.slice(1).match(/../g).map(function (h) { return parseInt(h, 16); });
        var b = to.slice(1).match(/../g).map(function (h) { return parseInt(h, 16); });
        return "#" + a.map(function (v, i) { return Math.round(v + (b[i] - v) * amt).toString(16).padStart(2, "0"); }).join("");
      };
      var inkTo = resolved === "light" ? "#000000" : "#ffffff";
      var inkAmt = resolved === "light" ? 0.42 : 0.45;
      root.style.setProperty("--accent-ink", mixInk(saved.accent, inkTo, inkAmt));
      root.style.setProperty("--accent-soft-ink", mixInk(saved.accent, inkTo, resolved === "light" ? 0.24 : 0.72));
      var lin = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      var lum = 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
      root.style.setProperty("--on-accent", lum > 0.42 ? "#04121a" : "#ffffff");
    }
    if (/^#[0-9a-f]{6}$/i.test(saved.accent2 || "")) {
      root.style.setProperty("--accent-2", saved.accent2);
      var d = saved.accent2.slice(1).match(/../g).map(function (h) { return parseInt(h, 16); });
      root.style.setProperty("--accent-2-rgb", d.join(", "));
      var mixInk2 = function (hex, to, amt) {
        var a = hex.slice(1).match(/../g).map(function (h) { return parseInt(h, 16); });
        var b = to.slice(1).match(/../g).map(function (h) { return parseInt(h, 16); });
        return "#" + a.map(function (v, i) { return Math.round(v + (b[i] - v) * amt).toString(16).padStart(2, "0"); }).join("");
      };
      root.style.setProperty("--accent-2-ink", mixInk2(saved.accent2, resolved === "light" ? "#000000" : "#ffffff", resolved === "light" ? 0.42 : 0.45));
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", resolved === "light" ? "#f4f7fb" : resolved === "oled" ? "#000000" : "#05070c");
  } catch (e) {}
})();
