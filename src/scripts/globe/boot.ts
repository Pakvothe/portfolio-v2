/**
 * Scroll choreography + deferred WebGL world.
 * - DOM motion (reveals, chapter HUD, active nav, timeline rail) runs without WebGL.
 * - The world loads after `load` + idle so it never competes with LCP.
 */
const SECTIONS = ["main", "me", "works", "projects", "contact"];

type ChapterListener = (p: number) => void;

function chapterProgress(tops: number[], vh: number): number {
  // Morph into section k while its top travels from 90% to 30% of the viewport.
  let p = 0;
  for (let k = 1; k < tops.length; k++) {
    const top = tops[k] - window.scrollY;
    p += Math.min(1, Math.max(0, (vh * 0.9 - top) / (vh * 0.6)));
  }
  return p;
}

export function bootMotion() {
  const root = document.documentElement;
  (window as unknown as { __motion?: boolean }).__motion = true;
  if (!("IntersectionObserver" in window)) {
    root.classList.remove("js");
    return;
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // --- Reveal on view ------------------------------------------------------
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: "0px 0px -10% 0px" },
  );
  document.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));

  // --- Scroll-linked state ---------------------------------------------------
  const sections = SECTIONS.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
  const navLinks = document.querySelectorAll<HTMLAnchorElement>("[data-nav]");
  const hudNum = document.getElementById("hud-num");
  const hudLabel = document.getElementById("hud-label");
  const hudBar = document.getElementById("hud-bar");
  const rails = document.querySelectorAll<HTMLElement>("[data-rail]");

  // --- Scrub: every [data-scrub] element gets --p (-1 below .. 0 centred .. 1 above)
  // and --pa = |p|, updated in the same frame as the world. Only elements near
  // the viewport are measured (IntersectionObserver keeps the active set).
  const scrubActive = new Set<HTMLElement>();
  const scrubIO = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement;
        if (e.isIntersecting) scrubActive.add(el);
        else scrubActive.delete(el);
        // promote to a layer only while near the viewport (colour-only scrubs never)
        if (el.dataset.scrub !== "color") el.style.willChange = e.isIntersecting ? "transform, opacity" : "";
      }
      onScroll();
    },
    { rootMargin: "25% 0px 25% 0px" },
  );
  if (!reduced) document.querySelectorAll<HTMLElement>("[data-scrub]").forEach((el) => scrubIO.observe(el));
  const listeners: ChapterListener[] = [];

  // Untransformed document geometry (offsetTop ignores transforms), so --p never
  // depends on the previous --p.
  const geo = new WeakMap<HTMLElement, { top: number; h: number }>();
  const docTop = (el: HTMLElement) => {
    let y = 0;
    for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) y += n.offsetTop;
    return y;
  };
  const scrubEls = Array.from(document.querySelectorAll<HTMLElement>("[data-scrub]"));
  const hero = document.querySelector<HTMLElement>(".s-hero");
  let heroInert = false;

  let tops: number[] = [];
  let vh = innerHeight;
  let maxScroll = 1;
  const measure = () => {
    vh = innerHeight;
    tops = sections.map((s) => s.getBoundingClientRect().top + scrollY);
    maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
    for (const el of scrubEls) geo.set(el, { top: docTop(el), h: el.offsetHeight });
  };
  measure();
  new ResizeObserver(() => { measure(); onScroll(); }).observe(document.body);
  addEventListener("resize", () => { measure(); onScroll(); }, { passive: true });

  let active = -1;
  let lastY = scrollY;
  let velocity = 0;
  const velListeners: ((v: number) => void)[] = [];
  let ticking = false;
  function update() {
    ticking = false;
    const p = chapterProgress(tops, vh);
    for (const l of listeners) l(p);

    const idx = Math.min(sections.length - 1, Math.round(p));
    if (idx !== active) {
      active = idx;
      navLinks.forEach((a) => {
        if (a.getAttribute("href") === `#${SECTIONS[idx]}`) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
      if (hudNum) hudNum.textContent = String(idx + 1).padStart(2, "0");
      if (hudLabel) hudLabel.textContent = sections[idx]?.dataset.chapter ?? "";
    }
    if (hudBar) hudBar.style.transform = `scaleX(${(scrollY / maxScroll).toFixed(4)})`;

    // p from cached geometry: 0 while the screen centre is inside the element's
    // "reading band" (tall blocks stay at rest while being read), ±1 off-screen.
    const c = scrollY + vh / 2;
    for (const el of scrubActive) {
      const g = geo.get(el);
      if (!g) continue;
      const half = Math.min(g.h / 2, vh * 0.25);
      const mid = g.top + g.h / 2;
      const band = g.h / 2 - half; // half-width of the rest band
      const d = c < mid - band ? c - (mid - band) : c > mid + band ? c - (mid + band) : 0;
      const p = Math.max(-1, Math.min(1, d / (vh / 2 + half)));
      el.style.setProperty("--p", p.toFixed(3));
      el.style.setProperty("--pa", Math.abs(p).toFixed(3));
    }
    // the faded hero must not catch taps or focus
    if (hero && !reduced) {
      // inert only once the fade has finished (opacity 0 at p ≈ 0.68)
      const gone = parseFloat(hero.style.getPropertyValue("--p") || "0") > 0.68;
      if (gone !== heroInert) {
        heroInert = gone;
        hero.toggleAttribute("inert", gone);
      }
    }

    // scroll velocity → world (spin/kick), decays inside the world
    const y = scrollY;
    velocity = y - lastY;
    lastY = y;
    for (const l of velListeners) l(velocity);

    for (const rail of rails) {
      const r = rail.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) continue;
      const fill = Math.min(1, Math.max(0, (vh * 0.6 - r.top) / r.height));
      (rail.querySelector<HTMLElement>("[data-rail-fill]") ?? rail).style.setProperty("--fill", fill.toFixed(4));
    }
  }
  function onScroll() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }
  addEventListener("scroll", onScroll, { passive: true });
  update();

  // --- WebGL world (progressive enhancement) --------------------------------
  const canvas = document.getElementById("globe") as HTMLCanvasElement | null;
  if (!canvas) return;
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  if (nav.connection?.saveData || (nav.deviceMemory !== undefined && nav.deviceMemory <= 2)) return;

  const mobile = matchMedia("(max-width: 767px), (pointer: coarse)").matches;
  const load = async () => {
    try {
      const { createWorld } = await import("./world");
      const world = createWorld({ canvas, mobile, reducedMotion: reduced });
      if (!world) return;
      root.classList.add("has-world");
      listeners.push((p) => world.setChapter(p));
      velListeners.push((v) => world.kick(v));
      world.setChapter(chapterProgress(tops, vh));
    } catch (err) {
      console.warn("world disabled", err);
    }
  };
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void })
    .requestIdleCallback;
  const idle = (cb: () => void) => (ric ? ric(cb, { timeout: 1500 }) : setTimeout(cb, 200));
  if (document.readyState === "complete") idle(load);
  else addEventListener("load", () => idle(load), { once: true });
}
