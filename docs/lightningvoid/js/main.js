(() => {
  "use strict";

  // 1. Boot any Odin WASM canvases embedded via ::wasm[id](/wasm/module.wasm)
  function initWasmCanvases() {
    const canvases = document.querySelectorAll("canvas[data-wasm]");
    if (canvases.length === 0) return;
    if (typeof odin === "undefined" || typeof odin.runWasm !== "function") {
      console.error("[main.js] odin.js runtime not loaded for WASM canvas.");
      return;
    }

    const syncCanvasSize = (canvas) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        syncCanvasSize(entry.target);
      }
    });

    canvases.forEach((canvas) => {
      syncCanvasSize(canvas);
      resizeObserver.observe(canvas);
      const wasmUrl = canvas.dataset.wasm;
      const wmi = new odin.WasmMemoryInterface();
      odin.runWasm(wasmUrl, null, null, wmi).catch((err) => {
        console.error(`[main.js] Failed to run WASM module ${wasmUrl}:`, err);
      });
    });
  }

  // 2. Click-to-zoom lightbox for screenshots & media figures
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
        imgEl.src = target.currentSrc || target.src;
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

  // 3. Interactive Year/Month timeline media gallery (/media/)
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

  initWasmCanvases();
  initLightbox();
  initMediaTimeline();
})();
