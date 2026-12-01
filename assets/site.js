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

  // Visit log (see the note in the footer): one small background request per page view to the site's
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

  // Underline the navigation link of the section being read: the last section whose top has passed a
  // line a quarter of the way down the view, below the sticky header. Positions are measured after each
  // scroll, so the result depends neither on the order in which the browser reports changes nor on the
  // direction of a jump. A link that was just clicked stays underlined until its jump has finished.
  const links = new Map(
    Array.from(document.querySelectorAll('.nav a[href^="#"]')).map((a) => [
      decodeURIComponent(a.getAttribute("href").slice(1)),
      a,
    ])
  );
  const sections = Array.from(document.querySelectorAll("section[id]")).filter((s) => links.has(s.id));
  if (sections.length === 0) return;
  const bar = document.querySelector(".site-header");
  const setActive = (id) => {
    links.forEach((a, key) => {
      if (key === id) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  };
  const measure = () => {
    const top = bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
    const line = top + (window.innerHeight - top) * 0.25;
    let current = null;
    sections.forEach((s) => {
      if (s.getBoundingClientRect().top <= line) current = s.id;
    });
    setActive(current);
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
