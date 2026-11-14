// Runs before first paint (same-origin, so the CSP stays untouched): sets the theme,
// accent and "Reduce motion" from storage on <html>. Every stored value is validated; this must never throw.
// Dark is the default; the only other theme is "light" (a stored "system" from older versions
// counts as dark).
try {
  var root = document.documentElement
  var light = localStorage.getItem("nata-sort-theme") === "light"
  root.setAttribute("data-theme", light ? "light" : "dark")
  var accent = localStorage.getItem("nata-sort-accent")
  root.setAttribute("data-accent", accent === "rona" || accent === "kala" ? accent : "nata")
  if (localStorage.getItem("nata-sort-reduce-motion") === "true") root.setAttribute("data-reduce-motion", "true")
  // Same colours as --surface-1 in each theme (src/app/styles/tokens.css).
  var meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute("content", light ? "#fafafa" : "#232323")
} catch (e) {
  document.documentElement.setAttribute("data-theme", "dark")
}
