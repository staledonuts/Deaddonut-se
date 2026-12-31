(() => {
  "use strict";

  // 1. Click-to-zoom lightbox for screenshots & media figures
  function initLightbox() {
    const lightbox = document.getElementById("lightbox");
    const imgEl = document.getElementById("lightbox-img");
    const capEl = document.getElementById("lightbox-caption");
    const closeBtn = lightbox?.querySelector(".lightbox-close");
    if (!lightbox || !imgEl || !capEl) return;

    const close = () => {
      lightbox.hidden = true;
      imgEl.src = "";
      document.body.style.overflow = "";
    };

    document.addEventListener("click", (ev) => {
      const target = ev.target;
      if (target instanceof HTMLImageElement && target.dataset.lightbox === "true") {
        imgEl.src = target.dataset.fullSrc || target.currentSrc || target.src;
        imgEl.alt = target.alt || "";
        capEl.textContent = target.alt || "";
        lightbox.hidden = false;
        document.body.style.overflow = "hidden";
      }
    });

    closeBtn?.addEventListener("click", close);
    lightbox.addEventListener("click", (ev) => {
      if (ev.target === lightbox) close();
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && !lightbox.hidden) close();
    });
  }

  // 2. Interactive Year/Month timeline media gallery (/media/)
  function initMediaTimeline() {
    const gallery = document.querySelector("[data-media-gallery]");
    if (!gallery) return;

    const buttons = Array.from(gallery.querySelectorAll("[data-timeline-month]"));
    const panels = Array.from(gallery.querySelectorAll("[data-month-panel]"));
    if (buttons.length === 0 || panels.length === 0) return;

    const selectMonth = (monthKey, updateHash) => {
      const targetPanel = panels.find((p) => p.dataset.monthPanel === monthKey);
      if (!targetPanel) return false;

      // Pause any playing videos in panels that are being hidden.
      panels.forEach((panel) => {
        const isTarget = panel === targetPanel;
        if (!isTarget && !panel.hidden) {
          panel.querySelectorAll("video").forEach((v) => v.pause());
        }
        panel.hidden = !isTarget;
      });

      buttons.forEach((btn) => {
        const active = btn.dataset.timelineMonth === monthKey;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });

      if (updateHash && window.location.hash !== `#${monthKey}`) {
        history.replaceState(null, "", `#${monthKey}`);
      }
      return true;
    };

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.timelineMonth;
        if (key) selectMonth(key, true);
      });
    });

    // Per-month All / Screenshots / Videos filter buttons.
    panels.forEach((panel) => {
      const filterBtns = Array.from(panel.querySelectorAll("[data-media-filter]"));
      const cards = Array.from(panel.querySelectorAll("[data-media-kind]"));
      filterBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const mode = btn.dataset.mediaFilter;
          filterBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
          cards.forEach((card) => {
            const visible = mode === "all" || card.dataset.mediaKind === mode;
            if (!visible) {
              card.querySelectorAll("video").forEach((v) => v.pause());
            }
            card.hidden = !visible;
          });
        });
      });
    });

    // Sync initial selection with URL hash (e.g. /media/#2026-10).
    const syncFromHash = () => {
      const hashKey = window.location.hash.replace(/^#/, "");
      if (hashKey) {
        selectMonth(hashKey, false);
      }
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
  }

  // 3. Defer YouTube iframe embeds until the page background has loaded & painted
  function initDeferredEmbeds() {
    const frames = Array.from(document.querySelectorAll("iframe[data-src]"));
    if (frames.length === 0) return;

    let started = false;
    const loadEmbeds = () => {
      if (started) return;
      started = true;
      requestAnimationFrame(() => {
        frames.forEach((frame) => {
          const src = frame.dataset.src;
          if (src && !frame.getAttribute("src")) {
            frame.setAttribute("src", src);
          }
        });
      });
    };

    const bgUrl = document.body.dataset.pageBg;
    if (!bgUrl || bgUrl === "none") {
      loadEmbeds();
      return;
    }

    const fallbackTimer = window.setTimeout(loadEmbeds, 800);
    const finish = () => {
      window.clearTimeout(fallbackTimer);
      loadEmbeds();
    };

    const img = new Image();
    img.src = bgUrl;
    if (typeof img.decode === "function") {
      img.decode().then(finish, finish);
    } else if (img.complete) {
      finish();
    } else {
      img.addEventListener("load", finish, { once: true });
      img.addEventListener("error", finish, { once: true });
    }
  }

  // 4. Prefetch custom post background images on link hover/focus/touch
  function initBgPrefetch() {
    const prefetched = new Set();
    const prefetch = (url) => {
      if (!url || url === "none" || prefetched.has(url)) return;
      prefetched.add(url);
      const img = new Image();
      img.src = url;
    };

    document.querySelectorAll("[data-prefetch-bg]").forEach((el) => {
      const url = el.getAttribute("data-prefetch-bg");
      if (!url) return;
      const trigger = () => prefetch(url);
      el.addEventListener("pointerenter", trigger, { once: true, passive: true });
      el.addEventListener("focusin", trigger, { once: true, passive: true });
      el.addEventListener("touchstart", trigger, { once: true, passive: true });
    });
  }

  // 5. Crawler-protected links (decoded and opened only on trusted user clicks)
  function initProtectedLinks() {
    const decodeToken = (token) => {
      try {
        const bin = atob(token);
        if (bin.length <= 8) return null;
        const key = new Uint8Array(8);
        for (let i = 0; i < 8; i += 1) {
          key[i] = bin.charCodeAt(i);
        }
        const out = new Uint8Array(bin.length - 8);
        for (let i = 0; i < out.length; i += 1) {
          const mask = key[i % 8] ^ ((i * 31 + 17) & 0xff);
          out[i] = bin.charCodeAt(8 + i) ^ mask;
        }
        const url = new TextDecoder().decode(out);
        if (
          url.startsWith("https://") ||
          url.startsWith("http://") ||
          url.startsWith("/")
        ) {
          return url;
        }
      } catch (_) {
        return null;
      }
      return null;
    };

    const openProtected = (el) => {
      const token = el.getAttribute("data-pl");
      if (!token) return;
      const url = decodeToken(token);
      if (!url) return;
      if (url.startsWith("/")) {
        window.location.assign(url);
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    };

    document.addEventListener("click", (ev) => {
      if (!ev.isTrusted) return;
      const btn = ev.target instanceof Element ? ev.target.closest("[data-pl]") : null;
      if (!btn) return;
      openProtected(btn);
    });

    document.addEventListener("auxclick", (ev) => {
      if (!ev.isTrusted || ev.button !== 1) return;
      const btn = ev.target instanceof Element ? ev.target.closest("[data-pl]") : null;
      if (!btn) return;
      openProtected(btn);
    });
  }

  initLightbox();
  initMediaTimeline();
  initDeferredEmbeds();
  initBgPrefetch();
  initProtectedLinks();
})();
