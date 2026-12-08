(() => {
  "use strict";

  // Email: the HTML holds only an encoded string, so address harvesters reading the source find nothing.
  document.querySelectorAll(".js-email[data-e]").forEach((el) => {
    try {
      const addr = atob(el.dataset.e).split("").reverse().join("");
      const a = document.createElement("a");
      a.href = "mailto:" + addr;
      a.textContent = addr;
      el.replaceWith(a);
    } catch (err) {
      // Leave the fallback text in place.
    }
  });

  // Visit log: one small background request per page view to the site's
  // own logger, whose address the build puts on <html data-visit-log>. Opening the site once with
  // ?nolog=1 stops it in that browser (for the owner's own visits); ?nolog=0 starts it again.
  const logUrl = document.documentElement.dataset.visitLog;
  if (logUrl && navigator.sendBeacon) {
    let skip = false;
    try {
      const flag = new URLSearchParams(window.location.search).get("nolog");
      if (flag === "1") window.localStorage.setItem("nolog", "1");
      if (flag === "0") window.localStorage.removeItem("nolog");
      skip = window.localStorage.getItem("nolog") === "1";
    } catch (err) {
      skip = false; // storage unavailable: there is no opt-out flag to read
    }
    if (!skip) {
      navigator.sendBeacon(
        logUrl,
        JSON.stringify({ p: window.location.pathname + window.location.hash, r: document.referrer })
      );
    }
  }

  // Open a collapsed presentation group when a link points to an item inside it.
  const revealTarget = () => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const target = document.getElementById(id);
    const group = target ? target.closest("details") : null;
    if (group && !group.open) {
      group.open = true;
      target.scrollIntoView();
    }
  };
  window.addEventListener("hashchange", revealTarget);
  revealTarget();

  // Topic filter for the presentations. Without JavaScript the bar stays hidden and every entry shows.
  const filter = document.querySelector(".topic-filter");
  if (filter) {
    const section = filter.closest("section");
    const chips = Array.from(filter.querySelectorAll(".chip"));
    const status = filter.querySelector(".topic-status");
    const total = section.querySelectorAll(".talk[id]").length;
    const apply = (topic) => {
      chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.topic === topic)));
      section.querySelectorAll("details.group .talk").forEach((li) => {
        li.hidden = Boolean(topic) && li.dataset.topic !== topic;
      });
      section.querySelectorAll("details.group").forEach((d) => {
        const shown = d.querySelectorAll(".talk:not([hidden])").length;
        d.hidden = shown === 0;
        const count = d.querySelector(".count");
        if (count) count.textContent = String(shown);
        d.open = false; // start collapsed; the summary shows how many entries match
      });
      // "Selected" has its own picks for "All" and for each topic (data-sel lists the views).
      const selected = section.querySelector(".entries.selected");
      if (selected) {
        const view = topic || "all";
        let picks = 0;
        selected.querySelectorAll(".talk").forEach((li) => {
          li.hidden = !(li.dataset.sel || "").split(" ").includes(view);
          if (!li.hidden) picks += 1;
        });
        selected.hidden = picks === 0;
        const heading = selected.previousElementSibling;
        if (heading && heading.tagName === "H3") heading.hidden = picks === 0;
      }
      const shown = section.querySelectorAll(".talk[id]:not([hidden])").length;
      status.textContent = topic ? `Showing ${shown} of ${total} presentations.` : "";
    };
    chips.forEach((c) => c.addEventListener("click", () => apply(c.dataset.topic)));
    filter.hidden = false;
  }

  // Capabilities: short names first; the specifics show on request. Without JavaScript and in print
  // every note shows.
  const caps = document.getElementById("capabilities");
  const capTools = caps ? caps.querySelector(".cap-tools") : null;
  const capToggle = capTools ? capTools.querySelector(".cap-toggle") : null;
  if (caps && capToggle && caps.querySelector(".cap-note")) {
    caps.classList.add("cap-compact");
    capTools.hidden = false;
    capToggle.addEventListener("click", () => {
      const open = !caps.classList.toggle("cap-compact");
      capToggle.setAttribute("aria-pressed", String(open));
      capToggle.textContent = open ? "Hide details" : "Show details";
    });
    window.addEventListener("beforeprint", () => caps.classList.remove("cap-compact"));
  }

  // Print every presentation, not only the open groups.
  window.addEventListener("beforeprint", () => {
    document.querySelectorAll("details").forEach((d) => {
      d.open = true;
    });
  });

  // Keep a link in view inside a menu that scrolls sideways on narrow screens: the current tab on
  // load, and the current part of the page as the reader moves through it.
  const keepInView = (a) => {
    const box = a.closest(".nav, .toc ul");
    if (!box || box.scrollWidth <= box.clientWidth) return;
    const ar = a.getBoundingClientRect();
    const br = box.getBoundingClientRect();
    if (ar.left < br.left || ar.right > br.right) {
      box.scrollLeft += ar.left - br.left - (br.width - ar.width) / 2;
    }
  };
  const pageTab = document.querySelector('.nav a[aria-current="page"]');
  if (pageTab) keepInView(pageTab);

  // Mark the menu link of the part being read: the last part whose top has passed a line a quarter of
  // the way down the view, below the sticky bars (the header, and the page's own menu where there is
  // one). Positions are measured after each scroll, so the result depends neither on the order in
  // which the browser reports changes nor on the direction of a jump. A link that was just clicked
  // stays marked until its jump has finished.
  const links = new Map(
    Array.from(document.querySelectorAll('.nav a[href^="#"], .toc a[href^="#"]')).map((a) => [
      decodeURIComponent(a.getAttribute("href").slice(1)),
      a,
    ])
  );
  const targets = Array.from(links.keys())
    .map((id) => document.getElementById(id))
    .filter(Boolean)
    .sort((x, y) => (x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  if (targets.length === 0) return;
  const bars = Array.from(document.querySelectorAll(".site-header, .toc"));
  // Above the first part of a tab page (its intro, or the presentation filter), its menu marks the
  // first part; the one-page menu marks nothing above the first section.
  const tocFirst = document.querySelector('.toc a[href^="#"]');
  const firstPart = tocFirst ? decodeURIComponent(tocFirst.getAttribute("href").slice(1)) : null;
  const setActive = (id) => {
    links.forEach((a, key) => {
      if (key === id) {
        if (a.getAttribute("aria-current") !== "true") {
          a.setAttribute("aria-current", "true");
          keepInView(a);
        }
      } else {
        a.removeAttribute("aria-current");
      }
    });
  };
  const measure = () => {
    const top = Math.max(0, ...bars.map((b) => b.getBoundingClientRect().bottom));
    const line = top + (window.innerHeight - top) * 0.25;
    let current = null;
    targets.forEach((t) => {
      // Skip parts hidden by the presentation filter.
      if (t.getClientRects().length && t.getBoundingClientRect().top <= line) current = t.id;
    });
    setActive(current || firstPart);
  };
  let held = false;
  let holdTimer = 0;
  const releaseAfter = (ms) => {
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      held = false;
    }, ms);
  };
  links.forEach((a, id) => {
    a.addEventListener("click", () => {
      held = true;
      setActive(id);
      releaseAfter(1200);
    });
  });
  let queued = false;
  const onScroll = () => {
    if (held) {
      releaseAfter(200); // the jump is still running; let go once scrolling pauses
      return;
    }
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      measure();
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  window.addEventListener("load", onScroll);
  measure();
})();

