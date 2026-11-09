// Plain-key shortcuts: press the bracketed letter of a link, e.g. W for [W]ork, or the arrow keys
// (or < and >) for the [<] Prev / Next [>] links. Uses each link's accesskey / rel attribute, so
// the HTML stays the single source of truth. Only visible links count.
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; // leave browser shortcuts alone
  if (e.target.closest("input, textarea, select, [contenteditable]")) return; // don't steal typing
  if (document.querySelector(":popover-open")) return; // an image is open; Esc closes it
  const rel = { ArrowLeft: "prev", "<": "prev", ArrowRight: "next", ">": "next" }[e.key];
  const selector = rel ? `a[rel="${rel}"]` : `a[accesskey="${CSS.escape(e.key.toLowerCase())}"]`;
  const scope = document.querySelector("dialog[open]") ?? document; // a modal only listens to its own links
  const link = [...scope.querySelectorAll(selector)].find((a) => a.checkVisibility?.() ?? true);
  if (link) {
    e.preventDefault();
    link.click();
  }
});
