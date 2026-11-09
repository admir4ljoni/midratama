// Home page: the category menu switches the list in <main>, and detail pages open in a modal, so
// the visitor never leaves the page. The detail pages stay ordinary HTML files; this script fetches
// one and shows its content in the modal. The URL hash holds the state, so Back closes the modal
// and shared links work:
//   #work               a category
//   #projects/revelio   projects/revelio.html open in the modal (over the Projects list)
// Without JavaScript, or when index.html is opened straight from disk (browsers block fetching
// files there), detail links open the page itself in a new tab.
(() => {
  const main = document.querySelector("main");
  if (!main) return;
  document.documentElement.classList.add("js");

  const DETAIL = /^(projects|work|organizations|achievements|articles)\/[\w-]+$/;
  const canFetch = location.protocol !== "file:" && "fetch" in window;
  const boxes = [...main.querySelectorAll(":scope > .box")];
  const navLinks = [...document.querySelectorAll('nav[aria-label="Categories"] a')];
  const homeTitle = document.title;
  const modal = document.createElement("dialog");
  modal.className = "detail-modal";
  document.body.append(modal);

  const currentHash = () => decodeURIComponent(location.hash.slice(1));
  const categoryOf = (hash) =>
    DETAIL.test(hash) ? hash.split("/")[0] : boxes.some((b) => b.id === hash) ? hash : "projects";
  let token = 0;          // ignores a slow fetch that a newer click has overtaken
  let shownHash = null;   // the detail currently in the modal
  let pushedHash = null;  // the detail whose history entry our own click added

  async function show() {
    const hash = currentHash();
    const cat = categoryOf(hash);
    for (const a of navLinks) {
      if (a.hash === "#" + cat) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    for (const b of boxes) b.hidden = b.id !== cat;

    if (!DETAIL.test(hash) || !canFetch) {
      token++;
      shownHash = pushedHash = null; // left the detail some other way (Back, a category key)
      if (modal.open) modal.close();
      document.title = homeTitle;
      return;
    }

    const my = ++token;
    const url = new URL(hash + ".html", location.href);
    let doc;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(res.status);
      doc = new DOMParser().parseFromString(await res.text(), "text/html");
    } catch {
      if (my === token) location.replace("#" + cat); // page missing: just show the list
      return;
    }
    if (my !== token) return;

    // The page's <main> becomes a <section> (a <main> can't sit inside another), with the
    // prev/next bar moved inside the box. Relative links and images are resolved against the page.
    const page = doc.querySelector("main");
    const content = document.createElement("section");
    content.className = page.className;
    content.append(...page.childNodes);
    const pager = doc.querySelector(".pager");
    if (pager) content.append(pager);
    for (const el of content.querySelectorAll("[href], [src]"))
      for (const attr of ["href", "src"])
        if (el.hasAttribute(attr)) el.setAttribute(attr, new URL(el.getAttribute(attr), url).href);

    const close = document.createElement("a");
    close.className = "modal-close";
    close.href = "#" + cat;
    close.accessKey = "x";
    close.textContent = "[X] Close";
    close.autofocus = true;

    modal.replaceChildren(document.adoptNode(content), close);
    const heading = modal.querySelector("h1");
    if (heading) {
      heading.id = "detail-title";
      modal.setAttribute("aria-labelledby", heading.id);
    }
    shownHash = hash;
    if (!modal.open) modal.showModal();
    else close.focus();
    modal.scrollTop = 0;
    document.title = doc.title;
  }

  // Closing (Esc, [X] Close, X key, backdrop) returns to the list: back through history if our
  // click added the entry, otherwise by replacing the hash. The close event arrives a moment after
  // the modal shuts, so it's ignored if the hash has already moved on (Back, or another link).
  modal.addEventListener("close", () => {
    const hash = currentHash();
    if (!DETAIL.test(hash) || hash !== shownHash) return;
    shownHash = null;
    if (pushedHash === hash) history.back();
    else location.replace("#" + categoryOf(hash));
    pushedHash = null;
  });
  // Clicking the dark backdrop also closes it.
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.close();
  });

  // Links to a detail page or back to this page are handled here instead of loading a page.
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest("a[href]");
    if (!a) return;
    const u = new URL(a.href);
    const base = new URL(".", location.href);
    if (u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return;
    const rel = u.pathname.slice(base.pathname.length);
    const target = DETAIL.test(rel.replace(/\.html$/, "")) ? rel.replace(/\.html$/, "") : null;

    if (target) {
      if (!canFetch) return; // let it open the page in a new tab
      e.preventDefault();
      if (modal.open) {
        // prev/next and cross-links reuse the modal's history entry
        if (pushedHash === currentHash()) pushedHash = target;
        location.replace("#" + target);
      } else {
        pushedHash = target;
        location.hash = target;
      }
    } else if (rel === "" || rel === "index.html") {
      e.preventDefault();
      const hash = decodeURIComponent(u.hash.slice(1));
      if (modal.open && !DETAIL.test(hash)) modal.close(); // [X] Close
      else if (currentHash() !== hash) location.hash = hash;
    }
  });

  addEventListener("hashchange", show);
  show();
})();