// Back to top (phones; style.css hides it on wider screens). It shows once the reader is more than a
// screen down a page longer than two screens, going either way, and goes again within a screen of the
// top (user, 2 Dec. 2026: shown only on the way back up, it went unseen).
(() => {
  "use strict";
  const btn = document.querySelector(".to-top");
  if (!btn) return;
  btn.hidden = false;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  let shown = false;
  let jumping = false;
  const show = (v) => {
    if (v === shown) return;
    shown = v;
    btn.classList.toggle("shown", v);
  };
  const update = () => {
    const y = window.scrollY;
    const vh = window.innerHeight;
    if (jumping) {
      if (y <= 2) jumping = false;
      show(false);
      return;
    }
    show(document.documentElement.scrollHeight > 2 * vh && y > vh);
  };
  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      update();
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  btn.addEventListener("click", () => {
    jumping = true;
    show(false);
    window.setTimeout(() => {
      jumping = false;
    }, 2000);
    window.scrollTo({ top: 0, behavior: reduce.matches ? "auto" : "smooth" });
    const brand = document.querySelector(".brand");
    if (brand) brand.focus({ preventScroll: true });
  });
  update();
})();

// X timeline beside Fig. 1 (wide screens only; style.css hides the box below 1024 px). X's script is
// fetched only once the box is shown and near the screen, so phones and tablets make no request to X.
// dnt: X does not use the timeline or this page for personalized suggestions and ads. If X's script is
// blocked or the timeline does not come, the box keeps its heading and the link to the profile.
(() => {
  "use strict";
  const box = document.querySelector(".xfeed");
  if (!box || !("IntersectionObserver" in window)) return;
  const frame = box.querySelector(".xfeed-frame");
  // ?xdebug=1 writes under the box why X's posts did or did not come (8 Dec. 2026: X cannot be reached from
  // where the site is built, so this is how a visit tells what happened). Visitors never see it.
  const debug = /(?:^|[?&])xdebug=1(?:&|$)/.test(window.location.search);
  let note = null;
  const say = (msg) => {
    if (!debug) return;
    if (!note) {
      note = document.createElement("p");
      note.className = "xfeed-debug";
      box.append(note);
    }
    note.textContent = "X: " + msg;
  };
  let started = false;
  let settled = false;
  const finish = (el, why) => {
    if (el) {
      settled = true;
      box.classList.remove("is-loading", "is-failed");
      box.classList.add("is-ready");
      say("posts loaded");
    } else if (!settled) {
      settled = true;
      box.classList.remove("is-loading");
      box.classList.add("is-failed");
      say(why);
    }
  };
  const render = () => {
    const w = window.twttr && window.twttr.widgets;
    if (!w || typeof w.createTimeline !== "function") {
      finish(null, "X's script loaded without its widget functions");
      return;
    }
    w.createTimeline({ sourceType: "profile", screenName: box.dataset.x }, frame, {
      height: 375, // ends level with the Fig. 1 caption from 1280 px up
      chrome: "noheader nofooter noborders transparent",
      dnt: true,
    }).then(
      (el) => finish(el, "X answered with no timeline (protected or empty account, or X refused this browser)"),
      () => finish(null, "X's widget reported an error")
    );
  };
  const start = () => {
    started = true;
    box.classList.add("is-loading");
    say("loading");
    window.setTimeout(() => finish(null, "no answer from X within 15 s"), 15000);
    const s = document.createElement("script");
    s.src = "https://platform.twitter.com/widgets.js";
    s.async = true;
    s.charset = "utf-8";
    s.onload = () => {
      if (window.twttr && typeof window.twttr.ready === "function") window.twttr.ready(render);
      else render();
    };
    s.onerror = () => finish(null, "X's script was blocked or did not load (private window, blocker or network)");
    document.head.append(s);
  };
  const io = new IntersectionObserver(
    (entries) => {
      if (started || !entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      start();
    },
    { rootMargin: "600px 0px" }
  );
  io.observe(box);
})();
