import { createIcons, icons } from "lucide";
import Chart from "chart.js/auto";

const lucide = {
  createIcons: () => createIcons({ icons }),
};
if (typeof window !== "undefined") {
  window.lucide = lucide;
  window.Chart = Chart;
}

/**
 * Mounts the interactive BidOrbis Ardena Glass runtime onto the React shell.
 * Returns a cleanup callback so React 18 StrictMode remounts cleanly.
 */
export function mountFormaErpEngine({ MONTHLY, NAV_GROUPS, ROLES, createInitialState }) {
  const controller = new AbortController();
  const { signal } = controller;
  const state = createInitialState();

  let charts = [];
  let navTimer = null;
  let loginChartEntrance = false;

  function clearCharts() {
    charts.forEach(c => { try { c.destroy(); } catch {} });
    charts = [];
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }
  function fmtMoney(n) { const v = Math.round(n); return (v < 0 ? "-₹" : "₹") + Math.abs(v).toLocaleString("en-IN"); }

  function showToast(msg, tone = "success") {
    const host = document.getElementById("toastHost");
    const el = document.createElement("div");
    const color = tone === "danger" ? "var(--danger)" : tone === "warning" ? "var(--warning)" : "var(--success)";
    el.className = "pointer-events-auto glass-dropdown rounded-full px-4 py-2 text-xs font-medium text-[var(--text-primary)] flex items-center gap-2 anim-toast";
    el.innerHTML = `<span class="w-2 h-2 rounded-full" style="background:${color}"></span><span>${esc(msg)}</span>`;
    host.appendChild(el);
    setTimeout(() => { el.style.opacity = "0"; el.style.transition = "opacity 200ms"; setTimeout(() => el.remove(), 220); }, 2300);
  }

  function applyThemeAndAttrs() {
    const root = document.documentElement;
    const resolved = state.themeMode === "light" ? "light" : "dark";
    state.themeMode = resolved;
    root.classList.add("theme-smooth");
    root.setAttribute("data-theme", resolved);
    root.setAttribute("data-density", state.density);
    root.setAttribute("data-sidebar", state.narrow ? "narrow" : "wide");

    const iconEl = document.getElementById("topThemeIcon");
    if (iconEl) {
      iconEl.setAttribute("data-lucide", resolved === "dark" ? "moon" : "sun");
    }
    try {
      localStorage.setItem("forma_ardena_theme", resolved);
      localStorage.setItem("forma_ardena_density", state.density);
    } catch {}
    setTimeout(() => root.classList.remove("theme-smooth"), 220);
    if (window.lucide) lucide.createIcons();
  }

  // Elastic Stretching Pill Animation (stretches from current tab to target tab, then snaps smoothly)
  function animateSidebarPill(root, targetRoute, animate = true) {
    if (!root) return;
    const nav = root.querySelector("[data-sidebar-nav]");
    const pill = root.querySelector("[data-nav-pill]");
    if (!nav || !pill) return;

    const btns = Array.from(nav.querySelectorAll("[data-go]"));
    const targetBtn = btns.find(b => b.dataset.go === targetRoute);
    if (!targetBtn) { pill.style.opacity = "0"; return; }

    // Update active text/badge styles in-place without rebuilding DOM
    btns.forEach(b => {
      const isActive = b.dataset.go === targetRoute;
      b.dataset.navActive = isActive ? "1" : "0";
      if (b.dataset.narrowBtn === "1") {
        b.className = `sidebar-nav-btn glide-hover-item w-10 h-10 rounded-[14px] flex items-center justify-center ${isActive ? "text-white" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"}`;
      } else {
        const locked = b.dataset.locked === "1";
        b.className = `sidebar-nav-btn glide-hover-item w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[14px] text-[13px] font-medium ${isActive ? "text-white" : locked ? "text-[var(--text-muted)] opacity-45" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"}`;
      }
      const badge = b.querySelector("[data-nav-badge]");
      if (badge) {
        const isDanger = badge.dataset.danger === "1";
        badge.className = `tabular-nums text-[10px] font-semibold min-w-[20px] h-5 px-1.5 rounded-full inline-flex items-center justify-center transition-colors duration-300 ${isActive ? "bg-white/25 text-white" : isDanger ? "bg-[var(--accent)] text-white" : "bg-[var(--bg-subcard)] text-[var(--text-muted)]"}`;
      }
    });

    const navRect = nav.getBoundingClientRect();
    const targetRect = targetBtn.getBoundingClientRect();
    const newTop = targetRect.top - navRect.top + nav.scrollTop;
    const newHeight = targetRect.height;
    const newLeft = targetRect.left - navRect.left;
    const newWidth = targetRect.width;

    const prevTop = parseFloat(pill.dataset.top);
    const prevHeight = parseFloat(pill.dataset.height);

    const isNarrowBtn = targetBtn.dataset.narrowBtn === "1";
    pill.style.opacity = "1";
    if (isNarrowBtn) {
      pill.style.left = "50%";
      pill.style.marginLeft = -(newWidth / 2) + "px";
      pill.style.width = newWidth + "px";
      pill.style.right = "auto";
    } else {
      pill.style.left = "12px";
      pill.style.right = "12px";
      pill.style.marginLeft = "0px";
      pill.style.width = "auto";
    }

    // Cancel any in-flight glide rAF cleanly
    if (pill._glideRaf) {
      cancelAnimationFrame(pill._glideRaf);
      pill._glideRaf = null;
    }

    const resetAllZooms = () => {
      btns.forEach(b => {
        const lbl = b.querySelector("[data-nav-label]");
        if (lbl) lbl.style.transform = "";
        else b.style.transform = "";
      });
    };

    if (!animate || isNaN(prevTop) || Math.abs(newTop - prevTop) < 1) {
      resetAllZooms();
      pill.style.height = newHeight + "px";
      pill.style.transform = `translate3d(0, ${newTop}px, 0)`;
      pill.dataset.top = String(newTop);
      pill.dataset.height = String(newHeight);
      return;
    }

    // Cache every button's vertical center ONCE before animating (zero layout thrash during glide)
    const btnMetrics = btns.map(b => {
      const r = b.getBoundingClientRect();
      const top = r.top - navRect.top + nav.scrollTop;
      return {
        btn: b,
        lbl: b.querySelector("[data-nav-label]"),
        centerY: top + r.height / 2,
        height: r.height
      };
    });

    const startTop = prevTop;
    const dist = newTop - startTop;
    // Lush slow-fast-slow duration (~40% slower: 10% + 20% + 10% gentler speed)
    const duration = Math.min(920, Math.max(620, 580 + Math.abs(dist) * 0.58));
    const startTime = performance.now();

    // Smooth S-curve (slow start -> fast middle -> slow settle)
    const easeInOutQuart = t => t < 0.5
      ? 8 * t * t * t * t
      : 1 - Math.pow(-2 * t + 2, 4) / 2;

    pill.style.height = newHeight + "px";

    const step = now => {
      const rawT = Math.min(1, (now - startTime) / duration);
      const eased = easeInOutQuart(rawT);
      const curY = startTop + dist * eased;
      const pillCenterY = curY + newHeight / 2;

      pill.style.transform = `translate3d(0, ${curY.toFixed(2)}px, 0)`;
      pill.dataset.top = String(curY);

      // Pass-through +15% text zoom (fades out gently as pill settles at rawT -> 1)
      const motionEnvelope = Math.sin(rawT * Math.PI); // 0 at start, 1 in middle, 0 at settle
      for (const m of btnMetrics) {
        const d = Math.abs(pillCenterY - m.centerY);
        const radius = m.height * 1.15;
        let scale = 1;
        if (d < radius && motionEnvelope > 0.01) {
          const bell = Math.cos((d / radius) * (Math.PI / 2));
          scale = 1 + 0.15 * bell * Math.min(1, motionEnvelope * 1.6);
        }
        if (m.lbl) m.lbl.style.transform = scale > 1.001 ? `scale(${scale.toFixed(4)})` : "";
        else m.btn.style.transform = scale > 1.001 ? `scale(${scale.toFixed(4)})` : "";
      }

      if (rawT < 1) {
        pill._glideRaf = requestAnimationFrame(step);
      } else {
        pill._glideRaf = null;
        pill.style.transform = `translate3d(0, ${newTop}px, 0)`;
        pill.dataset.top = String(newTop);
        pill.dataset.height = String(newHeight);
        resetAllZooms();
      }
    };

    pill._glideRaf = requestAnimationFrame(step);
  }

  // Smooth navigation with Elastic Pill Stretch + Ardena Glass Skeleton Loader
  function navigateTo(routeId, skipSkeleton = false) {
    if (navTimer) clearTimeout(navTimer);
    const changed = state.route !== routeId;
    state.route = routeId;
    state.roleMenuOpen = false;
    document.getElementById("mobileDrawer").classList.add("hidden");
    document.getElementById("mainStage").scrollTop = 0;

    // Animate persistent pill in-place (zero sidebar DOM rebuild!)
    animateSidebarPill(document.getElementById("desktopSidebar"), routeId, changed);
    animateSidebarPill(document.getElementById("mobileSidebarHost"), routeId, changed);

    if (skipSkeleton) {
      state.loadingRoute = false;
      renderStage();
      return;
    }

    state.loadingRoute = true;
    renderSkeletonStage();
    navTimer = setTimeout(() => {
      state.loadingRoute = false;
      renderStage();
    }, 240);
  }

  function renderSkeletonStage() {
    clearCharts();
    const host = document.getElementById("stageContent");
    host.innerHTML = `
      <div class="space-y-5 pb-8">
        <div class="flex items-end justify-between gap-4">
          <div class="space-y-2"><div class="skel h-3 w-28"></div><div class="skel h-7 w-56"></div></div>
          <div class="skel h-9 w-36 rounded-full"></div>
        </div>
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          ${[1,2,3,4].map(() => `<div class="glass-surface p-5 space-y-3"><div class="skel h-3 w-24"></div><div class="skel h-6 w-28"></div></div>`).join("")}
        </div>
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div class="glass-surface p-5 space-y-3"><div class="skel h-4 w-36"></div><div class="skel h-40 w-full"></div></div>
          <div class="glass-surface p-5 space-y-3"><div class="skel h-4 w-36"></div><div class="skel h-40 w-full"></div></div>
        </div>
      </div>
    `;
  }

  function getCounts() {
    return {
      leads: state.leads.filter(l => l.status === "New" || l.status === "Qualified").length,
      deals: state.deals.filter(d => d.stage !== "Closed Won").length,
      orders: state.salesOrders.filter(o => o.status !== "Fulfilled").length,
      overdue: state.invoices.filter(i => i.status === "Overdue").length,
      lowStock: state.products.filter(p => p.stock <= p.reorder).length,
      approvals: state.approvals.filter(a => a.status === "Pending").length,
      chat: Object.values(state.chatMessages).reduce((a, list) => a + list.length, 0)
    };
  }

  function buildSidebarHtml(isMobile) {
    const narrow = state.narrow && !isMobile;
    const counts = getCounts();
    const role = ROLES.find(r => r.id === state.roleId) || ROLES[0];
    const totalRev = state.invoices.reduce((a, i) => a + i.total, 0) + state.salesOrders.reduce((a, o) => a + o.total, 0);
    const paidCount = state.invoices.filter(i => i.status === "Paid").length;

    return `
      <div class="h-full ${isMobile ? "" : "p-3 pr-0"}">
        <div class="flex flex-col h-full sidebar-glass ${isMobile ? "rounded-none border-y-0 border-l-0" : "rounded-[22px]"} overflow-hidden">
          <div class="${narrow ? "px-2 pt-3 pb-2 flex flex-col items-center gap-2.5" : "px-4 pt-4 pb-3 flex items-center justify-between gap-2"} shrink-0">
            <button type="button" data-go="dashboard" aria-label="BidOrbis Dashboard" class="flex items-center gap-2.5 min-w-0 text-left">
              ${narrow
                ? `<span class="w-9 h-9 rounded-[12px] bg-[var(--accent)] text-white flex items-center justify-center shrink-0 shadow-sm"><svg xmlns="http://www.w3.org/2000/svg" viewBox="516 442 140 124" fill="currentColor" class="w-5 h-5 text-white block" role="img" aria-label="BidOrbis"><path d="M 618.960938 448.320312 C 629.945312 448.320312 637.761719 450.507812 642.398438 454.878906 C 647.039062 459.253906 649.359375 465.867188 649.359375 474.71875 L 649.359375 482.402344 C 649.359375 491.359375 645.945312 498.136719 639.121094 502.71875 C 646.480469 506.988281 650.160156 513.867188 650.160156 523.359375 L 650.160156 532.640625 C 650.160156 536.910156 649.679688 540.75 648.71875 544.160156 C 647.761719 547.574219 646.1875 550.480469 644 552.878906 C 641.8125 555.28125 638.90625 557.121094 635.28125 558.402344 C 631.652344 559.679688 627.171875 560.320312 621.839844 560.320312 L 526.800781 560.320312 C 523.601562 560.320312 522 558.71875 522 555.519531 L 522 453.121094 C 522 449.921875 523.601562 448.320312 526.800781 448.320312 Z M 546.480469 494.878906 L 612.078125 494.878906 C 617.414062 494.878906 621.039062 494.082031 622.960938 492.480469 C 624.882812 490.878906 625.839844 488.535156 625.839844 485.441406 L 625.839844 480 C 625.839844 476.695312 624.90625 474.265625 623.039062 472.71875 C 621.171875 471.175781 618.160156 470.402344 614 470.402344 L 548.558594 470.402344 C 547.171875 470.402344 546.480469 471.09375 546.480469 472.480469 Z M 546.480469 512.320312 L 546.480469 536.160156 C 546.480469 537.546875 547.171875 538.242188 548.558594 538.242188 L 614.160156 538.242188 C 618.425781 538.242188 621.464844 537.46875 623.28125 535.921875 C 625.09375 534.375 626 531.894531 626 528.480469 L 626 522.402344 C 626 519.09375 625.011719 516.589844 623.039062 514.878906 C 621.066406 513.175781 617.414062 512.320312 612.078125 512.320312 Z M 546.480469 512.320312 "/></svg></span>`
                : `<div class="min-w-0 flex flex-col gap-1">${`<svg xmlns="http://www.w3.org/2000/svg" viewBox="520 438 880 125" fill="currentColor" class="h-[20px] w-auto max-w-[144px] text-[var(--logo-color)] block shrink-0" role="img" aria-label="BidOrbis"><path d="M 618.960938 448.320312 C 629.945312 448.320312 637.761719 450.507812 642.398438 454.878906 C 647.039062 459.253906 649.359375 465.867188 649.359375 474.71875 L 649.359375 482.402344 C 649.359375 491.359375 645.945312 498.136719 639.121094 502.71875 C 646.480469 506.988281 650.160156 513.867188 650.160156 523.359375 L 650.160156 532.640625 C 650.160156 536.910156 649.679688 540.75 648.71875 544.160156 C 647.761719 547.574219 646.1875 550.480469 644 552.878906 C 641.8125 555.28125 638.90625 557.121094 635.28125 558.402344 C 631.652344 559.679688 627.171875 560.320312 621.839844 560.320312 L 526.800781 560.320312 C 523.601562 560.320312 522 558.71875 522 555.519531 L 522 453.121094 C 522 449.921875 523.601562 448.320312 526.800781 448.320312 Z M 546.480469 494.878906 L 612.078125 494.878906 C 617.414062 494.878906 621.039062 494.082031 622.960938 492.480469 C 624.882812 490.878906 625.839844 488.535156 625.839844 485.441406 L 625.839844 480 C 625.839844 476.695312 624.90625 474.265625 623.039062 472.71875 C 621.171875 471.175781 618.160156 470.402344 614 470.402344 L 548.558594 470.402344 C 547.171875 470.402344 546.480469 471.09375 546.480469 472.480469 Z M 546.480469 512.320312 L 546.480469 536.160156 C 546.480469 537.546875 547.171875 538.242188 548.558594 538.242188 L 614.160156 538.242188 C 618.425781 538.242188 621.464844 537.46875 623.28125 535.921875 C 625.09375 534.375 626 531.894531 626 528.480469 L 626 522.402344 C 626 519.09375 625.011719 516.589844 623.039062 514.878906 C 621.066406 513.175781 617.414062 512.320312 612.078125 512.320312 Z M 546.480469 512.320312 "/><path d="M 687.917969 440 C 690.265625 440 691.4375 441.175781 691.4375 443.519531 L 691.4375 458.71875 C 691.4375 461.175781 690.265625 462.402344 687.917969 462.402344 L 672.238281 462.402344 C 669.78125 462.402344 668.558594 461.175781 668.558594 458.71875 L 668.558594 443.519531 C 668.558594 441.175781 669.78125 440 672.238281 440 Z M 687.917969 472.480469 C 690.265625 472.480469 691.4375 473.707031 691.4375 476.160156 L 691.4375 556.800781 C 691.4375 559.148438 690.265625 560.320312 687.917969 560.320312 L 672.238281 560.320312 C 669.890625 560.320312 668.71875 559.148438 668.71875 556.800781 L 668.71875 476.160156 C 668.71875 473.707031 669.890625 472.480469 672.238281 472.480469 Z M 687.917969 472.480469 "/><path d="M 808.558594 472.480469 L 808.558594 443.839844 C 808.558594 441.496094 809.730469 440.320312 812.078125 440.320312 L 827.757812 440.320312 C 830.101562 440.320312 831.277344 441.496094 831.277344 443.839844 L 831.277344 528 C 831.277344 533.761719 830.636719 538.695312 829.355469 542.800781 C 828.078125 546.910156 825.972656 550.265625 823.039062 552.878906 C 820.101562 555.496094 816.183594 557.386719 811.277344 558.558594 C 806.371094 559.734375 800.34375 560.320312 793.195312 560.320312 L 748.398438 560.320312 C 741.144531 560.320312 735.089844 559.734375 730.238281 558.558594 C 725.382812 557.386719 721.488281 555.496094 718.558594 552.878906 C 715.621094 550.265625 713.519531 546.910156 712.238281 542.800781 C 710.957031 538.695312 710.316406 533.761719 710.316406 528 L 710.316406 504.960938 C 710.316406 499.199219 710.957031 494.265625 712.238281 490.160156 C 713.519531 486.054688 715.621094 482.695312 718.558594 480.082031 C 721.488281 477.46875 725.382812 475.546875 730.238281 474.320312 C 735.089844 473.097656 741.144531 472.480469 748.398438 472.480469 Z M 790.957031 541.121094 C 794.476562 541.121094 797.355469 540.828125 799.597656 540.242188 C 801.839844 539.65625 803.621094 538.695312 804.957031 537.359375 C 806.289062 536.027344 807.222656 534.242188 807.757812 532 C 808.289062 529.761719 808.558594 526.933594 808.558594 523.519531 L 808.558594 491.679688 L 750.636719 491.679688 C 747.222656 491.679688 744.398438 491.976562 742.15625 492.558594 C 739.917969 493.148438 738.128906 494.105469 736.796875 495.441406 C 735.464844 496.777344 734.53125 498.589844 733.996094 500.878906 C 733.464844 503.175781 733.195312 505.976562 733.195312 509.28125 L 733.195312 523.519531 C 733.195312 526.933594 733.464844 529.761719 733.996094 532 C 734.53125 534.242188 735.464844 536.027344 736.796875 537.359375 C 738.128906 538.695312 739.917969 539.65625 742.15625 540.242188 C 744.398438 540.828125 747.222656 541.121094 750.636719 541.121094 Z M 790.957031 541.121094 "/><path d="M 944.554688 448.320312 C 952.660156 448.320312 959.566406 449.09375 965.273438 450.640625 C 970.980469 452.1875 975.621094 454.640625 979.195312 458 C 982.769531 461.359375 985.355469 465.707031 986.953125 471.039062 C 988.554688 476.375 989.355469 482.878906 989.355469 490.558594 L 989.355469 518.082031 C 989.355469 525.761719 988.554688 532.296875 986.953125 537.679688 C 985.355469 543.066406 982.769531 547.441406 979.195312 550.800781 C 975.621094 554.160156 970.980469 556.589844 965.273438 558.082031 C 959.566406 559.574219 952.660156 560.320312 944.554688 560.320312 L 895.113281 560.320312 C 887.007812 560.320312 880.128906 559.574219 874.476562 558.082031 C 868.820312 556.589844 864.207031 554.160156 860.636719 550.800781 C 857.0625 547.441406 854.445312 543.066406 852.796875 537.679688 C 851.140625 532.296875 850.316406 525.761719 850.316406 518.082031 L 850.316406 490.558594 C 850.316406 482.878906 851.140625 476.375 852.796875 471.039062 C 854.445312 465.707031 857.0625 461.359375 860.636719 458 C 864.207031 454.640625 868.820312 452.1875 874.476562 450.640625 C 880.128906 449.09375 887.007812 448.320312 895.113281 448.320312 Z M 874.796875 516.320312 C 874.796875 520.480469 875.140625 523.976562 875.835938 526.800781 C 876.527344 529.628906 877.675781 531.867188 879.273438 533.519531 C 880.875 535.175781 883.035156 536.347656 885.753906 537.039062 C 888.476562 537.734375 891.914062 538.082031 896.074219 538.082031 L 943.59375 538.082031 C 947.753906 538.082031 951.195312 537.734375 953.914062 537.039062 C 956.636719 536.347656 958.796875 535.175781 960.394531 533.519531 C 961.996094 531.867188 963.140625 529.628906 963.835938 526.800781 C 964.527344 523.976562 964.875 520.480469 964.875 516.320312 L 964.875 492.320312 C 964.875 488.160156 964.527344 484.667969 963.835938 481.839844 C 963.140625 479.015625 961.996094 476.777344 960.394531 475.121094 C 958.796875 473.46875 956.636719 472.296875 953.914062 471.601562 C 951.195312 470.910156 947.753906 470.558594 943.59375 470.558594 L 896.074219 470.558594 C 891.914062 470.558594 888.476562 470.910156 885.753906 471.601562 C 883.035156 472.296875 880.875 473.46875 879.273438 475.121094 C 877.675781 476.777344 876.527344 479.015625 875.835938 481.839844 C 875.140625 484.667969 874.796875 488.160156 874.796875 492.320312 Z M 874.796875 516.320312 "/><path d="M 1091.113281 472.480469 C 1093.03125 472.480469 1093.992188 473.441406 1093.992188 475.359375 L 1093.992188 488.800781 C 1093.992188 490.71875 1093.03125 491.679688 1091.113281 491.679688 L 1048.550781 491.679688 C 1045.136719 491.679688 1042.3125 491.976562 1040.074219 492.558594 C 1037.832031 493.148438 1036.046875 494.109375 1034.714844 495.441406 C 1033.378906 496.777344 1032.445312 498.585938 1031.914062 500.878906 C 1031.378906 503.175781 1031.113281 505.976562 1031.113281 509.28125 L 1031.113281 556.800781 C 1031.113281 559.148438 1029.9375 560.320312 1027.59375 560.320312 L 1011.914062 560.320312 C 1009.457031 560.320312 1008.230469 559.148438 1008.230469 556.800781 L 1008.230469 504.960938 C 1008.230469 499.199219 1008.871094 494.265625 1010.152344 490.160156 C 1011.433594 486.054688 1013.539062 482.695312 1016.472656 480.082031 C 1019.40625 477.46875 1023.296875 475.546875 1028.152344 474.320312 C 1033.003906 473.09375 1039.058594 472.480469 1046.3125 472.480469 Z M 1091.113281 472.480469 "/><path d="M 1125.671875 440.320312 C 1128.015625 440.320312 1129.191406 441.496094 1129.191406 443.839844 L 1129.191406 472.480469 L 1189.191406 472.480469 C 1196.335938 472.480469 1202.363281 473.09375 1207.269531 474.320312 C 1212.175781 475.546875 1216.09375 477.46875 1219.03125 480.078125 C 1221.964844 482.695312 1224.070312 486.054688 1225.351562 490.160156 C 1226.628906 494.265625 1227.269531 499.199219 1227.269531 504.960938 L 1227.269531 528 C 1227.269531 533.761719 1226.628906 538.695312 1225.351562 542.800781 C 1224.070312 546.910156 1221.964844 550.265625 1219.03125 552.878906 C 1216.09375 555.496094 1212.175781 557.386719 1207.269531 558.558594 C 1202.363281 559.734375 1196.335938 560.320312 1189.191406 560.320312 L 1144.390625 560.320312 C 1137.136719 560.320312 1131.082031 559.734375 1126.230469 558.558594 C 1121.375 557.386719 1117.484375 555.496094 1114.550781 552.878906 C 1111.617188 550.265625 1109.511719 546.910156 1108.230469 542.800781 C 1106.949219 538.695312 1106.308594 533.761719 1106.308594 528 L 1106.308594 443.839844 C 1106.308594 441.496094 1107.535156 440.320312 1109.992188 440.320312 Z M 1129.191406 491.679688 L 1129.191406 523.519531 C 1129.191406 526.933594 1129.457031 529.761719 1129.992188 532 C 1130.523438 534.242188 1131.457031 536.027344 1132.792969 537.359375 C 1134.121094 538.695312 1135.910156 539.65625 1138.152344 540.242188 C 1140.390625 540.828125 1143.214844 541.121094 1146.628906 541.121094 L 1186.949219 541.121094 C 1190.46875 541.121094 1193.351562 540.828125 1195.589844 540.242188 C 1197.832031 539.65625 1199.617188 538.695312 1200.949219 537.359375 C 1202.28125 536.027344 1203.214844 534.242188 1203.75 532 C 1204.28125 529.761719 1204.550781 526.933594 1204.550781 523.519531 L 1204.550781 509.28125 C 1204.550781 505.976562 1204.28125 503.175781 1203.75 500.878906 C 1203.214844 498.585938 1202.28125 496.777344 1200.949219 495.441406 C 1199.617188 494.105469 1197.832031 493.148438 1195.589844 492.558594 C 1193.351562 491.976562 1190.46875 491.679688 1186.949219 491.679688 Z M 1129.191406 491.679688 "/><path d="M 1265.511719 440 C 1267.855469 440 1269.03125 441.175781 1269.03125 443.519531 L 1269.03125 458.71875 C 1269.03125 461.175781 1267.855469 462.402344 1265.511719 462.402344 L 1249.828125 462.402344 C 1247.375 462.402344 1246.148438 461.175781 1246.148438 458.71875 L 1246.148438 443.519531 C 1246.148438 441.175781 1247.375 440 1249.828125 440 Z M 1265.511719 472.480469 C 1267.855469 472.480469 1269.03125 473.707031 1269.03125 476.160156 L 1269.03125 556.800781 C 1269.03125 559.148438 1267.855469 560.320312 1265.511719 560.320312 L 1249.828125 560.320312 C 1247.480469 560.320312 1246.308594 559.148438 1246.308594 556.800781 L 1246.308594 476.160156 C 1246.308594 473.707031 1247.480469 472.480469 1249.828125 472.480469 Z M 1265.511719 472.480469 "/><path d="M 1390.628906 472.480469 C 1392.546875 472.480469 1393.507812 473.441406 1393.507812 475.359375 L 1393.507812 488.160156 C 1393.507812 490.082031 1392.546875 491.039062 1390.628906 491.039062 L 1318.46875 491.039062 C 1315.160156 491.039062 1312.867188 491.65625 1311.589844 492.878906 C 1310.308594 494.105469 1309.667969 495.894531 1309.667969 498.242188 L 1309.667969 500.640625 C 1309.667969 502.777344 1310.308594 504.457031 1311.589844 505.679688 C 1312.867188 506.910156 1315.160156 507.519531 1318.46875 507.519531 L 1372.386719 507.519531 C 1381.347656 507.519531 1387.746094 509.386719 1391.589844 513.121094 C 1395.429688 516.855469 1397.347656 522.136719 1397.347656 528.960938 L 1397.347656 537.917969 C 1397.347656 541.441406 1396.921875 544.585938 1396.066406 547.359375 C 1395.214844 550.136719 1393.800781 552.480469 1391.828125 554.402344 C 1389.851562 556.320312 1387.269531 557.789062 1384.066406 558.800781 C 1380.867188 559.816406 1376.921875 560.320312 1372.226562 560.320312 L 1290.308594 560.320312 C 1288.386719 560.320312 1287.429688 559.359375 1287.429688 557.441406 L 1287.429688 544.640625 C 1287.429688 542.71875 1288.386719 541.761719 1290.308594 541.761719 L 1366.148438 541.761719 C 1369.453125 541.761719 1371.773438 541.175781 1373.105469 540 C 1374.441406 538.828125 1375.105469 536.855469 1375.105469 534.082031 L 1375.105469 529.761719 C 1375.105469 527.628906 1374.441406 525.976562 1373.105469 524.800781 C 1371.773438 523.628906 1369.453125 523.039062 1366.148438 523.039062 L 1312.386719 523.039062 C 1303.429688 523.039062 1297.027344 521.199219 1293.1875 517.519531 C 1289.347656 513.839844 1287.429688 508.480469 1287.429688 501.441406 L 1287.429688 494.402344 C 1287.429688 491.09375 1287.851562 488.082031 1288.707031 485.359375 C 1289.5625 482.640625 1290.972656 480.320312 1292.945312 478.402344 C 1294.921875 476.480469 1297.507812 475.015625 1300.707031 474 C 1303.90625 472.988281 1307.851562 472.480469 1312.546875 472.480469 Z M 1390.628906 472.480469 "/></svg>`}<div class="text-[10.5px] text-[var(--text-muted)] tracking-wide truncate">Enterprise Operations</div></div>`
              }
            </button>
            ${isMobile
              ? `<button type="button" data-close-mobile="1" aria-label="Close" class="w-8 h-8 rounded-[10px] border border-[var(--border-glass)] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subcard)]"><i data-lucide="x" class="w-4 h-4"></i></button>`
              : `<button type="button" data-toggle-narrow="1" title="${narrow ? "Expand sidebar ([)" : "Collapse sidebar ([)"}" aria-label="Toggle sidebar width" class="w-8 h-8 rounded-[10px] border border-[var(--border-glass)] bg-[var(--bg-subcard)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors shrink-0"><i data-lucide="${narrow ? "panel-left-open" : "panel-left-close"}" class="w-4 h-4"></i></button>`
            }
          </div>

          <nav data-sidebar-nav="1" class="sidebar-nav-wrap flex-1 min-h-0 smooth-scroll ${narrow ? "px-2 py-2 space-y-2" : "px-3 py-2 space-y-4"}">
            <div data-nav-pill="1" class="nav-pill-indicator" style="opacity:0;"></div>
            ${NAV_GROUPS.map(g => {
              const hasActive = g.items.some(i => i.id === state.route);
              if (narrow) {
                return `
                  <div class="flex justify-center">
                    <button type="button" data-narrow-btn="1" data-go="${g.items[0].id}" title="${g.label}" class="sidebar-nav-btn w-10 h-10 rounded-[14px] flex items-center justify-center ${hasActive ? "text-white" : "text-[var(--text-muted)] hover:bg-[var(--bg-subcard)] hover:text-[var(--text-primary)]"}">
                      <i data-lucide="${g.icon}" class="w-4 h-4"></i>
                    </button>
                  </div>
                `;
              }
              return `
                <div class="space-y-1">
                  <div class="px-3 pb-0.5 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[var(--text-muted)] opacity-85">${g.label}</div>
                  ${g.items.map(it => {
                    const active = it.id === state.route;
                    const locked = role.restricted.includes(it.module);
                    const bVal = it.badgeKey ? counts[it.badgeKey] : 0;
                    const dangerBadge = it.badgeKey === "overdue" || it.badgeKey === "lowStock";
                    return `
                      <button type="button" data-go="${it.id}" data-locked="${locked ? "1" : "0"}" class="sidebar-nav-btn w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[14px] text-[13px] font-medium ${active ? "text-white" : locked ? "text-[var(--text-muted)] opacity-45" : "text-[var(--text-secondary)] hover:bg-[var(--bg-subcard)] hover:text-[var(--text-primary)]"}">
                        <i data-lucide="${it.icon}" class="w-4 h-4 shrink-0 opacity-90"></i>
                        <span data-nav-label="1" class="sidebar-nav-label flex-1 text-left truncate">${it.label}</span>
                        ${bVal > 0 ? `<span data-nav-badge="1" data-danger="${dangerBadge ? "1" : "0"}" class="tabular-nums text-[10px] font-semibold min-w-[20px] h-5 px-1.5 rounded-full inline-flex items-center justify-center transition-colors duration-300 ${active ? "bg-white/25 text-white" : dangerBadge ? "bg-[var(--accent)] text-white" : "bg-[var(--bg-subcard)] text-[var(--text-muted)]"}">${bVal}</span>` : ""}
                      </button>
                    `;
                  }).join("")}
                </div>
              `;
            }).join("")}
          </nav>

          <!-- Ardena-styled Bottom Summary Card + User Role Switcher -->
          <div class="p-3 pt-2 space-y-2.5 shrink-0">
            ${!narrow ? `
              <button type="button" data-go="invoices" class="w-full text-left p-3.5 rounded-[16px] bg-[var(--bg-subcard)] border border-[var(--border-glass)] hover:bg-[var(--bg-glass-hover)] transition-colors space-y-1">
                <div class="text-[11px] text-[var(--text-muted)]">Booked revenue</div>
                <div class="text-[17px] font-bold tracking-tight tabular-nums">${fmtMoney(totalRev)}</div>
                <div class="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                  <span class="w-2 h-2 rounded-full bg-[var(--success)]"></span>
                  <span class="tabular-nums">${paidCount} of ${state.invoices.length} invoices paid</span>
                </div>
              </button>
            ` : ""}

            <div class="relative pt-1.5 border-t border-[var(--border-glass-subtle)]">
              <button type="button" data-toggle-role-menu="1" class="w-full flex items-center gap-2.5 p-2 rounded-[14px] hover:bg-[var(--bg-subcard)] transition-colors ${narrow ? "justify-center p-1.5" : ""}">
                <span class="relative w-8 h-8 rounded-full bg-[var(--bg-subcard)] border border-[var(--border-glass)] font-semibold text-xs flex items-center justify-center shrink-0">
                  ${esc((state.profile?.name || "Aarav Mehta").split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase())}
                  <span class="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[var(--success)] border-2 border-[var(--bg-elevated)]"></span>
                </span>
                ${!narrow ? `<div class="min-w-0 flex-1 text-left"><div class="text-xs font-semibold truncate">${esc(state.profile?.name || "Aarav Mehta")}</div><div class="text-[11px] text-[var(--text-muted)] truncate">${esc(state.profile?.title || "Super Admin")}</div></div><i data-lucide="chevrons-up-down" class="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0"></i>` : ""}
              </button>
              ${state.roleMenuOpen && !isMobile ? `
                <div class="absolute bottom-full left-0 ${narrow ? "w-48" : "right-0"} mb-2 glass-dropdown p-1.5 z-50 anim-modal">
                  <button type="button" data-sign-out="1" class="w-full text-left px-2.5 py-2 rounded-[10px] text-xs font-medium flex items-center gap-2 text-[var(--danger)] hover:bg-[var(--danger-subtle)] transition-colors">
                    <i data-lucide="log-out" class="w-3.5 h-3.5"></i>
                    <span>Sign out</span>
                  </button>
                </div>
              ` : ""}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function wireSidebar(root) {
    root.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => navigateTo(b.dataset.go)));
    root.querySelectorAll("[data-toggle-narrow]").forEach(b => b.addEventListener("click", () => {
      state.narrow = !state.narrow;
      applyThemeAndAttrs();
      renderSidebars();
    }));
    root.querySelectorAll("[data-close-mobile]").forEach(b => b.addEventListener("click", () => {
      document.getElementById("mobileDrawer").classList.add("hidden");
    }));
    root.querySelectorAll("[data-toggle-role-menu]").forEach(b => b.addEventListener("click", () => {
      state.roleMenuOpen = !state.roleMenuOpen;
      renderSidebars();
    }));
    root.querySelectorAll("[data-sign-out]").forEach(b => b.addEventListener("click", () => {
      state.roleMenuOpen = false;
      renderSidebars();
      window.dispatchEvent(new CustomEvent("bidorbis:logout"));
    }));
  }

  function renderSidebars() {
    const ds = document.getElementById("desktopSidebar");
    const ms = document.getElementById("mobileSidebarHost");
    ds.innerHTML = buildSidebarHtml(false);
    ms.innerHTML = buildSidebarHtml(true);
    wireSidebar(ds);
    wireSidebar(ms);
    if (window.lucide) lucide.createIcons();
    attachGlidingHover(ds.querySelector("[data-sidebar-nav]"), "[data-go]", { radius: "14px", skipActive: true });
    attachGlidingHover(ms.querySelector("[data-sidebar-nav]"), "[data-go]", { radius: "14px", skipActive: true });
    if (typeof attachButteryWheel === "function") {
      attachButteryWheel(ds.querySelector("[data-sidebar-nav]"));
      attachButteryWheel(ms.querySelector("[data-sidebar-nav]"));
    }
    requestAnimationFrame(() => {
      animateSidebarPill(ds, state.route, false);
      animateSidebarPill(ms, state.route, false);
    });
    clearTimeout(window._pillResyncTimer);
    window._pillResyncTimer = setTimeout(() => {
      animateSidebarPill(document.getElementById("desktopSidebar"), state.route, false);
    }, 330);
  }

  // Universal buttery gliding hover pill for any menu, list, or sidebar
  function attachGlidingHover(container, itemSelector, opts = {}) {
    if (!container) return;
    if (getComputedStyle(container).position === "static") {
      container.style.position = "relative";
    }
    let pill = container.querySelector(":scope > [data-glide-hover]");
    if (!pill) {
      pill = document.createElement("div");
      pill.setAttribute("data-glide-hover", "1");
      pill.className = "glide-hover-pill";
      if (opts.radius) pill.style.borderRadius = opts.radius;
      container.insertBefore(pill, container.firstChild);
    }

    const items = container.querySelectorAll(itemSelector);
    items.forEach(item => {
      item.classList.add("glide-hover-item");
      item.addEventListener("pointerenter", () => {
        if (opts.skipActive && item.dataset.navActive === "1") {
          pill.style.opacity = "0";
          return;
        }
        const cRect = container.getBoundingClientRect();
        const iRect = item.getBoundingClientRect();
        const x = iRect.left - cRect.left + container.scrollLeft;
        const y = iRect.top - cRect.top + container.scrollTop;
        pill.style.opacity = "1";
        pill.style.width = iRect.width + "px";
        pill.style.height = iRect.height + "px";
        pill.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      });
    });

    container.addEventListener("pointerleave", () => {
      pill.style.opacity = "0";
    });
  }

  function animPlusIcon(size = 14) {
    return `<svg class="anim-plus shrink-0" xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line class="plus-line1" x1="12" y1="19" x2="12" y2="5"></line><line class="plus-line2" x1="5" y1="12" x2="19" y2="12"></line></svg>`;
  }

  function pillBadge(label, tone = "neutral") {
    const colorMap = {
      success: "var(--success)",
      warning: "var(--warning)",
      danger: "var(--danger)",
      accent: "var(--accent-text)",
      info: "var(--info)",
      neutral: "var(--text-muted)"
    };
    const col = colorMap[tone] || colorMap.neutral;
    return `<span class="inline-flex items-center text-[11px] font-medium tabular-nums whitespace-nowrap" style="color:${col}">${esc(label)}</span>`;
  }

  // ---------- Custom Ardena Glass Select Dropdown Helper ----------
  function renderGlassSelect(name, label, options, defaultVal) {
    const initial = options.find(o => o.value === defaultVal) || options[0];
    return `
      <div class="space-y-1 relative" data-gselect="${name}">
        <span class="block text-[var(--text-secondary)] font-medium">${esc(label)}</span>
        <input type="hidden" name="${esc(name)}" value="${esc(initial.value)}" data-gselect-input="${name}" />
        <button type="button" data-gselect-trigger="${name}" class="w-full h-9 px-3 rounded-[12px] bg-[var(--bg-subcard)] border border-[var(--border-glass)] hover:border-[var(--accent-border)] flex items-center justify-between gap-2 text-xs text-[var(--text-primary)] transition-all">
          <span data-gselect-label="${name}" class="truncate">${esc(initial.label)}</span>
          <i data-lucide="chevron-down" data-gselect-chev="${name}" class="w-3.5 h-3.5 text-[var(--text-muted)] transition-transform duration-150 shrink-0"></i>
        </button>
        <div data-gselect-menu="${name}" class="hidden absolute left-0 right-0 top-full mt-1.5 z-[90] glass-dropdown p-1.5 rounded-[14px] space-y-0.5 max-h-48 smooth-scroll anim-modal">
          ${options.map(o => `
            <button type="button" data-gselect-opt="${name}" data-val="${esc(o.value)}" data-lbl="${esc(o.label)}" data-extra="${esc(o.extra ?? "")}" class="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[10px] text-left text-xs transition-colors ${o.value === initial.value ? "bg-[var(--accent-subtle)] text-[var(--accent-text)] font-semibold" : "text-[var(--text-secondary)] hover:bg-[var(--bg-glass-hover)] hover:text-[var(--text-primary)]"}">
              <span class="truncate">${esc(o.label)}</span>
              <span data-gselect-chk class="${o.value === initial.value ? "" : "hidden"}"><i data-lucide="check" class="w-3.5 h-3.5 text-[var(--accent)]"></i></span>
            </button>
          `).join("")}
        </div>
      </div>
    `;
  }

  function wireGlassSelects(container, onChangeMap = {}) {
    const closeAll = (exceptName = null) => {
      container.querySelectorAll("[data-gselect-menu]").forEach(m => {
        const n = m.dataset.gselectMenu;
        if (n !== exceptName) {
          m.classList.add("hidden");
          const ch = container.querySelector(`[data-gselect-chev="${n}"]`);
          if (ch) ch.classList.remove("rotate-180");
          const tr = container.querySelector(`[data-gselect-trigger="${n}"]`);
          if (tr) { tr.style.borderColor = ""; tr.style.boxShadow = ""; }
        }
      });
    };

    container.querySelectorAll("[data-gselect-trigger]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        const n = btn.dataset.gselectTrigger;
        const menu = container.querySelector(`[data-gselect-menu="${n}"]`);
        const chev = container.querySelector(`[data-gselect-chev="${n}"]`);
        const isHidden = menu.classList.contains("hidden");
        closeAll(n);
        if (isHidden) {
          menu.classList.remove("hidden");
          if (chev) chev.classList.add("rotate-180");
          btn.style.borderColor = "var(--accent)";
          btn.style.boxShadow = "0 0 0 4px rgba(32, 32, 167, 0.24)";
        } else {
          closeAll();
        }
      });
    });

    container.querySelectorAll("[data-gselect-opt]").forEach(opt => {
      opt.addEventListener("click", e => {
        e.stopPropagation();
        const n = opt.dataset.gselectOpt;
        const val = opt.dataset.val;
        const lbl = opt.dataset.lbl;
        const inp = container.querySelector(`[data-gselect-input="${n}"]`);
        const lblEl = container.querySelector(`[data-gselect-label="${n}"]`);
        if (inp) inp.value = val;
        if (lblEl) lblEl.textContent = lbl;

        container.querySelectorAll(`[data-gselect-opt="${n}"]`).forEach(o => {
          const active = o.dataset.val === val;
          o.className = `w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[10px] text-left text-xs transition-colors ${active ? "bg-[var(--accent-subtle)] text-[var(--accent-text)] font-semibold" : "text-[var(--text-secondary)] hover:bg-[var(--bg-glass-hover)] hover:text-[var(--text-primary)]"}`;
          const chk = o.querySelector("[data-gselect-chk]");
          if (chk) chk.classList.toggle("hidden", !active);
        });
        closeAll();
        if (onChangeMap[n]) onChangeMap[n](val, opt.dataset.extra);
      });
    });

    container.querySelectorAll("[data-gselect-menu]").forEach(menu => {
      attachGlidingHover(menu, "[data-gselect-opt]", { radius: "10px" });
    });
    container.addEventListener("click", () => closeAll());
  }

  // ---------- Interactive Form Modals (New Lead & New Sale) ----------
  function openFormModal(kind) {
    const modal = document.getElementById("formModal");
    const panel = document.getElementById("formModalPanel");
    if (kind === "lead") {
      panel.innerHTML = `
        <div class="px-5 py-4 border-b border-[var(--border-glass-subtle)] flex items-center justify-between">
          <div><div class="text-sm font-semibold">Create New Lead</div><div class="text-xs text-[var(--text-muted)]">Add a qualified prospect to CRM & Sales</div></div>
          <button type="button" id="closeFormBtn" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--bg-subcard)]"><i data-lucide="x" class="w-4 h-4"></i></button>
        </div>
        <form id="newLeadForm" class="p-5 space-y-3.5 text-xs">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label class="block space-y-1"><span class="text-[var(--text-secondary)] font-medium">Contact Name *</span><input required name="name" placeholder="e.g. Meera Iyer" class="w-full h-9 px-3 rounded-[12px] bg-[var(--bg-subcard)] border border-[var(--border-glass)] text-xs" /></label>
            <label class="block space-y-1"><span class="text-[var(--text-secondary)] font-medium">Company *</span><input required name="company" placeholder="e.g. Horizon Textiles" class="w-full h-9 px-3 rounded-[12px] bg-[var(--bg-subcard)] border border-[var(--border-glass)] text-xs" /></label>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label class="block space-y-1"><span class="text-[var(--text-secondary)] font-medium">Work Email *</span><input required type="email" name="email" placeholder="meera@horizon.in" class="w-full h-9 px-3 rounded-[12px] bg-[var(--bg-subcard)] border border-[var(--border-glass)] text-xs" /></label>
            <label class="block space-y-1"><span class="text-[var(--text-secondary)] font-medium">Estimated Deal (₹) *</span><input required type="number" min="1000" step="500" name="value" value="45000" class="w-full h-9 px-3 rounded-[12px] bg-[var(--bg-subcard)] border border-[var(--border-glass)] text-xs tabular-nums" /></label>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${renderGlassSelect("source", "Lead Source", [
              { value: "Inbound Web", label: "Inbound Web" },
              { value: "Partner Referral", label: "Partner Referral" },
              { value: "Trade Expo", label: "Trade Expo" },
              { value: "Outbound", label: "Outbound" }
            ], "Inbound Web")}
            ${renderGlassSelect("status", "Stage", [
              { value: "New", label: "New" },
              { value: "Contacted", label: "Contacted" },
              { value: "Qualified", label: "Qualified" }
            ], "New")}
          </div>
          <div class="pt-3 flex items-center justify-end gap-2 border-t border-[var(--border-glass-subtle)]">
            <button type="button" id="cancelFormBtn" class="px-4 py-2 rounded-[12px] border border-[var(--border-glass)] hover:bg-[var(--bg-subcard)] text-xs font-medium">Cancel</button>
            <button type="submit" class="px-4 py-2 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5">${animPlusIcon(13)}<span>Save Lead</span></button>
          </div>
        </form>
      `;
    } else {
      panel.innerHTML = `
        <div class="px-5 py-4 border-b border-[var(--border-glass-subtle)] flex items-center justify-between">
          <div><div class="text-sm font-semibold">Create New Sale / Order</div><div class="text-xs text-[var(--text-muted)]">Books order live into Sales Orders & updates KPIs</div></div>
          <button type="button" id="closeFormBtn" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--bg-subcard)]"><i data-lucide="x" class="w-4 h-4"></i></button>
        </div>
        <form id="newSaleForm" class="p-5 space-y-3.5 text-xs">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${renderGlassSelect("customer", "Customer *", state.customers.map(c => ({ value: c.name, label: c.name })), state.customers[0].name)}
            ${renderGlassSelect("sku", "Product / SKU *", state.products.map(p => ({ value: p.id, label: `${p.name} ($${p.unitCost})`, extra: p.unitCost })), state.products[0].id)}
          </div>
          <div class="grid grid-cols-3 gap-3">
            <label class="block space-y-1"><span class="text-[var(--text-secondary)] font-medium">Quantity</span><input id="saleQtyInp" type="number" min="1" value="10" name="qty" class="w-full h-9 px-3 rounded-[12px] bg-[var(--bg-subcard)] border border-[var(--border-glass)] text-xs tabular-nums" /></label>
            <label class="block space-y-1"><span class="text-[var(--text-secondary)] font-medium">Discount (%)</span><input id="saleDiscInp" type="number" min="0" max="40" value="5" name="discount" class="w-full h-9 px-3 rounded-[12px] bg-[var(--bg-subcard)] border border-[var(--border-glass)] text-xs tabular-nums" /></label>
            ${renderGlassSelect("status", "Status", [
              { value: "Confirmed", label: "Confirmed" },
              { value: "Pending", label: "Pending" },
              { value: "Fulfilled", label: "Fulfilled" }
            ], "Confirmed")}
          </div>
          <div class="glass-subcard flex items-center justify-between">
            <span class="text-[var(--text-muted)]">Calculated Order Total (incl. 10% tax)</span>
            <span id="saleLiveTotal" class="text-base font-semibold tabular-nums text-[var(--accent-text)]">₹8,778</span>
          </div>
          <div class="pt-3 flex items-center justify-end gap-2 border-t border-[var(--border-glass-subtle)]">
            <button type="button" id="cancelFormBtn" class="px-4 py-2 rounded-[12px] border border-[var(--border-glass)] hover:bg-[var(--bg-subcard)] text-xs font-medium">Cancel</button>
            <button type="submit" class="px-4 py-2 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5">${animPlusIcon(13)}<span>Book Sale Order</span></button>
          </div>
        </form>
      `;
    }

    modal.classList.remove("hidden");
    modal.classList.add("flex");
    const closeFn = () => { modal.classList.add("hidden"); modal.classList.remove("flex"); };
    document.getElementById("closeFormBtn").addEventListener("click", closeFn);
    document.getElementById("cancelFormBtn").addEventListener("click", closeFn);

    const leadForm = document.getElementById("newLeadForm");
    if (leadForm) {
      wireGlassSelects(leadForm);
      leadForm.addEventListener("submit", e => {
        e.preventDefault();
        const fd = new FormData(leadForm);
        const id = "LD-" + (401 + state.leads.length);
        state.leads.unshift({
          id, name: fd.get("name"), company: fd.get("company"), email: fd.get("email"),
          source: fd.get("source"), value: Number(fd.get("value")) || 10000, status: fd.get("status")
        });
        closeFn();
        showToast(`Created lead ${id} (${fd.get("company")})`);
        navigateTo("leads", true);
      });
    }

    const saleForm = document.getElementById("newSaleForm");
    if (saleForm) {
      let activePrice = state.products[0].unitCost;
      const calc = () => {
        const qty = Math.max(1, Number(document.getElementById("saleQtyInp").value || 1));
        const disc = Math.min(40, Math.max(0, Number(document.getElementById("saleDiscInp").value || 0)));
        const total = Math.round(activePrice * qty * (1 - disc / 100) * 1.1);
        document.getElementById("saleLiveTotal").textContent = fmtMoney(total);
        return { price: activePrice, qty, total };
      };
      wireGlassSelects(saleForm, {
        sku: (_val, extra) => { activePrice = Number(extra) || 500; calc(); }
      });
      document.getElementById("saleQtyInp").addEventListener("input", calc);
      document.getElementById("saleDiscInp").addEventListener("input", calc);
      calc();

      saleForm.addEventListener("submit", e => {
        e.preventDefault();
        const fd = new FormData(saleForm);
        const { qty, total } = calc();
        const prod = state.products.find(p => p.id === fd.get("sku"));
        const id = "SO-2026-" + (881 + state.salesOrders.length);
        state.salesOrders.unshift({
          id, customer: fd.get("customer"), item: prod ? prod.name : "Enterprise Package",
          qty, total, status: fd.get("status"), date: "2026-12-07"
        });
        closeFn();
        showToast(`Booked ${id} for ${fmtMoney(total)}`);
        navigateTo("sales-orders", true);
      });
    }
    if (window.lucide) lucide.createIcons();
  }

  // ---------- Pages ----------
  function renderDashboard() {
    const mult = state.range === "30D" ? 0.35 : state.range === "90D" ? 0.68 : 1;
    const rev = Math.round((state.invoices.reduce((a, i) => a + i.total, 0) + state.salesOrders.reduce((a, o) => a + o.total, 0)) * mult);
    const exp = Math.round(142600 * mult);
    const profit = rev - exp;
    const ar = state.invoices.filter(i => i.status !== "Paid").reduce((a, i) => a + (i.total - i.paid), 0);
    const pendingApr = state.approvals.filter(a => a.status === "Pending");
    const lowStock = state.products.filter(p => p.stock <= p.reorder);

    const kpis = [
      { label: "Total Revenue", val: fmtMoney(rev), delta: "+14.2%", tone: "success", go: "invoices" },
      { label: "Operating Expenses", val: fmtMoney(exp), delta: "+4.8%", tone: "neutral", go: "invoices" },
      { label: "Net Profit", val: fmtMoney(profit), delta: "+22.6%", tone: "accent", go: "sales-orders" },
      { label: "Active Pipeline", val: fmtMoney(state.deals.reduce((a, d) => a + d.value, 0)), delta: `${state.deals.length} deals`, tone: "success", go: "pipeline" },
      { label: "Open Leads", val: String(state.leads.length), delta: `${state.leads.filter(l => l.status === "Qualified").length} qualified`, tone: "info", go: "leads" },
      { label: "Outstanding AR", val: fmtMoney(ar), delta: "Uncollected", tone: "warning", go: "invoices" },
      { label: "Low Stock SKUs", val: String(lowStock.length), delta: "Reorder", tone: "danger", go: "inventory" },
      { label: "Pending Approvals", val: String(pendingApr.length), delta: "Queue", tone: "accent", go: "approvals" }
    ];

    return `
      <div class="space-y-4 pb-8 anim-stage">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div class="space-y-0.5">
            <div class="section-label">Executive Desk</div>
            <h1 class="text-xl sm:text-2xl font-semibold tracking-tight">Executive Overview</h1>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" data-open-form="lead" class="h-8 px-3 rounded-[10px] border border-[var(--border-glass)] bg-[var(--bg-card)] hover:border-[var(--accent)] text-xs font-medium inline-flex items-center gap-1.5">${animPlusIcon(13)}<span>New Lead</span></button>
            <button type="button" data-open-form="sale" class="h-8 px-3 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5">${animPlusIcon(13)}<span>New Sale</span></button>
            <div class="seg-track" data-seg-group="range">
              <div class="seg-pill-bg" data-seg-pill="range"></div>
              ${["30D", "90D", "YTD"].map(r => `
                <button type="button" data-range="${r}" data-seg-active="${state.range === r ? "1" : "0"}" class="seg-btn px-3 py-1 rounded-full text-[11px] font-medium ${state.range === r ? "text-white" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"}">${r}</button>
              `).join("")}
            </div>
          </div>
        </div>

        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
          ${kpis.map(k => `
            <button type="button" data-go-card="${k.go}" style="padding:var(--density-padding-card);" class="glass-surface hover:bg-[var(--bg-glass-hover)] text-left transition-colors space-y-1.5 min-w-0">
              <div class="flex items-center justify-between gap-1.5">
                <span class="text-[11px] font-medium text-[var(--text-muted)] truncate">${k.label}</span>
                ${pillBadge(k.delta, k.tone)}
              </div>
              <div class="text-lg sm:text-xl font-semibold tabular-nums tracking-tight">${k.val}</div>
            </button>
          `).join("")}
        </div>

        <!-- 4 Compact (h-44), Distinct Graph Types: Area Line, Grouped Bar, Doughnut, Polar Area -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div class="glass-surface min-w-0 overflow-hidden">
            <div class="px-4 py-2.5 border-b border-[var(--border-glass-subtle)] flex items-center justify-between">
              <span class="text-xs font-semibold">Revenue Trend</span>
              ${pillBadge("Area · " + state.range, "accent")}
            </div>
            <div class="p-3.5 min-w-0"><div class="relative h-44 w-full"><canvas id="chartRevTrend"></canvas></div></div>
          </div>

          <div class="glass-surface min-w-0 overflow-hidden">
            <div class="px-4 py-2.5 border-b border-[var(--border-glass-subtle)] flex items-center justify-between">
              <span class="text-xs font-semibold">Revenue vs Expenses</span>
              ${pillBadge("Grouped Bar", "neutral")}
            </div>
            <div class="p-3.5 min-w-0"><div class="relative h-44 w-full"><canvas id="chartRevExp"></canvas></div></div>
          </div>

          <div class="glass-surface min-w-0 overflow-hidden">
            <div class="px-4 py-2.5 border-b border-[var(--border-glass-subtle)] flex items-center justify-between">
              <span class="text-xs font-semibold">Sales Mix by Rep</span>
              ${pillBadge("Share · Pipeline", "accent")}
            </div>
            <div class="p-3.5 min-w-0 grid grid-cols-1 sm:grid-cols-[164px_1fr] items-center gap-4">
              <div class="relative h-40 w-40 mx-auto">
                <canvas id="chartSalesRep"></canvas>
                <div class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span class="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Pipeline</span>
                  <span class="text-sm font-bold tabular-nums">${fmtMoney(state.deals.reduce((a, d) => a + d.value, 0))}</span>
                </div>
              </div>
              <div id="repLegendList" class="space-y-2 text-xs min-w-0"></div>
            </div>
          </div>

          <div class="glass-surface min-w-0 overflow-hidden">
            <div class="px-4 py-2.5 border-b border-[var(--border-glass-subtle)] flex items-center justify-between">
              <span class="text-xs font-semibold">Inventory Health by Category</span>
              ${pillBadge("Polar Area", "success")}
            </div>
            <div class="p-3.5 min-w-0"><div class="relative h-44 w-full"><canvas id="chartInvCat"></canvas></div></div>
          </div>
        </div>

        <!-- Operational Queues -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          <div class="glass-surface overflow-hidden">
            <div class="px-4 py-2.5 border-b border-[var(--border-glass-subtle)] flex items-center justify-between">
              <span class="text-xs font-semibold">Pending Approvals</span>
              ${pillBadge(`${pendingApr.length} waiting`, "warning")}
            </div>
            <div class="p-3.5 space-y-2">
              ${pendingApr.map(a => `
                <div class="glass-subcard flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <div class="text-xs font-medium truncate">${esc(a.title)}</div>
                    <div class="text-[11px] text-[var(--text-muted)] tabular-nums">${esc(a.requester)} · ${fmtMoney(a.amount)}</div>
                  </div>
                  <button type="button" data-quick-approve="${a.id}" class="px-3 py-1.5 rounded-[10px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium shrink-0">Approve</button>
                </div>
              `).join("") || `<div class="py-5 text-center text-xs text-[var(--text-muted)]">All approvals cleared.</div>`}
            </div>
          </div>

          <div class="glass-surface overflow-hidden">
            <div class="px-4 py-2.5 border-b border-[var(--border-glass-subtle)] flex items-center justify-between">
              <span class="text-xs font-semibold">Low Stock Alerts</span>
              ${pillBadge(`${lowStock.length} SKUs`, "danger")}
            </div>
            <div class="p-3.5 space-y-2">
              ${lowStock.map(p => `
                <div class="glass-subcard flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <div class="text-xs font-medium truncate">${esc(p.name)}</div>
                    <div class="text-[11px] text-[var(--text-muted)]">${p.id} · ${esc(p.warehouse)}</div>
                  </div>
                  ${pillBadge(`${p.stock} / ${p.reorder}`, p.stock <= 5 ? "danger" : "warning")}
                </div>
              `).join("")}
            </div>
          </div>
        </div>

        <!-- Ardena Amber Capacity Heatmap + Live Audit Feed -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          <div class="lg:col-span-7 glass-surface overflow-hidden">
            <div class="px-4 py-2.5 border-b border-[var(--border-glass-subtle)] flex items-center justify-between">
              <span class="text-xs font-semibold">Warehouse Fulfillment Heatmap</span>
              <span class="text-[11px] text-[var(--text-muted)] tabular-nums">Jan – Dec Utilization (%)</span>
            </div>
            <div class="p-4 space-y-2.5 overflow-x-auto">
              ${(() => {
                const hubs = [
                  { name: "Ahmedabad", vals: [78, 82, 85, 88, 91, 86, 90, 94, 92, 95, 97, 93] },
                  { name: "Mumbai Port", vals: [72, 75, 80, 79, 84, 88, 85, 87, 90, 89, 92, 91] },
                  { name: "Pune Plant", vals: [65, 68, 74, 77, 81, 83, 86, 84, 88, 91, 90, 89] },
                  { name: "Bengaluru", vals: [70, 74, 72, 76, 80, 82, 85, 88, 86, 90, 93, 95] }
                ];
                const months = ["J","F","M","A","M","J","J","A","S","O","N","D"];
                const sel = state.heatmapCell;
                const selHub = hubs[sel.row] || hubs[0];
                const selVal = selHub.vals[sel.col] || 90;
                return `
                  <div class="grid grid-cols-[88px_repeat(12,minmax(22px,1fr))] gap-1.5 items-center text-[10px]">
                    <span></span>
                    ${months.map(m => `<span class="text-center text-[var(--text-muted)] font-medium">${m}</span>`).join("")}
                    ${hubs.map((h, rIdx) => `
                      <span class="text-[11px] font-medium text-[var(--text-secondary)] truncate pr-1">${h.name}</span>
                      ${h.vals.map((v, cIdx) => {
                        const alpha = Math.max(0.16, ((v - 55) / 45) * 0.92).toFixed(2);
                        const active = sel.row === rIdx && sel.col === cIdx;
                        return `<button type="button" data-hm-r="${rIdx}" data-hm-c="${cIdx}" title="${h.name} · ${v}%" class="h-6 rounded-[6px] transition-transform hover:scale-105 ${active ? "ring-2 ring-[var(--accent)]" : ""}" style="background:rgba(255,147,15,${alpha});"></button>`;
                      }).join("")}
                    `).join("")}
                  </div>
                  <div class="pt-1 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span>Selected: <strong class="text-[var(--text-primary)]">${selHub.name}</strong> · <span class="tabular-nums text-[var(--accent-text)] font-semibold">${selVal}% capacity</span></span>
                    <span>Click any tile to inspect</span>
                  </div>
                `;
              })()}
            </div>
          </div>

          <div class="lg:col-span-5 glass-surface overflow-hidden">
            <div class="px-4 py-2.5 border-b border-[var(--border-glass-subtle)] flex items-center justify-between">
              <span class="text-xs font-semibold">Recent Activity</span>
              ${pillBadge("Live Store", "success")}
            </div>
            <div class="p-3.5 space-y-2.5">
              ${state.auditFeed.map(ev => `
                <div class="flex items-start gap-2.5 text-xs">
                  <span class="w-2 h-2 rounded-full mt-1.5 shrink-0" style="background:var(--${ev.tone === "accent" ? "accent" : ev.tone});"></span>
                  <div class="min-w-0 flex-1">
                    <div class="text-[var(--text-primary)] leading-snug"><strong class="font-medium">${esc(ev.actor)}</strong> ${esc(ev.action)}</div>
                    <div class="text-[10px] text-[var(--text-muted)] mt-0.5">${ev.time}</div>
                  </div>
                </div>
              `).join("")}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderLeads() {
    const q = state.leadSearch.trim().toLowerCase();
    const rows = state.leads.filter(l => !q || l.name.toLowerCase().includes(q) || l.company.toLowerCase().includes(q));
    return `
      <div class="space-y-4 pb-8 anim-stage">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div class="space-y-0.5"><div class="section-label">CRM & Sales</div><h1 class="text-2xl font-semibold tracking-tight">Leads & Intake</h1></div>
          <div class="flex items-center gap-2">
            <input id="leadSearchInput" type="text" value="${esc(state.leadSearch)}" placeholder="Search leads..." class="h-9 px-3 rounded-[12px] bg-[var(--bg-subcard)] border border-[var(--border-glass)] text-xs w-48" />
            <button type="button" data-open-form="lead" class="h-9 px-4 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5">${animPlusIcon(14)}<span>New Lead</span></button>
          </div>
        </div>

        <div class="glass-surface overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead class="border-b border-[var(--border-glass-subtle)]">
                <tr>
                  <th class="px-4 py-3 section-label">Lead</th>
                  <th class="px-4 py-3 section-label">Company</th>
                  <th class="px-4 py-3 section-label">Source</th>
                  <th class="px-4 py-3 section-label">Status</th>
                  <th class="px-4 py-3 section-label text-right">Est. Value</th>
                  <th class="px-4 py-3 section-label text-right">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[var(--border-glass-subtle)]">
                ${rows.map(l => `
                  <tr class="hover:bg-[var(--bg-glass-hover)] transition-colors">
                    <td class="px-4 py-3"><div class="font-medium">${esc(l.name)}</div><div class="text-[11px] text-[var(--text-muted)]">${esc(l.email)}</div></td>
                    <td class="px-4 py-3 font-medium">${esc(l.company)}</td>
                    <td class="px-4 py-3 text-[var(--text-secondary)]">${esc(l.source)}</td>
                    <td class="px-4 py-3">${pillBadge(l.status, l.status === "Qualified" ? "success" : l.status === "New" ? "accent" : "info")}</td>
                    <td class="px-4 py-3 text-right tabular-nums font-semibold">${fmtMoney(l.value)}</td>
                    <td class="px-4 py-3 text-right"><button type="button" data-convert-lead="${l.id}" class="px-2.5 py-1 rounded-[10px] border border-[var(--border-glass)] hover:border-[var(--accent)] text-[11px] font-medium">To Pipeline →</button></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderSalesOrders() {
    return `
      <div class="space-y-4 pb-8 anim-stage">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div class="space-y-0.5"><div class="section-label">Finance & Orders</div><h1 class="text-2xl font-semibold tracking-tight">Sales Orders</h1></div>
          <button type="button" data-open-form="sale" class="h-9 px-4 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5">${animPlusIcon(14)}<span>New Sale Order</span></button>
        </div>
        <div class="glass-surface overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead class="border-b border-[var(--border-glass-subtle)]">
                <tr>
                  <th class="px-4 py-3 section-label">Order ID</th>
                  <th class="px-4 py-3 section-label">Customer</th>
                  <th class="px-4 py-3 section-label">Product</th>
                  <th class="px-4 py-3 section-label text-right">Qty</th>
                  <th class="px-4 py-3 section-label">Status</th>
                  <th class="px-4 py-3 section-label text-right">Total</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[var(--border-glass-subtle)]">
                ${state.salesOrders.map(o => `
                  <tr class="hover:bg-[var(--bg-glass-hover)] transition-colors">
                    <td class="px-4 py-3 font-mono font-medium">${o.id}</td>
                    <td class="px-4 py-3 font-medium">${esc(o.customer)}</td>
                    <td class="px-4 py-3 text-[var(--text-secondary)]">${esc(o.item)}</td>
                    <td class="px-4 py-3 text-right tabular-nums">${o.qty}</td>
                    <td class="px-4 py-3">${pillBadge(o.status, o.status === "Fulfilled" ? "success" : o.status === "Confirmed" ? "info" : "warning")}</td>
                    <td class="px-4 py-3 text-right tabular-nums font-semibold">${fmtMoney(o.total)}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderCustomers() {
    const list = state.customers.filter(c => state.custTierFilter === "All" || c.tier === state.custTierFilter);
    return `
      <div class="space-y-4 pb-8 anim-stage">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div class="space-y-0.5"><div class="section-label">CRM Accounts</div><h1 class="text-2xl font-semibold tracking-tight">Customer Directory & 360</h1></div>
          <div class="seg-track" data-seg-group="custtier">
            <div class="seg-pill-bg" data-seg-pill="custtier"></div>
            ${["All", "Enterprise", "Growth"].map(t => `
              <button type="button" data-cust-tier="${t}" data-seg-active="${state.custTierFilter === t ? "1" : "0"}" class="seg-btn px-3 py-1 rounded-full text-[11px] font-medium ${state.custTierFilter === t ? "text-white" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"}">${t}</button>
            `).join("")}
          </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          ${list.map(c => `
            <button type="button" data-open-cust="${c.id}" class="glass-surface hover:bg-[var(--bg-glass-hover)] text-left p-5 space-y-3 transition-colors">
              <div class="flex items-start justify-between gap-4">
                <div class="space-y-1">
                  <div class="flex items-center gap-2"><span class="text-sm font-semibold">${esc(c.name)}</span>${pillBadge(c.tier, "accent")}</div>
                  <div class="text-xs text-[var(--text-muted)]">${esc(c.contact)} · ${esc(c.city)}</div>
                </div>
                <div class="text-right space-y-1">
                  <div class="text-base font-semibold tabular-nums">${fmtMoney(c.ltv)}</div>
                  ${pillBadge(c.status, c.status === "Active" ? "success" : "warning")}
                </div>
              </div>
              <div class="space-y-1">
                <div class="flex items-center justify-between text-[11px]">
                  <span class="text-[var(--text-muted)]">Account Health</span>
                  <span class="tabular-nums font-semibold" style="color:${c.health >= 80 ? "var(--success)" : "var(--warning)"}">${c.health}%</span>
                </div>
                <div class="h-1.5 w-full rounded-full bg-[var(--bg-subcard)] overflow-hidden">
                  <div class="h-full rounded-full" style="width:${c.health}%;background:${c.health >= 80 ? "var(--success)" : "var(--warning)"};"></div>
                </div>
              </div>
            </button>
          `).join("")}
        </div>
      </div>
    `;
  }

  function openCustomerDrawer(custId) {
    const c = state.customers.find(x => x.id === custId);
    if (!c) return;
    const drawer = document.getElementById("detailDrawer");
    const panel = document.getElementById("drawerPanel");
    const custInvoices = state.invoices.filter(i => i.customer === c.name);
    panel.innerHTML = `
      <div class="px-5 py-4 border-b border-[var(--border-glass-subtle)] flex items-center justify-between">
        <div><div class="text-sm font-semibold">${esc(c.name)}</div><div class="text-xs text-[var(--text-muted)]">${esc(c.contact)} · ${esc(c.email)}</div></div>
        <button type="button" id="closeDrawerBtn" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--bg-subcard)]"><i data-lucide="x" class="w-4 h-4"></i></button>
      </div>
      <div class="p-5 flex-1 smooth-scroll space-y-4 text-xs">
        <div class="grid grid-cols-2 gap-3">
          <div class="glass-subcard"><div class="text-[11px] text-[var(--text-muted)]">Lifetime Value</div><div class="text-lg font-semibold tabular-nums mt-0.5">${fmtMoney(c.ltv)}</div></div>
          <div class="glass-subcard"><div class="text-[11px] text-[var(--text-muted)]">Health Score</div><div class="text-lg font-semibold tabular-nums mt-0.5" style="color:${c.health >= 80 ? "var(--success)" : "var(--warning)"}">${c.health}%</div></div>
        </div>
        <div class="space-y-2">
          <div class="section-label">Linked Invoices (${custInvoices.length})</div>
          ${custInvoices.map(i => `<div class="glass-subcard flex items-center justify-between"><span class="font-mono">${i.id}</span><span class="tabular-nums font-semibold">${fmtMoney(i.total)}</span>${pillBadge(i.status, i.status === "Paid" ? "success" : i.status === "Overdue" ? "danger" : "warning")}</div>`).join("") || `<div class="glass-subcard text-[var(--text-muted)]">No invoices yet</div>`}
        </div>
        <div class="space-y-2">
          <div class="section-label">Account Notes</div>
          <div class="space-y-1.5">${c.notes.map(n => `<div class="glass-subcard text-[var(--text-secondary)]">${esc(n)}</div>`).join("")}</div>
          <form id="custNoteForm" class="flex gap-2 pt-1">
            <input id="custNoteInp" type="text" placeholder="Add account note..." class="flex-1 h-8 px-3 rounded-[10px] bg-[var(--bg-subcard)] border border-[var(--border-glass)] text-xs" />
            <button type="submit" class="h-8 px-3 rounded-full bg-[var(--accent)] text-white text-xs font-semibold">Add</button>
          </form>
        </div>
      </div>
    `;
    drawer.classList.remove("hidden"); drawer.classList.add("flex");
    document.getElementById("closeDrawerBtn").addEventListener("click", () => { drawer.classList.add("hidden"); drawer.classList.remove("flex"); });
    document.getElementById("custNoteForm").addEventListener("submit", e => {
      e.preventDefault();
      const inp = document.getElementById("custNoteInp");
      if (inp.value.trim()) {
        c.notes.unshift(inp.value.trim());
        showToast(`Note saved for ${c.name}`);
        openCustomerDrawer(custId);
      }
    });
    if (window.lucide) lucide.createIcons();
  }

  function renderEmployees() {
    const totalPayroll = state.employees.reduce((a, e) => a + e.salary, 0);
    return `
      <div class="space-y-4 pb-8 anim-stage">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div class="space-y-0.5"><div class="section-label">People & HR</div><h1 class="text-2xl font-semibold tracking-tight">Employees & Payroll</h1></div>
          ${pillBadge(`Monthly Payroll: ${fmtMoney(totalPayroll)}`, "accent")}
        </div>
        <div class="glass-surface overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead class="border-b border-[var(--border-glass-subtle)]">
                <tr><th class="px-4 py-3 section-label">Employee</th><th class="px-4 py-3 section-label">Role</th><th class="px-4 py-3 section-label">Department</th><th class="px-4 py-3 section-label">Status</th><th class="px-4 py-3 section-label text-right">Monthly</th></tr>
              </thead>
              <tbody class="divide-y divide-[var(--border-glass-subtle)]">
                ${state.employees.map(e => `
                  <tr class="hover:bg-[var(--bg-glass-hover)]">
                    <td class="px-4 py-3 font-medium">${esc(e.name)} <span class="text-[var(--text-muted)] font-mono text-[10px]">${e.id}</span></td>
                    <td class="px-4 py-3">${esc(e.role)}</td>
                    <td class="px-4 py-3 text-[var(--text-secondary)]">${esc(e.dept)}</td>
                    <td class="px-4 py-3">${pillBadge(e.status, e.status === "Active" ? "success" : "warning")}</td>
                    <td class="px-4 py-3 text-right tabular-nums font-semibold">${fmtMoney(e.salary)}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function calDateKey(y, m, d) {
    return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  function renderCalendar() {
    const events = state.calEvents;
    const now = new Date();
    const year = typeof state.calYear === "number" ? state.calYear : now.getFullYear();
    const month = typeof state.calMonth === "number" ? state.calMonth : now.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const selectedDay = Math.min(Math.max(1, state.calDay || 1), daysInMonth);
    state.calYear = year;
    state.calMonth = month;
    state.calDay = selectedDay;

    const firstWeekday = new Date(year, month, 1).getDay(); // 0=Sun..6=Sat
    const prevMonthLastDate = new Date(year, month, 0);
    const prevYear = prevMonthLastDate.getFullYear();
    const prevMonth = prevMonthLastDate.getMonth();
    const prevDaysCount = prevMonthLastDate.getDate();

    const nextMonthFirstDate = new Date(year, month + 1, 1);
    const nextYear = nextMonthFirstDate.getFullYear();
    const nextMonth = nextMonthFirstDate.getMonth();

    const todayKey = calDateKey(now.getFullYear(), now.getMonth(), now.getDate());
    const selectedKey = calDateKey(year, month, selectedDay);

    const monthTitle = new Date(year, month, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
    const shortMonth = new Date(year, month, 1).toLocaleDateString("en-US", { month: "short" });
    const selectedFullLabel = new Date(year, month, selectedDay).toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric"
    });

    const cells = [];
    // Leading days from previous month so day 1 aligns on its actual weekday
    for (let i = firstWeekday - 1; i >= 0; i--) {
      const d = prevDaysCount - i;
      const key = calDateKey(prevYear, prevMonth, d);
      cells.push({ y: prevYear, m: prevMonth, d, key, outside: true });
    }
    // Actual days of current month
    for (let d = 1; d <= daysInMonth; d++) {
      const key = calDateKey(year, month, d);
      cells.push({ y: year, m: month, d, key, outside: false });
    }
    // Trailing days from next month to complete the 7-column week row
    const trailing = (7 - (cells.length % 7)) % 7;
    for (let d = 1; d <= trailing; d++) {
      const key = calDateKey(nextYear, nextMonth, d);
      cells.push({ y: nextYear, m: nextMonth, d, key, outside: true });
    }

    const activeEvent = events[selectedKey] || "";

    return `
      <div class="space-y-4 pb-8 anim-stage">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div class="space-y-0.5"><div class="section-label">Workspace</div><h1 class="text-2xl font-semibold tracking-tight">Operations Calendar · ${esc(monthTitle)}</h1></div>
          <div class="flex items-center gap-2 flex-wrap">
            <div class="inline-flex items-center gap-1 p-1 rounded-full bg-[var(--bg-card)] border border-[var(--border-glass)]">
              <button type="button" data-cal-nav="-1" aria-label="Previous month" class="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-glass-hover)] hover:text-[var(--text-primary)] transition-colors"><i data-lucide="chevron-left" class="w-3.5 h-3.5"></i></button>
              <button type="button" data-cal-today="1" class="px-2.5 h-7 rounded-full text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-glass-hover)] hover:text-[var(--text-primary)] transition-colors">Today</button>
              <button type="button" data-cal-nav="1" aria-label="Next month" class="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-glass-hover)] hover:text-[var(--text-primary)] transition-colors"><i data-lucide="chevron-right" class="w-3.5 h-3.5"></i></button>
            </div>
            ${pillBadge(`Selected: ${shortMonth} ${selectedDay}`, "accent")}
          </div>
        </div>
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div class="lg:col-span-8 glass-surface p-5 space-y-3">
            <div class="grid grid-cols-7 gap-2 text-center section-label">${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d => `<span>${d}</span>`).join("")}</div>
            <div class="grid grid-cols-7 gap-2">
              ${cells.map(c => {
                const hasEv = !!events[c.key];
                const active = !c.outside && c.key === selectedKey;
                const isToday = c.key === todayKey;
                const cellClass = active
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white font-semibold shadow-[0_4px_14px_rgba(59,79,228,0.28)]"
                  : c.outside
                    ? "border-transparent bg-transparent text-[var(--text-muted)] opacity-45 hover:opacity-80 hover:bg-[var(--bg-subcard)]"
                    : hasEv
                      ? "border-[var(--warning)]/40 bg-[var(--warning-subtle)] text-[var(--text-primary)] font-medium hover:border-[var(--warning)]"
                      : isToday
                        ? "border-[var(--accent-border)] bg-[var(--accent-subtle)] text-[var(--accent-text)] font-semibold hover:bg-[var(--bg-glass-hover)]"
                        : "border-[var(--border-glass-subtle)] bg-[var(--bg-subcard)] text-[var(--text-primary)] hover:bg-[var(--bg-glass-hover)]";
                return `
                  <button type="button" data-cal-y="${c.y}" data-cal-m="${c.m}" data-cal-day="${c.d}" class="h-12 rounded-[10px] border text-xs tabular-nums flex flex-col items-center justify-center gap-0.5 transition-all ${cellClass}">
                    <span>${c.d}</span>
                    ${hasEv && !active ? `<span class="w-1.5 h-1.5 rounded-full bg-[var(--warning)]"></span>` : isToday && !active ? `<span class="w-1.5 h-1.5 rounded-full bg-[var(--accent)]"></span>` : ""}
                  </button>
                `;
              }).join("")}
            </div>
          </div>
          <div class="lg:col-span-4 glass-surface p-5 space-y-4">
            <div class="section-label">${esc(selectedFullLabel)}</div>
            <div class="glass-subcard text-xs space-y-1.5">
              <div class="flex items-start justify-between gap-2">
                <div class="font-semibold">${esc(activeEvent || "No scheduled milestones")}</div>
                ${activeEvent ? `<button type="button" data-cal-remove="${selectedKey}" title="Remove milestone" class="text-[10.5px] text-[var(--text-muted)] hover:text-[var(--danger)] transition-colors shrink-0">Remove</button>` : ""}
              </div>
              <div class="text-[var(--text-muted)]">${activeEvent ? "Confirmed on workspace schedule" : "Schedule a milestone for this date below."}</div>
            </div>
            <form id="addCalEventForm" class="space-y-2.5 pt-1">
              <input id="calEventInp" type="text" placeholder="Schedule meeting or milestone..." class="w-full h-9 px-3 rounded-[12px] bg-[var(--bg-subcard)] border border-[var(--border-glass)] text-xs" />
              <button type="submit" class="w-full h-9 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5">${animPlusIcon(13)}<span>Save to ${esc(shortMonth)} ${selectedDay}</span></button>
            </form>
          </div>
        </div>
      </div>
    `;
  }

  // ---------- NEW PAGE: Analytics & Unit Margin Calculator (Ardena Radial Gauge + Sparkline Table) ----------
  function renderAnalytics() {
    const grossRev = state.calcAov * state.calcOrders;
    const cogsVal = Math.round(grossRev * (state.calcCogs / 100));
    const netProfit = grossRev - cogsVal - state.calcOverhead;
    const netMargin = grossRev > 0 ? Math.round((netProfit / grossRev) * 1000) / 10 : 0;
    const clampedPct = Math.max(0, Math.min(100, netMargin));
    const circ = 2 * Math.PI * 46;
    const dashOffset = circ * (1 - clampedPct / 100);
    const cogsShare = Math.min(100, state.calcCogs);
    const ovhShare = Math.min(100 - cogsShare, Math.round((state.calcOverhead / Math.max(1, grossRev)) * 100));
    const keepShare = Math.max(0, 100 - cogsShare - ovhShare);

    const regions = [
      { hub: "Ahmedabad West", rev: 148200, yoy: "+18.4%", margin: "31.2%", orders: 64, pts: "2,22 14,18 26,20 38,13 50,10 62,5" },
      { hub: "Mumbai Metro", rev: 126500, yoy: "+12.1%", margin: "27.8%", orders: 52, pts: "2,20 14,19 26,15 38,16 50,11 62,8" },
      { hub: "Bengaluru South", rev: 109400, yoy: "+21.6%", margin: "34.0%", orders: 45, pts: "2,24 14,21 26,17 38,14 50,9 62,4" },
      { hub: "Pune Industrial", rev: 88900, yoy: "+8.9%", margin: "24.5%", orders: 38, pts: "2,18 14,20 26,19 38,15 50,14 62,11" }
    ];

    return `
      <div class="space-y-4 pb-8 anim-stage">
        <div class="space-y-0.5">
          <div class="section-label">Overview · Forecasting</div>
          <h1 class="text-2xl font-semibold tracking-tight">Analytics & Margin Calculator</h1>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <!-- Sliders Card -->
          <div class="lg:col-span-7 glass-surface p-5 space-y-4">
            <div class="text-xs font-semibold">Interactive Operating Model</div>
            ${[
              { id: "calcAov", label: "Average Order Value", val: state.calcAov, disp: fmtMoney(state.calcAov), min: 1000, max: 12000, step: 200 },
              { id: "calcOrders", label: "Monthly Orders", val: state.calcOrders, disp: `${state.calcOrders} orders`, min: 10, max: 150, step: 2 },
              { id: "calcCogs", label: "Cost of Goods Sold (COGS)", val: state.calcCogs, disp: `${state.calcCogs}%`, min: 15, max: 70, step: 1 },
              { id: "calcOverhead", label: "Monthly Operating Overhead", val: state.calcOverhead, disp: fmtMoney(state.calcOverhead), min: 15000, max: 120000, step: 2000 }
            ].map(sl => {
              const pct = ((sl.val - sl.min) / (sl.max - sl.min)) * 100;
              return `
                <div class="space-y-1.5">
                  <div class="flex items-center justify-between text-xs">
                    <span class="text-[var(--text-secondary)]">${sl.label}</span>
                    <span class="tabular-nums font-semibold text-[var(--accent-text)]">${sl.disp}</span>
                  </div>
                  <input type="range" data-calc-slider="${sl.id}" min="${sl.min}" max="${sl.max}" step="${sl.step}" value="${sl.val}" class="w-full" style="background:linear-gradient(to right, var(--accent) ${pct}%, var(--border-glass) ${pct}%);" />
                </div>
              `;
            }).join("")}
          </div>

          <!-- Ardena Circular Radial Gauge + Allocation Bar -->
          <div class="lg:col-span-5 glass-surface p-5 flex flex-col justify-between gap-4">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold">Projected Net Margin</span>
              ${pillBadge(`Target ${state.targetMargin}%`, netMargin >= state.targetMargin ? "success" : "warning")}
            </div>
            <div class="flex items-center gap-5">
              <div class="relative w-28 h-28 shrink-0">
                <svg viewBox="0 0 112 112" class="w-full h-full -rotate-90">
                  <circle cx="56" cy="56" r="46" fill="none" stroke="var(--border-glass)" stroke-width="10" />
                  <circle cx="56" cy="56" r="46" fill="none" stroke="${netMargin >= state.targetMargin ? "var(--success)" : "var(--accent)"}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${dashOffset}" style="transition:stroke-dashoffset 260ms ease;" />
                </svg>
                <div class="absolute inset-0 flex flex-col items-center justify-center">
                  <span class="text-lg font-bold tabular-nums">${netMargin}%</span>
                  <span class="text-[10px] text-[var(--text-muted)]">Net</span>
                </div>
              </div>
              <div class="space-y-2 flex-1 min-w-0 text-xs">
                <div class="glass-subcard !py-2"><div class="text-[10px] text-[var(--text-muted)]">Monthly Revenue</div><div class="font-semibold tabular-nums text-sm">${fmtMoney(grossRev)}</div></div>
                <div class="glass-subcard !py-2"><div class="text-[10px] text-[var(--text-muted)]">Net Profit / mo</div><div class="font-semibold tabular-nums text-sm" style="color:${netProfit >= 0 ? "var(--success)" : "var(--danger)"}">${fmtMoney(netProfit)}</div></div>
              </div>
            </div>
            <div class="space-y-1.5">
              <div class="h-2.5 w-full rounded-full overflow-hidden flex bg-[var(--bg-subcard)]">
                <div style="width:${keepShare}%;background:var(--success);" title="Net Profit"></div>
                <div style="width:${cogsShare}%;background:var(--accent);" title="COGS"></div>
                <div style="width:${ovhShare}%;background:var(--warning);" title="Overhead"></div>
              </div>
              <div class="flex items-center justify-between text-[10px] text-[var(--text-muted)] tabular-nums">
                <span>Keep ${keepShare}%</span><span>COGS ${cogsShare}%</span><span>Overhead ${ovhShare}%</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Regional Sparkline Table -->
        <div class="glass-surface overflow-hidden">
          <div class="px-5 py-3 border-b border-[var(--border-glass-subtle)] flex items-center justify-between">
            <span class="text-xs font-semibold">Regional Hub Performance</span>
            <span class="text-[11px] text-[var(--text-muted)]">Click a row to highlight</span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead class="border-b border-[var(--border-glass-subtle)]">
                <tr><th class="px-4 py-3 section-label">Hub</th><th class="px-4 py-3 section-label text-right">Revenue</th><th class="px-4 py-3 section-label">6M Trend</th><th class="px-4 py-3 section-label">YoY</th><th class="px-4 py-3 section-label text-right">Net Margin</th></tr>
              </thead>
              <tbody class="divide-y divide-[var(--border-glass-subtle)]">
                ${regions.map((r, i) => `
                  <tr data-pick-region="${i}" class="cursor-pointer hover:bg-[var(--bg-glass-hover)] transition-colors ${state.selectedRegion === i ? "bg-[var(--accent-subtle)]/25" : ""}" style="${state.selectedRegion === i ? "box-shadow:inset 3px 0 0 var(--accent);" : ""}">
                    <td class="px-4 py-3 font-medium">${r.hub}</td>
                    <td class="px-4 py-3 text-right tabular-nums font-semibold">${fmtMoney(r.rev)}</td>
                    <td class="px-4 py-3"><svg width="68" height="26" viewBox="0 0 68 26"><polyline fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${r.pts}" /></svg></td>
                    <td class="px-4 py-3">${pillBadge(r.yoy, "success")}</td>
                    <td class="px-4 py-3 text-right tabular-nums font-medium">${r.margin}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // ---------- NEW PAGE: Team Chat (Ardena Advisor-style Live Chat) ----------
  function renderChat() {
    const channels = [
      { id: "ops-desk", label: "#ops-desk", desc: "Warehouse & supply alerts" },
      { id: "sales-deals", label: "#sales-deals", desc: "Enterprise quotes & pricing" },
      { id: "finance-ar", label: "#finance-ar", desc: "Invoices & collections" }
    ];
    const msgs = state.chatMessages[state.activeChannel] || [];
    const quickReplies = ["Approved — proceed", "Share updated ETA", "Looping in Finance"];
    return `
      <div class="space-y-4 pb-8 anim-stage">
        <div class="space-y-0.5"><div class="section-label">Workspace · Communication</div><h1 class="text-2xl font-semibold tracking-tight">Team Chat</h1></div>
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div class="lg:col-span-4 glass-surface p-4 space-y-2">
            <div class="section-label px-2 pb-1">Channels</div>
            ${channels.map(ch => `
              <button type="button" data-pick-ch="${ch.id}" class="w-full text-left p-3 rounded-[14px] transition-colors ${state.activeChannel === ch.id ? "bg-[var(--accent)] text-white" : "bg-[var(--bg-subcard)] hover:bg-[var(--bg-glass-hover)] text-[var(--text-primary)]"}">
                <div class="text-xs font-semibold">${ch.label}</div>
                <div class="text-[11px] ${state.activeChannel === ch.id ? "text-white/80" : "text-[var(--text-muted)]"}">${ch.desc}</div>
              </button>
            `).join("")}
          </div>
          <div class="lg:col-span-8 glass-surface overflow-hidden flex flex-col min-h-[420px]">
            <div class="px-5 py-3.5 border-b border-[var(--border-glass-subtle)] flex items-center justify-between">
              <div class="flex items-center gap-2"><span class="w-2.5 h-2.5 rounded-full bg-[var(--success)]"></span><span class="text-xs font-semibold">#${state.activeChannel}</span></div>
              ${pillBadge("Online · 4 members", "success")}
            </div>
            <div class="flex-1 p-5 space-y-3 smooth-scroll max-h-[300px]">
              ${msgs.map(m => `
                <div class="flex flex-col ${m.self ? "items-end" : "items-start"}">
                  <div class="text-[10px] text-[var(--text-muted)] mb-1 px-1">${esc(m.user)} · ${m.time}</div>
                  <div class="max-w-[82%] px-3.5 py-2.5 rounded-[16px] text-xs leading-relaxed ${m.self ? "bg-[var(--accent)] text-white rounded-br-[4px]" : "bg-[var(--bg-subcard)] border border-[var(--border-glass-subtle)] text-[var(--text-primary)] rounded-bl-[4px]"}">${esc(m.text)}</div>
                </div>
              `).join("")}
            </div>
            <div class="px-4 pt-2 pb-1 flex flex-wrap gap-1.5 border-t border-[var(--border-glass-subtle)]">
              ${quickReplies.map(q => `<button type="button" data-quick-reply="${esc(q)}" class="px-2.5 py-1 rounded-full text-[11px] bg-[var(--bg-subcard)] border border-[var(--border-glass)] hover:border-[var(--accent)] text-[var(--text-secondary)]">${q}</button>`).join("")}
            </div>
            <form id="teamChatForm" class="p-3.5 flex items-center gap-2">
              <input id="teamChatInp" type="text" placeholder="Message #${state.activeChannel}..." class="flex-1 h-9 px-3.5 rounded-full bg-[var(--bg-subcard)] border border-[var(--border-glass)] text-xs" />
              <button type="submit" class="h-9 px-4 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold">Send</button>
            </form>
          </div>
        </div>
      </div>
    `;
  }

  function renderPipeline() {
    const stages = ["Discovery", "Proposal", "Negotiation", "Closed Won"];
    const nextStage = { Discovery: "Proposal", Proposal: "Negotiation", Negotiation: "Closed Won", "Closed Won": "Discovery" };
    return `
      <div class="space-y-4 pb-8 anim-stage">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div class="space-y-0.5">
            <div class="section-label">CRM & Sales</div>
            <h1 class="text-2xl font-semibold tracking-tight">Sales Pipeline</h1>
            <p class="text-xs text-[var(--text-muted)]">Drag and drop deal cards across stages to update pipeline totals live.</p>
          </div>
          <div class="flex items-center gap-2">
            ${pillBadge(`Total: ${fmtMoney(state.deals.reduce((a, d) => a + d.value, 0))}`, "accent")}
            <button type="button" data-open-form="lead" class="h-8 px-3 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5">${animPlusIcon(13)}<span>New Lead</span></button>
          </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5" id="kanbanBoard">
          ${stages.map(st => {
            const cards = state.deals.filter(d => d.stage === st);
            return `
              <div class="glass-surface kanban-col p-4 flex flex-col gap-3 min-w-0 min-h-[220px]" data-kanban-col="${esc(st)}">
                <div class="flex items-center justify-between">
                  <span class="section-label">${st}</span>
                  <span class="text-xs font-semibold tabular-nums" data-kanban-total="${esc(st)}">${fmtMoney(cards.reduce((a, d) => a + d.value, 0))}</span>
                </div>
                <div class="space-y-2.5 flex-1" data-kanban-list="${esc(st)}">
                  ${cards.map(c => `
                    <div class="glass-subcard kanban-card space-y-2 hover:border-[var(--accent-border)]" data-deal-card="${c.id}" data-deal-stage="${esc(st)}">
                      <div class="flex items-start justify-between gap-2">
                        <div class="text-xs font-semibold leading-snug">${esc(c.title)}</div>
                        <i data-lucide="grip-vertical" class="w-3.5 h-3.5 text-[var(--text-muted)] opacity-60 shrink-0 mt-0.5"></i>
                      </div>
                      <div class="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                        <span>${esc(c.owner)}</span>
                        <span class="font-semibold tabular-nums text-[var(--text-primary)]">${fmtMoney(c.value)}</span>
                      </div>
                      <button type="button" data-move-deal="${c.id}" data-next-stage="${nextStage[st]}" class="text-[11px] font-medium text-[var(--accent-text)] hover:underline">Advance to ${nextStage[st]} →</button>
                    </div>
                  `).join("") || `<div class="kanban-empty py-8 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-glass)] rounded-[12px]">Drop a deal here</div>`}
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  function wireKanbanDragDrop(host) {
    const board = host.querySelector("#kanbanBoard");
    if (!board) return;

    board.querySelectorAll("[data-deal-card]").forEach(cardEl => {
      cardEl.addEventListener("pointerdown", e => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        if (e.target.closest("button")) return;

        const dealId = cardEl.dataset.dealCard;
        const deal = state.deals.find(d => d.id === dealId);
        if (!deal) return;

        const startX = e.clientX;
        const startY = e.clientY;
        const rect = cardEl.getBoundingClientRect();
        const offsetX = startX - rect.left;
        const offsetY = startY - rect.top;

        let dragging = false;
        let floatingEl = null;
        let ghostEl = null;
        let rafId = null;

        // Smooth rAF spring state
        let targetX = rect.left;
        let targetY = rect.top;
        let curX = rect.left;
        let curY = rect.top;
        let curTilt = 0;
        let pointerX = startX;
        let pointerY = startY;

        // Cached geometry (avoids forced layout thrashing on every pointermove!)
        let colCache = [];
        let lastStage = deal.stage;
        let lastBeforeId = "__init__";
        let targetStage = deal.stage;
        let targetBeforeId = null;

        const buildColCache = () => {
          colCache = Array.from(board.querySelectorAll("[data-kanban-col]")).map(col => {
            const listEl = col.querySelector("[data-kanban-list]");
            const siblings = Array.from(listEl.querySelectorAll("[data-deal-card]"))
              .filter(el => el !== cardEl)
              .map(el => {
                const r = el.getBoundingClientRect();
                return { el, id: el.dataset.dealCard, midY: r.top + r.height / 2 };
              });
            return {
              col,
              listEl,
              stage: col.dataset.kanbanCol,
              rect: col.getBoundingClientRect(),
              siblings
            };
          });
        };

        const createGhost = () => {
          const g = document.createElement("div");
          g.className = "kanban-ghost space-y-2";
          g.style.minHeight = rect.height + "px";
          g.innerHTML = `
            <div class="flex items-center justify-between gap-2">
              <div class="text-xs font-semibold">${esc(deal.title)}</div>
              <span class="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-text)]">Drop here</span>
            </div>
            <div class="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>${esc(deal.owner)}</span>
              <span class="font-semibold tabular-nums text-[var(--text-primary)]">${fmtMoney(deal.value)}</span>
            </div>
          `;
          return g;
        };

        const hitTestAndPlaceGhost = () => {
          let hit = null;
          for (const c of colCache) {
            if (pointerX >= c.rect.left - 8 && pointerX <= c.rect.right + 8 &&
                pointerY >= c.rect.top - 24 && pointerY <= c.rect.bottom + 80) {
              hit = c;
              break;
            }
          }
          if (!hit) return;

          let beforeSib = null;
          for (const sib of hit.siblings) {
            if (pointerY < sib.midY) {
              beforeSib = sib;
              break;
            }
          }
          const nextBeforeId = beforeSib ? beforeSib.id : null;

          // Only touch DOM when column or slot actually changed!
          if (hit.stage === lastStage && nextBeforeId === lastBeforeId) return;

          lastStage = hit.stage;
          lastBeforeId = nextBeforeId;
          targetStage = hit.stage;
          targetBeforeId = nextBeforeId;

          colCache.forEach(c => c.col.classList.toggle("drop-active", c.stage === hit.stage));
          const emptyMsg = hit.listEl.querySelector(".kanban-empty");
          if (emptyMsg) emptyMsg.classList.add("hidden");

          if (beforeSib) hit.listEl.insertBefore(ghostEl, beforeSib.el);
          else hit.listEl.appendChild(ghostEl);
        };

        const tick = () => {
          const vx = targetX - curX;
          curX += vx * 0.38;
          curY += (targetY - curY) * 0.38;
          const desiredTilt = Math.max(-4.5, Math.min(4.5, vx * 0.18));
          curTilt += (desiredTilt - curTilt) * 0.25;

          if (floatingEl) {
            floatingEl.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0) rotate(${curTilt.toFixed(2)}deg) scale(1.03)`;
          }
          hitTestAndPlaceGhost();
          rafId = requestAnimationFrame(tick);
        };

        const onMove = ev => {
          pointerX = ev.clientX;
          pointerY = ev.clientY;
          if (!dragging) {
            if (Math.hypot(pointerX - startX, pointerY - startY) < 4) return;
            dragging = true;
            buildColCache();

            floatingEl = document.createElement("div");
            floatingEl.className = "kanban-floating space-y-2";
            floatingEl.style.width = rect.width + "px";
            floatingEl.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0) scale(1.02)`;
            floatingEl.innerHTML = `
              <div class="flex items-start justify-between gap-2">
                <div class="text-xs font-semibold">${esc(deal.title)}</div>
              </div>
              <div class="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span>${esc(deal.owner)}</span>
                <span class="font-semibold tabular-nums text-[var(--text-primary)]">${fmtMoney(deal.value)}</span>
              </div>
            `;
            document.body.appendChild(floatingEl);

            ghostEl = createGhost();
            cardEl.parentElement.insertBefore(ghostEl, cardEl);
            cardEl.style.display = "none";
            rafId = requestAnimationFrame(tick);
          }
          targetX = pointerX - offsetX;
          targetY = pointerY - offsetY;
        };

        const onUp = () => {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
          if (!dragging) return;

          const ghostRect = ghostEl ? ghostEl.getBoundingClientRect() : rect;
          colCache.forEach(c => c.col.classList.remove("drop-active"));

          const finishDrop = () => {
            const nextStageMap = { Discovery: "Proposal", Proposal: "Negotiation", Negotiation: "Closed Won", "Closed Won": "Discovery" };
            const oldStage = deal.stage;
            const idx = state.deals.findIndex(d => d.id === dealId);
            if (idx >= 0) {
              const [moved] = state.deals.splice(idx, 1);
              moved.stage = targetStage;
              if (targetBeforeId) {
                const insertIdx = state.deals.findIndex(d => d.id === targetBeforeId);
                if (insertIdx >= 0) state.deals.splice(insertIdx, 0, moved);
                else state.deals.push(moved);
              } else {
                state.deals.push(moved);
              }
            }

            // Place the real card into its new slot in-place (no stage re-render / page refresh)
            const targetCol = colCache.find(c => c.stage === targetStage);
            if (targetCol) {
              const beforeEl = targetBeforeId ? targetCol.listEl.querySelector(`[data-deal-card="${CSS.escape(targetBeforeId)}"]`) : null;
              if (beforeEl) targetCol.listEl.insertBefore(cardEl, beforeEl);
              else targetCol.listEl.appendChild(cardEl);
            }
            cardEl.style.display = "";
            cardEl.dataset.dealStage = targetStage;
            const advBtn = cardEl.querySelector("[data-move-deal]");
            if (advBtn) {
              const ns = nextStageMap[targetStage] || "Discovery";
              advBtn.dataset.nextStage = ns;
              advBtn.textContent = `Advance to ${ns} →`;
            }

            if (floatingEl) floatingEl.remove();
            if (ghostEl) ghostEl.remove();

            // Sync column totals and empty placeholders in-place
            colCache.forEach(c => {
              const stCards = state.deals.filter(d => d.stage === c.stage);
              const totalEl = c.col.querySelector("[data-kanban-total]");
              if (totalEl) totalEl.textContent = fmtMoney(stCards.reduce((a, d) => a + d.value, 0));
              const emptyEl = c.listEl.querySelector(".kanban-empty");
              if (stCards.length === 0) {
                if (!emptyEl) {
                  const div = document.createElement("div");
                  div.className = "kanban-empty py-8 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-glass)] rounded-[12px]";
                  div.textContent = "Drop a deal here";
                  c.listEl.appendChild(div);
                } else {
                  emptyEl.classList.remove("hidden");
                }
              } else if (emptyEl) {
                emptyEl.remove();
              }
            });

            if (oldStage !== targetStage) {
              showToast(`Moved "${deal.title}" → ${targetStage}`);
              renderSidebars();
            }
          };

          // Silky fly-into-slot landing animation before committing state
          if (floatingEl && floatingEl.animate) {
            const landAnim = floatingEl.animate([
              { transform: floatingEl.style.transform, opacity: 1 },
              { transform: `translate3d(${ghostRect.left}px, ${ghostRect.top}px, 0) rotate(0deg) scale(1)`, opacity: 1 }
            ], { duration: 180, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" });
            landAnim.onfinish = finishDrop;
          } else {
            finishDrop();
          }
        };

        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });
    });
  }

  function renderInvoices() {
    const q = state.invSearch.trim().toLowerCase();
    const rows = state.invoices.filter(r =>
      (state.invStatus === "All" || r.status === state.invStatus) &&
      (!q || r.customer.toLowerCase().includes(q) || r.id.toLowerCase().includes(q))
    );
    const toneOf = s => s === "Paid" ? "success" : s === "Overdue" ? "danger" : s === "Partial" ? "warning" : "neutral";
    return `
      <div class="space-y-4 pb-8 anim-stage">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div class="space-y-0.5"><div class="section-label">Finance & Billing</div><h1 class="text-2xl font-semibold tracking-tight">Invoices & Receivables</h1></div>
          <div class="flex flex-wrap items-center gap-2">
            <input id="invSearchInput" type="text" value="${esc(state.invSearch)}" placeholder="Filter invoices..." class="h-9 px-3 rounded-[12px] bg-[var(--bg-subcard)] border border-[var(--border-glass)] text-xs w-44" />
            <div class="seg-track" data-seg-group="invst">
              <div class="seg-pill-bg" data-seg-pill="invst"></div>
              ${["All", "Paid", "Partial", "Sent", "Overdue"].map(st => `
                <button type="button" data-inv-st="${st}" data-seg-active="${state.invStatus === st ? "1" : "0"}" class="seg-btn px-2.5 py-1 rounded-full text-[11px] font-medium ${state.invStatus === st ? "text-white" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"}">${st}</button>
              `).join("")}
            </div>
          </div>
        </div>
        <div class="glass-surface overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead class="border-b border-[var(--border-glass-subtle)]">
                <tr><th class="px-4 py-3 section-label">Invoice</th><th class="px-4 py-3 section-label">Customer</th><th class="px-4 py-3 section-label">Due</th><th class="px-4 py-3 section-label">Status</th><th class="px-4 py-3 section-label text-right">Total</th><th class="px-4 py-3 section-label text-right">Action</th></tr>
              </thead>
              <tbody class="divide-y divide-[var(--border-glass-subtle)]">
                ${rows.map(r => `
                  <tr class="hover:bg-[var(--bg-glass-hover)] transition-colors">
                    <td class="px-4 py-3 font-mono font-medium">${r.id}</td>
                    <td class="px-4 py-3 font-medium">${esc(r.customer)}</td>
                    <td class="px-4 py-3 tabular-nums text-[var(--text-muted)]">${r.due}</td>
                    <td class="px-4 py-3">${pillBadge(r.status, toneOf(r.status))}</td>
                    <td class="px-4 py-3 text-right tabular-nums font-semibold">${fmtMoney(r.total)}</td>
                    <td class="px-4 py-3 text-right"><button type="button" data-open-inv="${r.id}" class="px-2.5 py-1 rounded-[10px] border border-[var(--border-glass)] hover:border-[var(--accent)] text-[11px] font-medium">Inspect</button></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderInventory() {
    return `
      <div class="space-y-4 pb-8 anim-stage">
        <div class="space-y-0.5"><div class="section-label">Supply Chain</div><h1 class="text-2xl font-semibold tracking-tight">Inventory & Stock</h1></div>
        <div class="glass-surface overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead class="border-b border-[var(--border-glass-subtle)]">
                <tr><th class="px-4 py-3 section-label">SKU</th><th class="px-4 py-3 section-label">Item</th><th class="px-4 py-3 section-label">Warehouse</th><th class="px-4 py-3 section-label text-right">On Hand</th><th class="px-4 py-3 section-label text-right">Action</th></tr>
              </thead>
              <tbody class="divide-y divide-[var(--border-glass-subtle)]">
                ${state.products.map(p => `
                  <tr class="hover:bg-[var(--bg-glass-hover)] transition-colors">
                    <td class="px-4 py-3 font-mono">${p.id}</td>
                    <td class="px-4 py-3 font-medium">${esc(p.name)} <span class="text-[var(--text-muted)]">· ${p.category}</span></td>
                    <td class="px-4 py-3 text-[var(--text-secondary)]">${esc(p.warehouse)}</td>
                    <td class="px-4 py-3 text-right">${pillBadge(`${p.stock} units`, p.stock <= p.reorder ? "warning" : "success")}</td>
                    <td class="px-4 py-3 text-right"><button type="button" data-restock="${p.id}" class="px-2.5 py-1 rounded-[10px] bg-[var(--accent-subtle)] text-[var(--accent-text)] font-medium text-[11px] hover:bg-[var(--accent)] hover:text-white transition-colors inline-flex items-center gap-1">${animPlusIcon(12)}<span>10 Units</span></button></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderApprovals() {
    const steps = ["Submitted", "Manager Review", "Finance Check", "Completed"];
    return `
      <div class="space-y-4 pb-8 anim-stage">
        <div class="space-y-0.5"><div class="section-label">Workspace</div><h1 class="text-2xl font-semibold tracking-tight">Approvals & Workflows</h1></div>
        <div class="space-y-3.5">
          ${state.approvals.map(a => `
            <div class="glass-surface p-5 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div><div class="text-sm font-semibold">${esc(a.title)}</div><div class="text-xs text-[var(--text-muted)] tabular-nums">${esc(a.requester)} · ${esc(a.dept)} · ${fmtMoney(a.amount)}</div></div>
                <div class="flex items-center gap-2">
                  ${pillBadge(a.status, a.status === "Approved" ? "success" : "warning")}
                  ${a.status === "Pending" ? `<button type="button" data-quick-approve="${a.id}" class="px-3.5 py-1.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold">Approve Step</button>` : ""}
                </div>
              </div>
              <div class="grid grid-cols-4 gap-2 pt-1">
                ${steps.map((lbl, idx) => {
                  const num = idx + 1;
                  const done = num < a.step || a.status === "Approved";
                  const curr = num === a.step && a.status === "Pending";
                  return `
                    <div class="flex items-center gap-2">
                      <span class="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 ${done ? "bg-[var(--success)] text-white" : curr ? "bg-white text-[var(--accent)]" : "bg-[var(--bg-subcard)] text-[var(--text-muted)] border border-[var(--border-glass)]"}" style="${curr ? "box-shadow:0 0 0 4px var(--accent-subtle);" : ""}">${done ? "✓" : num}</span>
                      <span class="text-[11px] truncate ${done || curr ? "text-[var(--text-primary)] font-medium" : "text-[var(--text-muted)]"}">${lbl}</span>
                    </div>
                  `;
                }).join("")}
              </div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  function renderSettings() {
    const prof = state.profile || {
      name: "Aarav Mehta",
      email: "Admin@bidorbis.io",
      title: "Super Admin",
      department: "Executive Operations"
    };
    const initials = (prof.name || "AM").split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();

    return `
      <div class="space-y-4 pb-8 max-w-4xl anim-stage">
        <div class="space-y-0.5">
          <div class="section-label">Account · Profile</div>
          <h1 class="text-2xl font-semibold tracking-tight">Profile & Settings</h1>
        </div>

        <!-- Profile Identity & Editable Details -->
        <div class="glass-surface p-5 space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--border-glass-subtle)]">
            <div class="flex items-center gap-3.5 min-w-0">
              <span class="relative w-12 h-12 rounded-full border border-[var(--border-glass)] bg-[#C8C8FF] text-[#0E0E44] text-sm font-semibold flex items-center justify-center shrink-0 shadow-sm">
                ${esc(initials)}
                <span class="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[var(--success)] border-2 border-[var(--bg-card)]"></span>
              </span>
              <div class="min-w-0">
                <div class="text-sm font-semibold truncate">${esc(prof.name)}</div>
                <div class="text-xs text-[var(--text-muted)] truncate">${esc(prof.title)} · ${esc(prof.email)}</div>
              </div>
            </div>
            ${pillBadge("Active Session", "success")}
          </div>

          <form id="profileSettingsForm" class="space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div class="space-y-1.5">
                <label for="profNameInp" class="block text-[11px] font-medium text-[var(--text-secondary)]">Full Name</label>
                <input id="profNameInp" type="text" value="${esc(prof.name)}" class="w-full h-9 px-3 rounded-[12px] bg-[var(--bg-subcard)] border border-[var(--border-glass)] text-xs text-[var(--text-primary)]" />
              </div>
              <div class="space-y-1.5">
                <label for="profEmailInp" class="block text-[11px] font-medium text-[var(--text-secondary)]">Email Address</label>
                <input id="profEmailInp" type="email" value="${esc(prof.email)}" class="w-full h-9 px-3 rounded-[12px] bg-[var(--bg-subcard)] border border-[var(--border-glass)] text-xs text-[var(--text-primary)]" />
              </div>
              <div class="space-y-1.5">
                <label for="profTitleInp" class="block text-[11px] font-medium text-[var(--text-secondary)]">Role / Title</label>
                <input id="profTitleInp" type="text" value="${esc(prof.title)}" class="w-full h-9 px-3 rounded-[12px] bg-[var(--bg-subcard)] border border-[var(--border-glass)] text-xs text-[var(--text-primary)]" />
              </div>
              <div class="space-y-1.5">
                <label for="profDeptInp" class="block text-[11px] font-medium text-[var(--text-secondary)]">Department</label>
                <input id="profDeptInp" type="text" value="${esc(prof.department)}" class="w-full h-9 px-3 rounded-[12px] bg-[var(--bg-subcard)] border border-[var(--border-glass)] text-xs text-[var(--text-primary)]" />
              </div>
            </div>
            <div class="flex items-center justify-end gap-2 pt-1">
              <button type="submit" class="h-9 px-4 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-[0_4px_14px_rgba(59,79,228,0.28)]">
                <i data-lucide="check" class="w-3.5 h-3.5"></i>
                <span>Save Profile</span>
              </button>
            </div>
          </form>
        </div>

        <!-- Account Session & Sign Out -->
        <div class="glass-surface p-5 flex flex-wrap items-center justify-between gap-4">
          <div class="space-y-0.5">
            <div class="text-xs font-semibold">Sign out of BidOrbis</div>
            <div class="text-[11px] text-[var(--text-muted)]">End your current session as ${esc(prof.email)} and return to the login screen.</div>
          </div>
          <button type="button" data-page-sign-out="1" class="h-9 px-4 rounded-full bg-[var(--danger)] hover:opacity-90 text-white text-xs font-semibold inline-flex items-center gap-2 transition-opacity">
            <i data-lucide="log-out" class="w-3.5 h-3.5"></i>
            <span>Sign out</span>
          </button>
        </div>
      </div>
    `;
  }

  // ---------- 4 Distinct, Theme-Matched, Buttery-Animated Compact Charts ----------
  function mountDashboardCharts() {
    if (!window.Chart) return;
    const styles = getComputedStyle(document.documentElement);
    const accent = styles.getPropertyValue("--accent").trim() || "#2020A7";
    const isDark = document.documentElement.getAttribute("data-theme") !== "light";
    const chartPrimary = isDark ? "#5C6EFF" : "#2020A7";
    const success = styles.getPropertyValue("--success").trim() || "#2EA043";
    const warning = styles.getPropertyValue("--warning").trim() || "#FF930F";
    const info = styles.getPropertyValue("--info").trim() || "#C8C8FF";
    const muted = styles.getPropertyValue("--text-muted").trim() || "#8B949E";
    const grid = styles.getPropertyValue("--border-glass-subtle").trim() || "rgba(255,255,255,0.06)";
    const tooltipBg = styles.getPropertyValue("--bg-elevated").trim() || "rgba(22,27,35,0.94)";
    const tooltipText = styles.getPropertyValue("--text-primary").trim() || "#F0F6FC";

    const slice = state.range === "30D" ? MONTHLY.slice(-2) : state.range === "90D" ? MONTHLY.slice(-3) : MONTHLY;
    const anim = loginChartEntrance
      ? { duration: 1120, easing: "easeOutQuart", delay: (ctx) => (ctx && typeof ctx.dataIndex === "number" ? ctx.dataIndex * 50 : 0) }
      : { duration: 680, easing: "easeOutQuart" };
    const tip = { backgroundColor: tooltipBg, titleColor: tooltipText, bodyColor: tooltipText, borderColor: "rgba(255,255,255,0.12)", borderWidth: 1, padding: 9, cornerRadius: 12 };

    // 1. Area Line Chart (Revenue Trend)
    const c1 = document.getElementById("chartRevTrend");
    if (c1) {
      const ctx = c1.getContext("2d");
      const grad = ctx.createLinearGradient(0, 0, 0, 176);
      grad.addColorStop(0, isDark ? "rgba(108,120,255,0.38)" : "rgba(32,32,167,0.30)");
      grad.addColorStop(1, "rgba(32,32,167,0.01)");
      charts.push(new Chart(c1, {
        type: "line",
        data: {
          labels: slice.map(d => d.month),
          datasets: [{ label: "Revenue", data: slice.map(d => d.revenue), borderColor: chartPrimary, backgroundColor: grad, fill: true, tension: 0.4, borderWidth: 2.5, pointRadius: 3, pointHoverRadius: 5 }]
        },
        options: {
          responsive: true, maintainAspectRatio: false, animation: anim,
          plugins: { legend: { display: false }, tooltip: tip },
          scales: {
            x: { ticks: { color: muted, font: { size: 10 } }, grid: { display: false }, border: { display: false } },
            y: { ticks: { color: muted, font: { size: 10 }, callback: v => "₹" + Math.round(v / 1000) + "k" }, grid: { color: grid }, border: { display: false } }
          }
        }
      }));
    }

    // 2. Grouped Bar Chart (Revenue vs Expenses)
    const c2 = document.getElementById("chartRevExp");
    if (c2) {
      charts.push(new Chart(c2, {
        type: "bar",
        data: {
          labels: slice.map(d => d.month),
          datasets: [
            { label: "Revenue", data: slice.map(d => d.revenue), backgroundColor: chartPrimary, borderRadius: 6 },
            { label: "Expenses", data: slice.map(d => d.expenses), backgroundColor: "rgba(139,148,158,0.42)", borderRadius: 6 }
          ]
        },
        options: {
          responsive: true, maintainAspectRatio: false, animation: anim,
          plugins: { legend: { display: false }, tooltip: tip },
          scales: {
            x: { ticks: { color: muted, font: { size: 10 } }, grid: { display: false }, border: { display: false } },
            y: { ticks: { color: muted, font: { size: 10 }, callback: v => "₹" + Math.round(v / 1000) + "k" }, grid: { color: grid }, border: { display: false } }
          }
        }
      }));
    }

    // 3. Sleek Rounded Doughnut + Breakdown List (Sales Mix by Rep)
    const c3 = document.getElementById("chartSalesRep");
    if (c3) {
      const repMap = {};
      state.deals.forEach(d => { const k = d.owner.split(" ")[0]; repMap[k] = (repMap[k] || 0) + d.value; });
      const entries = Object.entries(repMap).sort((a, b) => b[1] - a[1]);
      const total = entries.reduce((sum, [, v]) => sum + v, 0) || 1;
      const palette = [chartPrimary, "#FF930F", "#E9E221", "#C8C8FF"];
      charts.push(new Chart(c3, {
        type: "doughnut",
        data: {
          labels: entries.map(([k]) => k),
          datasets: [{
            data: entries.map(([, v]) => v),
            backgroundColor: palette,
            borderWidth: 0,
            borderRadius: 8,
            spacing: 4,
            hoverOffset: 5
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false, cutout: "76%", animation: anim,
          plugins: { legend: { display: false }, tooltip: tip }
        }
      }));
      const leg = document.getElementById("repLegendList");
      if (leg) {
        leg.innerHTML = entries.map(([name, val], i) => {
          const pct = Math.round((val / total) * 100);
          return `
            <div class="glass-subcard !py-1.5 !px-2.5 flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${palette[i % palette.length]}"></span>
                <span class="font-medium truncate">${esc(name)}</span>
              </div>
              <div class="flex items-center gap-2 shrink-0 tabular-nums">
                <span class="font-semibold">${fmtMoney(val)}</span>
                <span class="text-[10px] text-[var(--text-muted)] w-7 text-right">${pct}%</span>
              </div>
            </div>
          `;
        }).join("");
      }
    }

    // 4. Polar Area Chart (Inventory Health by Category)
    const c4 = document.getElementById("chartInvCat");
    if (c4) {
      const catMap = {};
      state.products.forEach(p => { catMap[p.category] = (catMap[p.category] || 0) + p.stock; });
      charts.push(new Chart(c4, {
        type: "polarArea",
        data: {
          labels: Object.keys(catMap),
          datasets: [{
            data: Object.values(catMap),
            backgroundColor: ["rgba(32,32,167,0.78)", "rgba(255,147,15,0.78)", "rgba(233,226,33,0.78)", "rgba(200,200,255,0.78)"],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false, animation: anim,
          plugins: {
            legend: { position: "right", labels: { color: muted, font: { size: 11 }, usePointStyle: true, boxWidth: 8, padding: 10 } },
            tooltip: tip
          },
          scales: {
            r: { ticks: { display: false }, grid: { color: grid }, angleLines: { color: grid } }
          }
        }
      }));
    }
  }

  function openInvoiceDrawer(invId) {
    const inv = state.invoices.find(i => i.id === invId);
    if (!inv) return;
    const drawer = document.getElementById("detailDrawer");
    const panel = document.getElementById("drawerPanel");
    panel.innerHTML = `
      <div class="px-5 py-4 border-b border-[var(--border-glass-subtle)] flex items-center justify-between">
        <div><div class="text-sm font-semibold">${inv.id}</div><div class="text-xs text-[var(--text-muted)]">${esc(inv.customer)}</div></div>
        <button type="button" id="closeDrawerBtn" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--bg-subcard)]"><i data-lucide="x" class="w-4 h-4"></i></button>
      </div>
      <div class="p-5 flex-1 smooth-scroll space-y-4 text-xs">
        <div class="grid grid-cols-2 gap-3">
          <div class="glass-subcard"><div class="text-[11px] text-[var(--text-muted)]">Total</div><div class="text-lg font-semibold tabular-nums mt-0.5">${fmtMoney(inv.total)}</div></div>
          <div class="glass-subcard"><div class="text-[11px] text-[var(--text-muted)]">Balance Due</div><div class="text-lg font-semibold tabular-nums mt-0.5 text-[var(--accent-text)]">${fmtMoney(inv.total - inv.paid)}</div></div>
        </div>
        <div class="glass-subcard space-y-2">
          <div class="flex justify-between"><span class="text-[var(--text-muted)]">Issued</span><span class="tabular-nums">${inv.date}</span></div>
          <div class="flex justify-between"><span class="text-[var(--text-muted)]">Due Date</span><span class="tabular-nums">${inv.due}</span></div>
          <div class="flex justify-between"><span class="text-[var(--text-muted)]">Status</span><span>${pillBadge(inv.status, inv.status === "Paid" ? "success" : inv.status === "Overdue" ? "danger" : "warning")}</span></div>
        </div>
      </div>
      <div class="px-5 py-3.5 border-t border-[var(--border-glass-subtle)] flex items-center justify-end gap-2">
        ${inv.status !== "Paid" ? `<button type="button" id="markPaidBtn" class="px-4 py-2 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold">Mark as Paid</button>` : ""}
      </div>
    `;
    drawer.classList.remove("hidden"); drawer.classList.add("flex");
    document.getElementById("closeDrawerBtn").addEventListener("click", () => { drawer.classList.add("hidden"); drawer.classList.remove("flex"); });
    const mp = document.getElementById("markPaidBtn");
    if (mp) mp.addEventListener("click", () => {
      inv.status = "Paid"; inv.paid = inv.total;
      drawer.classList.add("hidden"); drawer.classList.remove("flex");
      showToast(`Marked ${inv.id} as Paid`);
      renderAll(true);
    });
    if (window.lucide) lucide.createIcons();
  }

  function renderStage() {
    clearCharts();
    const host = document.getElementById("stageContent");
    const role = ROLES.find(r => r.id === state.roleId) || ROLES[0];
    const navItem = NAV_GROUPS.flatMap(g => g.items.map(i => ({ ...i, group: g.label }))).find(i => i.id === state.route) || { label: "Executive Dashboard", group: "Overview", module: "dashboard" };

    document.getElementById("topBreadcrumb").innerHTML = `
      <span class="font-semibold text-[var(--text-primary)] hidden sm:inline">Good afternoon, ${esc((state.profile?.name || "Aarav").split(/\s+/)[0])}</span>
      <span class="text-[var(--text-muted)] opacity-60 hidden sm:inline">/</span>
      <span class="text-[var(--text-secondary)] font-medium truncate">${navItem.label}</span>
    `;

    if (role.restricted.includes(navItem.module)) {
      host.innerHTML = `
        <div class="glass-surface p-10 text-center max-w-md mx-auto mt-12 space-y-3 anim-stage">
          <div class="text-sm font-semibold">Access Restricted (${role.name})</div>
          <p class="text-xs text-[var(--text-muted)]">This module is outside the current demo role's permissions.</p>
          <button type="button" id="goBackDash" class="px-4 py-2 rounded-full bg-[var(--accent)] text-white text-xs font-semibold">Return to Dashboard</button>
        </div>
      `;
      document.getElementById("goBackDash").addEventListener("click", () => navigateTo("dashboard"));
      return;
    }

    if (state.route === "dashboard") host.innerHTML = renderDashboard();
    else if (state.route === "analytics") host.innerHTML = renderAnalytics();
    else if (state.route === "leads") host.innerHTML = renderLeads();
    else if (state.route === "pipeline") host.innerHTML = renderPipeline();
    else if (state.route === "customers") host.innerHTML = renderCustomers();
    else if (state.route === "invoices") host.innerHTML = renderInvoices();
    else if (state.route === "sales-orders") host.innerHTML = renderSalesOrders();
    else if (state.route === "inventory") host.innerHTML = renderInventory();
    else if (state.route === "employees") host.innerHTML = renderEmployees();
    else if (state.route === "approvals") host.innerHTML = renderApprovals();
    else if (state.route === "calendar") host.innerHTML = renderCalendar();
    else if (state.route === "chat") host.innerHTML = renderChat();
    else host.innerHTML = renderSettings();

    host.querySelectorAll("[data-range]").forEach(b => b.addEventListener("click", () => { state.range = b.dataset.range; renderStage(); }));
    host.querySelectorAll("[data-go-card]").forEach(b => b.addEventListener("click", () => navigateTo(b.dataset.goCard)));
    host.querySelectorAll("[data-open-form]").forEach(b => b.addEventListener("click", () => openFormModal(b.dataset.openForm)));
    host.querySelectorAll("[data-quick-approve]").forEach(b => b.addEventListener("click", () => {
      const a = state.approvals.find(x => x.id === b.dataset.quickApprove);
      if (a) { a.status = "Approved"; a.step = 4; showToast(`Approved: ${a.title}`); renderAll(true); }
    }));
    host.querySelectorAll("[data-move-deal]").forEach(b => b.addEventListener("click", () => {
      const d = state.deals.find(x => x.id === b.dataset.moveDeal);
      if (d) { d.stage = b.dataset.nextStage; showToast(`Moved ${d.title} → ${d.stage}`); renderAll(true); }
    }));
    host.querySelectorAll("[data-convert-lead]").forEach(b => b.addEventListener("click", () => {
      const idx = state.leads.findIndex(x => x.id === b.dataset.convertLead);
      if (idx >= 0) {
        const l = state.leads[idx];
        state.deals.unshift({ id: "D-" + (107 + state.deals.length), title: `${l.company} Rollout`, owner: "Priya Nair", value: l.value, stage: "Discovery" });
        state.leads.splice(idx, 1);
        showToast(`Converted ${l.company} into Pipeline Deal`);
        navigateTo("pipeline", true);
      }
    }));
    host.querySelectorAll("[data-inv-st]").forEach(b => b.addEventListener("click", () => { state.invStatus = b.dataset.invSt; renderStage(); }));
    host.querySelectorAll("[data-open-inv]").forEach(b => b.addEventListener("click", () => openInvoiceDrawer(b.dataset.openInv)));
    const invInp = document.getElementById("invSearchInput");
    if (invInp) invInp.addEventListener("input", e => {
      state.invSearch = e.target.value;
      const p = e.target.selectionStart;
      renderStage();
      const el = document.getElementById("invSearchInput");
      if (el) { el.focus(); el.setSelectionRange(p, p); }
    });
    const leadInp = document.getElementById("leadSearchInput");
    if (leadInp) leadInp.addEventListener("input", e => {
      state.leadSearch = e.target.value;
      const p = e.target.selectionStart;
      renderStage();
      const el = document.getElementById("leadSearchInput");
      if (el) { el.focus(); el.setSelectionRange(p, p); }
    });
    host.querySelectorAll("[data-restock]").forEach(b => b.addEventListener("click", () => {
      const p = state.products.find(x => x.id === b.dataset.restock);
      if (p) { p.stock += 10; showToast(`Restocked +10 units of ${p.name}`); renderAll(true); }
    }));
    host.querySelectorAll("[data-cal-day]").forEach(b => b.addEventListener("click", () => {
      if (b.dataset.calY !== undefined) state.calYear = Number(b.dataset.calY);
      if (b.dataset.calM !== undefined) state.calMonth = Number(b.dataset.calM);
      state.calDay = Number(b.dataset.calDay);
      renderStage();
    }));
    host.querySelectorAll("[data-cal-nav]").forEach(b => b.addEventListener("click", () => {
      const delta = Number(b.dataset.calNav);
      const next = new Date(state.calYear, state.calMonth + delta, 1);
      state.calYear = next.getFullYear();
      state.calMonth = next.getMonth();
      const maxDay = new Date(state.calYear, state.calMonth + 1, 0).getDate();
      state.calDay = Math.min(state.calDay, maxDay);
      renderStage();
    }));
    host.querySelectorAll("[data-cal-today]").forEach(b => b.addEventListener("click", () => {
      const t = new Date();
      state.calYear = t.getFullYear();
      state.calMonth = t.getMonth();
      state.calDay = t.getDate();
      renderStage();
    }));
    host.querySelectorAll("[data-cal-remove]").forEach(b => b.addEventListener("click", () => {
      delete state.calEvents[b.dataset.calRemove];
      showToast("Removed scheduled milestone");
      renderStage();
    }));
    const calForm = document.getElementById("addCalEventForm");
    if (calForm) calForm.addEventListener("submit", e => {
      e.preventDefault();
      const inp = document.getElementById("calEventInp");
      if (inp && inp.value.trim()) {
        const key = calDateKey(state.calYear, state.calMonth, state.calDay);
        const label = new Date(state.calYear, state.calMonth, state.calDay).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
        state.calEvents[key] = inp.value.trim();
        showToast(`Scheduled on ${label}`);
        renderStage();
      }
    });
    host.querySelectorAll("[data-hm-r]").forEach(b => b.addEventListener("click", () => {
      state.heatmapCell = { row: Number(b.dataset.hmR), col: Number(b.dataset.hmC) };
      renderStage();
    }));
    host.querySelectorAll("[data-cust-tier]").forEach(b => b.addEventListener("click", () => { state.custTierFilter = b.dataset.custTier; renderStage(); }));
    host.querySelectorAll("[data-open-cust]").forEach(b => b.addEventListener("click", () => openCustomerDrawer(b.dataset.openCust)));
    host.querySelectorAll("[data-calc-slider]").forEach(sl => sl.addEventListener("input", e => {
      state[sl.dataset.calcSlider] = Number(e.target.value);
      renderStage();
    }));
    host.querySelectorAll("[data-pick-region]").forEach(tr => tr.addEventListener("click", () => {
      state.selectedRegion = Number(tr.dataset.pickRegion);
      renderStage();
    }));
    host.querySelectorAll("[data-pick-ch]").forEach(b => b.addEventListener("click", () => {
      state.activeChannel = b.dataset.pickCh;
      renderStage();
    }));
    host.querySelectorAll("[data-quick-reply]").forEach(b => b.addEventListener("click", () => {
      state.chatMessages[state.activeChannel].push({ user: "Aarav Mehta", time: "Just now", text: b.dataset.quickReply, self: true });
      renderAll(true);
    }));
    const chatForm = document.getElementById("teamChatForm");
    if (chatForm) chatForm.addEventListener("submit", e => {
      e.preventDefault();
      const inp = document.getElementById("teamChatInp");
      if (inp && inp.value.trim()) {
        state.chatMessages[state.activeChannel].push({ user: "Aarav Mehta", time: "Just now", text: inp.value.trim(), self: true });
        renderAll(true);
      }
    });
    host.querySelectorAll("[data-page-sign-out]").forEach(b => b.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("bidorbis:logout"));
    }));
    const profForm = document.getElementById("profileSettingsForm");
    if (profForm) profForm.addEventListener("submit", e => {
      e.preventDefault();
      const nameVal = (document.getElementById("profNameInp")?.value || "").trim();
      const emailVal = (document.getElementById("profEmailInp")?.value || "").trim();
      const titleVal = (document.getElementById("profTitleInp")?.value || "").trim();
      const deptVal = (document.getElementById("profDeptInp")?.value || "").trim();
      if (!nameVal || !emailVal) {
        showToast("Name and email are required", "danger");
        return;
      }
      state.profile = {
        name: nameVal,
        email: emailVal,
        title: titleVal || "Super Admin",
        department: deptVal || "Executive Operations"
      };
      const topAv = document.getElementById("topAvatarBtn");
      if (topAv) topAv.textContent = nameVal.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
      showToast("Profile updated");
      renderAll(true);
    });

    // Position & elastically stretch horizontal segmented pill indicators
    window._segPrev = window._segPrev || {};
    requestAnimationFrame(() => {
      host.querySelectorAll("[data-seg-group]").forEach(grp => {
        const key = grp.dataset.segGroup;
        const pill = grp.querySelector("[data-seg-pill]");
        const activeBtn = grp.querySelector('[data-seg-active="1"]');
        if (!pill || !activeBtn) return;
        const newX = activeBtn.offsetLeft;
        const newW = activeBtn.offsetWidth;
        const prev = window._segPrev[key];
        if (prev && Math.abs(prev.x - newX) > 1) {
          const leftMin = Math.min(prev.x, newX);
          const rightMax = Math.max(prev.x + prev.w, newX + newW);
          pill.animate([
            { transform: `translate3d(${prev.x}px,0,0)`, width: `${prev.w}px`, offset: 0 },
            { transform: `translate3d(${leftMin}px,0,0)`, width: `${rightMax - leftMin}px`, offset: 0.45 },
            { transform: `translate3d(${newX}px,0,0)`, width: `${newW}px`, offset: 1 }
          ], { duration: 460, easing: "cubic-bezier(0.25, 0.9, 0.3, 1)", fill: "forwards" });
        } else {
          pill.style.transform = `translate3d(${newX}px, 0, 0)`;
          pill.style.width = `${newW}px`;
        }
        window._segPrev[key] = { x: newX, w: newW };
      });
    });
    if (state.route === "dashboard") mountDashboardCharts();
    if (state.route === "pipeline") wireKanbanDragDrop(host);
    if (state.route === "chat") {
      const chWrap = host.querySelector("[data-pick-ch]")?.parentElement;
      if (chWrap) attachGlidingHover(chWrap, "[data-pick-ch]", { radius: "14px" });
    }
    if (window.lucide) lucide.createIcons();
  }

  function renderNotifications() {
    const unread = state.notifications.filter(n => !n.read).length;
    const badge = document.getElementById("notifBadge");
    badge.textContent = String(unread);
    badge.classList.toggle("hidden", unread === 0);
    const pop = document.getElementById("notifPopover");
    pop.innerHTML = `
      <div class="px-4 py-3 border-b border-[var(--border-glass-subtle)] flex items-center justify-between">
        <span class="text-xs font-semibold">Notifications</span>
        <button type="button" id="markReadBtn" class="text-[11px] font-medium text-[var(--accent-text)] hover:underline">Mark all read</button>
      </div>
      <div class="max-h-72 smooth-scroll divide-y divide-[var(--border-glass-subtle)]">
        ${state.notifications.map(n => `
          <button type="button" data-notif-go="${n.route}" class="w-full text-left px-4 py-2.5 hover:bg-[var(--bg-glass-hover)] space-y-0.5 ${!n.read ? "bg-[var(--accent-subtle)]/30" : ""}">
            <div class="flex items-center justify-between gap-2"><span class="text-xs font-medium truncate">${esc(n.title)}</span><span class="text-[10px] text-[var(--text-muted)] shrink-0">${n.time}</span></div>
            <p class="text-[11px] text-[var(--text-muted)]">${esc(n.desc)}</p>
          </button>
        `).join("")}
      </div>
    `;
    document.getElementById("markReadBtn").addEventListener("click", () => {
      state.notifications.forEach(n => n.read = true);
      renderNotifications();
      showToast("All notifications marked read");
    });
    pop.querySelectorAll("[data-notif-go]").forEach(b => b.addEventListener("click", () => {
      pop.classList.add("hidden");
      navigateTo(b.dataset.notifGo);
    }));
    const notifList = pop.querySelector(".smooth-scroll");
    if (notifList) attachGlidingHover(notifList, "[data-notif-go]", { radius: "10px" });
  }

  function renderCmdList(q = "") {
    const all = [
      { label: "+ Create New Lead (Form)", group: "Quick Form", run: () => openFormModal("lead") },
      { label: "+ Create New Sale Order (Form)", group: "Quick Form", run: () => openFormModal("sale") },
      ...NAV_GROUPS.flatMap(g => g.items.map(i => ({ label: i.label, group: g.label, run: () => navigateTo(i.id) }))),
      { label: "Switch to Dark glass", group: "Appearance", run: () => { state.themeMode = "dark"; applyThemeAndAttrs(); renderAll(true); } },
      { label: "Switch to Light glass", group: "Appearance", run: () => { state.themeMode = "light"; applyThemeAndAttrs(); renderAll(true); } }
    ];
    const matches = all.filter(x => !q || x.label.toLowerCase().includes(q.toLowerCase()) || x.group.toLowerCase().includes(q.toLowerCase()));
    const list = document.getElementById("cmdList");
    list.innerHTML = `<div id="cmdHoverPill" class="cmd-hover-pill"></div>` + matches.map((m, i) => `
      <button type="button" data-cmd-idx="${i}" class="cmd-item-btn w-full flex items-center justify-between px-3 py-2.5 rounded-[11px] text-xs text-left transition-colors">
        <span class="font-medium">${esc(m.label)}</span>
        <span class="text-[10px] text-[var(--text-muted)]">${esc(m.group)}</span>
      </button>
    `).join("");

    const hoverPill = document.getElementById("cmdHoverPill");
    const glideHoverTo = btn => {
      if (!hoverPill || !btn) return;
      hoverPill.style.opacity = "1";
      hoverPill.style.height = btn.offsetHeight + "px";
      hoverPill.style.transform = `translate3d(0, ${btn.offsetTop}px, 0)`;
    };

    const btns = list.querySelectorAll("[data-cmd-idx]");
    btns.forEach(b => {
      b.addEventListener("pointerenter", () => glideHoverTo(b));
      b.addEventListener("focus", () => glideHoverTo(b));
      b.addEventListener("click", () => {
        closeCmd();
        matches[Number(b.dataset.cmdIdx)].run();
      });
    });

    list.onpointerleave = () => {
      if (hoverPill) hoverPill.style.opacity = "0";
    };

    if (typeof attachButteryWheel === "function") {
      attachButteryWheel(list);
    }
  }

  let cmdCloseTimer = null;
  function openCmd() {
    if (cmdCloseTimer) { clearTimeout(cmdCloseTimer); cmdCloseTimer = null; }
    const m = document.getElementById("cmdModal");
    const box = document.getElementById("cmdPanelBox");
    m.classList.remove("hidden");
    m.classList.add("flex");
    renderCmdList("");
    const inp = document.getElementById("cmdInput");
    inp.value = "";
    requestAnimationFrame(() => {
      m.classList.remove("opacity-0");
      m.classList.add("opacity-100");
      box.classList.remove("opacity-0", "scale-95", "-translate-y-2");
      box.classList.add("opacity-100", "scale-100", "translate-y-0");
      inp.focus();
    });
  }
  function closeCmd() {
    const m = document.getElementById("cmdModal");
    const box = document.getElementById("cmdPanelBox");
    if (m.classList.contains("hidden")) return;
    m.classList.remove("opacity-100");
    m.classList.add("opacity-0");
    box.classList.remove("opacity-100", "scale-100", "translate-y-0");
    box.classList.add("opacity-0", "scale-95", "-translate-y-2");
    if (cmdCloseTimer) clearTimeout(cmdCloseTimer);
    cmdCloseTimer = setTimeout(() => {
      m.classList.add("hidden");
      m.classList.remove("flex");
      cmdCloseTimer = null;
    }, 230);
  }

  function renderAll(skipSkeleton = false) {
    renderSidebars();
    if (skipSkeleton) renderStage();
    else navigateTo(state.route, true);
    renderNotifications();
  }

  // Global Listeners
  document.getElementById("topThemeBtn")?.addEventListener("click", () => {
    state.themeMode = state.themeMode === "dark" ? "light" : "dark";
    applyThemeAndAttrs();
    renderStage();
    showToast(`Theme: ${state.themeMode === "dark" ? "Dark glass" : "Light glass"}`);
  }, { signal });
  document.getElementById("openMobileBtn")?.addEventListener("click", () => document.getElementById("mobileDrawer")?.classList.remove("hidden"), { signal });
  document.getElementById("mobileDrawer")?.addEventListener("click", e => { if (e.target.id === "mobileDrawer") e.target.classList.add("hidden"); }, { signal });
  document.getElementById("openCmdBtn")?.addEventListener("click", openCmd, { signal });
  document.getElementById("closeCmdBtn")?.addEventListener("click", closeCmd, { signal });
  document.getElementById("cmdModal")?.addEventListener("click", e => { if (e.target.id === "cmdModal") closeCmd(); }, { signal });
  document.getElementById("cmdInput")?.addEventListener("input", e => renderCmdList(e.target.value), { signal });
  document.getElementById("formModal")?.addEventListener("click", e => { if (e.target.id === "formModal") { e.target.classList.add("hidden"); e.target.classList.remove("flex"); } }, { signal });
  document.getElementById("detailDrawer")?.addEventListener("click", e => { if (e.target.id === "detailDrawer") { e.target.classList.add("hidden"); e.target.classList.remove("flex"); } }, { signal });

  document.getElementById("notifBtn").addEventListener("click", () => {
    const bellSvg = document.getElementById("notifBellSvg");
    const clapper = document.getElementById("notifBellClapper");
    if (bellSvg && bellSvg.animate) {
      if (bellSvg._anim) { try { bellSvg._anim.cancel(); } catch {} }
      bellSvg._anim = bellSvg.animate([
        { transform: "rotate(0deg)" },
        { transform: "rotate(20deg)" },
        { transform: "rotate(-10deg)" },
        { transform: "rotate(10deg)" },
        { transform: "rotate(-5deg)" },
        { transform: "rotate(3deg)" },
        { transform: "rotate(0deg)" }
      ], { duration: 1500, easing: "ease-in-out" });
    }
    if (clapper && clapper.animate) {
      if (clapper._anim) { try { clapper._anim.cancel(); } catch {} }
      clapper._anim = clapper.animate([
        { transform: "translateX(0px)" },
        { transform: "translateX(-4.5px)" },
        { transform: "translateX(3.8px)" },
        { transform: "translateX(-3.8px)" },
        { transform: "translateX(3px)" },
        { transform: "translateX(-2.2px)" },
        { transform: "translateX(1.5px)" },
        { transform: "translateX(0px)" }
      ], { duration: 1800, easing: "ease-in-out" });
    }
    document.getElementById("notifPopover").classList.toggle("hidden");
    document.getElementById("newPopover").classList.add("hidden");
    document.getElementById("newBtnPlusSvg").classList.remove("is-x");
  }, { signal });
  const syncNewPlusX = () => {
    const open = !document.getElementById("newPopover").classList.contains("hidden");
    document.getElementById("newBtnPlusSvg").classList.toggle("is-x", open);
  };
  document.getElementById("newBtn").addEventListener("click", () => {
    document.getElementById("newPopover").classList.toggle("hidden");
    document.getElementById("notifPopover").classList.add("hidden");
    syncNewPlusX();
  }, { signal });
  document.querySelectorAll("#newPopover [data-quick-route]").forEach(b => b.addEventListener("click", () => {
    document.getElementById("newPopover").classList.add("hidden");
    syncNewPlusX();
    navigateTo(b.dataset.quickRoute);
  }, { signal }));
  document.querySelectorAll("#newPopover [data-open-form]").forEach(b => b.addEventListener("click", () => {
    document.getElementById("newPopover").classList.add("hidden");
    syncNewPlusX();
    openFormModal(b.dataset.openForm);
  }, { signal }));
  document.getElementById("topAvatarBtn")?.addEventListener("click", () => navigateTo("settings"), { signal });
  const datePill = document.getElementById("topDatePill");
  if (datePill) datePill.addEventListener("click", () => navigateTo("calendar"), { signal });
  const updateTopClock = () => {
    const el = document.getElementById("topClockText");
    if (!el) return;
    const now = new Date();
    const day = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
    const time = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    el.textContent = `${day} · ${time}`;
  };
  updateTopClock();
  const clockTimer = setInterval(updateTopClock, 30000);

  document.addEventListener("keydown", e => {
    const tag = document.activeElement && document.activeElement.tagName;
    const inInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openCmd(); }
    else if (e.key === "[" && !inInput) { e.preventDefault(); state.narrow = !state.narrow; applyThemeAndAttrs(); renderSidebars(); }
    else if (e.key === "Escape") {
      closeCmd();
      document.getElementById("notifPopover").classList.add("hidden");
      document.getElementById("newPopover").classList.add("hidden");
      document.getElementById("newBtnPlusSvg").classList.remove("is-x");
      document.getElementById("formModal").classList.add("hidden");
      document.getElementById("formModal").classList.remove("flex");
      document.getElementById("detailDrawer").classList.add("hidden");
      document.getElementById("detailDrawer").classList.remove("flex");
    }
  }, { signal });

  // Buttery damped inertial wheel smoother (reused on main stage & sidebar nav)
  function attachButteryWheel(el) {
    if (!el || el._butteryBound) return;
    el._butteryBound = true;
    let target = el.scrollTop;
    let current = el.scrollTop;
    let rafId = null;

    const step = () => {
      const diff = target - current;
      if (Math.abs(diff) < 0.4) {
        el.scrollTop = target;
        current = target;
        rafId = null;
        return;
      }
      current += diff * 0.16;
      el.scrollTop = current;
      rafId = requestAnimationFrame(step);
    };

    el.addEventListener("wheel", e => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const maxScroll = el.scrollHeight - el.clientHeight;
      if (maxScroll <= 0) return;
      e.preventDefault();
      if (rafId === null) {
        current = el.scrollTop;
        target = el.scrollTop;
      }
      const delta = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
      target = Math.max(0, Math.min(maxScroll, target + delta * 0.92));
      if (rafId === null) rafId = requestAnimationFrame(step);
    }, { passive: false });

    el.addEventListener("pointerdown", () => {
      if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
      current = el.scrollTop;
      target = el.scrollTop;
    });
  }
  attachButteryWheel(document.getElementById("mainStage"));

  window.addEventListener("resize", () => {
    animateSidebarPill(document.getElementById("desktopSidebar"), state.route, false);
  }, { signal });

  function runDashboardEntranceCascade() {
    // 1. Sidebar inner items cascade smoothly from left
    const sidebar = document.getElementById("desktopSidebar");
    if (sidebar) {
      sidebar.classList.remove("sidebar-reveal-active");
      void sidebar.offsetWidth;
      const sideItems = Array.from(sidebar.querySelectorAll(".section-label, [data-go], [data-toggle-role-menu]"));
      sideItems.forEach((el, idx) => {
        el.classList.add("sidebar-cascade-item");
        el.style.setProperty("--side-delay", `${55 + idx * 24}ms`);
      });
      sidebar.classList.add("sidebar-reveal-active");
    }

    // 2. TopBar breadcrumb & pills cascade smoothly down
    const header = document.querySelector(".app-shell-main > header");
    if (header) {
      header.classList.remove("topbar-reveal-active");
      void header.offsetWidth;
      const topItems = Array.from(header.querySelectorAll("#topBreadcrumb, #openCmdBtn, #topDatePill, #topThemeBtn, #notifBtn, #newBtn, #topAvatarBtn"));
      topItems.forEach((el, idx) => {
        el.classList.add("topbar-cascade-item");
        el.style.setProperty("--top-delay", `${75 + idx * 36}ms`);
      });
      header.classList.add("topbar-reveal-active");
    }

    // 3. Dashboard header, KPI cards, graph cards & all subcards cascade smoothly
    const host = document.getElementById("stageContent");
    if (!host) return;
    host.classList.remove("dash-reveal-active");
    void host.offsetWidth;

    const stageRoot = host.firstElementChild;
    if (stageRoot) {
      const headerRow = stageRoot.firstElementChild;
      if (headerRow) {
        headerRow.classList.add("dash-cascade-item");
        headerRow.style.setProperty("--cascade-delay", "70ms");
      }
    }

    const kpiCards = Array.from(host.querySelectorAll("[data-go-card]"));
    kpiCards.forEach((card, idx) => {
      card.classList.add("dash-cascade-item");
      card.style.setProperty("--cascade-delay", `${120 + idx * 48}ms`);
    });

    const panels = Array.from(host.querySelectorAll(".glass-surface:not([data-go-card])"));
    panels.forEach((panel, idx) => {
      panel.classList.add("dash-cascade-item");
      panel.style.setProperty("--cascade-delay", `${280 + idx * 80}ms`);
    });

    const subcards = Array.from(host.querySelectorAll(".glass-subcard"));
    subcards.forEach((sc, idx) => {
      sc.classList.add("dash-cascade-item");
      sc.style.setProperty("--cascade-delay", `${420 + Math.min(idx, 10) * 42}ms`);
    });

    host.classList.add("dash-reveal-active");

    // 4. Smooth increasing number animation on every KPI card (0 -> target)
    kpiCards.forEach((card, idx) => {
      const numEl = card.querySelector(".tabular-nums");
      if (!numEl) return;
      const rawText = numEl.textContent.trim();
      const match = rawText.match(/^(-?₹?)(-?[\d,]+)(%?)$/);
      if (!match) return;
      const prefix = match[1];
      const isNeg = prefix.startsWith("-") || match[2].startsWith("-");
      const isInr = prefix.includes("₹");
      const target = (isNeg ? -1 : 1) * Math.abs(Number(match[2].replace(/,/g, "")));
      const suffix = match[3];
      if (!Number.isFinite(target) || target === 0) return;

      const startVal = 0;
      const startDelay = 140 + idx * 48;
      const duration = 1050;

      numEl.textContent = isInr ? `₹0${suffix}` : `0${suffix}`;
      setTimeout(() => {
        const t0 = performance.now();
        const step = (now) => {
          const p = Math.min(1, (now - t0) / duration);
          const eased = 1 - Math.pow(1 - p, 4);
          const cur = Math.round(startVal + (target - startVal) * eased);
          numEl.textContent = isInr
            ? `${cur < 0 ? "-₹" : "₹"}${Math.abs(cur).toLocaleString("en-IN")}${suffix}`
            : `${cur.toLocaleString("en-IN")}${suffix}`;
          if (p < 1) requestAnimationFrame(step);
          else numEl.textContent = rawText;
        };
        requestAnimationFrame(step);
      }, startDelay);
    });

    // Clean up temporary reveal classes after full choreography completes
    setTimeout(() => {
      if (sidebar) {
        sidebar.classList.remove("sidebar-reveal-active");
        sidebar.querySelectorAll(".sidebar-cascade-item").forEach((el) => {
          el.classList.remove("sidebar-cascade-item");
          el.style.removeProperty("--side-delay");
        });
      }
      if (header) {
        header.classList.remove("topbar-reveal-active");
        header.querySelectorAll(".topbar-cascade-item").forEach((el) => {
          el.classList.remove("topbar-cascade-item");
          el.style.removeProperty("--top-delay");
        });
      }
      host.classList.remove("dash-reveal-active");
      host.querySelectorAll(".dash-cascade-item").forEach((el) => {
        el.classList.remove("dash-cascade-item");
        el.style.removeProperty("--cascade-delay");
      });
    }, 1850);
  }

  window.addEventListener("bidorbis:theme-change", (e) => {
    const next = e && e.detail && e.detail.theme === "dark" ? "dark" : "light";
    if (state.themeMode !== next) {
      state.themeMode = next;
      applyThemeAndAttrs();
      if (state.route === "dashboard") {
        clearCharts();
        mountDashboardCharts();
      }
    }
  }, { signal });

  window.addEventListener("bidorbis:login-complete", () => {
    const domTheme = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    state.themeMode = domTheme;
    applyThemeAndAttrs();

    const host = document.getElementById("stageContent");
    if (host) host.classList.add("dash-preparing");

    setTimeout(() => {
      animateSidebarPill(document.getElementById("desktopSidebar"), state.route, false);
      renderStage();
      clearCharts();
      runDashboardEntranceCascade();
      if (host) host.classList.remove("dash-preparing");
      // Mount charts right as the graph cards glide into view so every bar/curve/arc draws smoothly
      setTimeout(() => {
        if (state.route === "dashboard") {
          loginChartEntrance = true;
          mountDashboardCharts();
          loginChartEntrance = false;
        }
      }, 240);
    }, 80);
  }, { signal });

  attachGlidingHover(document.getElementById("newPopover"), "button", { radius: "10px" });
  applyThemeAndAttrs();
  renderAll(true);

  return function unmountFormaErpEngine() {
    controller.abort();
    clearInterval(clockTimer);
    if (navTimer) clearTimeout(navTimer);
    if (cmdCloseTimer) clearTimeout(cmdCloseTimer);
    clearCharts();
  };
}
