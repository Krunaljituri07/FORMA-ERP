export function TopBar() {
  return (
    <header className="shrink-0 z-30 px-4 sm:px-5 pt-3.5 pb-2 flex items-center justify-between gap-2.5 min-w-0">
          {/* Left: Greeting / Breadcrumb directly on backdrop */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button type="button" id="openMobileBtn" aria-label="Open menu" className="lg:hidden w-10 h-10 rounded-full topbar-pill flex items-center justify-center text-[var(--text-primary)] shrink-0">
              <i data-lucide="menu" className="w-4 h-4"></i>
            </button>
            <div id="topBreadcrumb" className="flex items-center gap-2 text-[13px] min-w-0 truncate"></div>
          </div>

          {/* Right Cluster: Clear Blurry Glass Pills */}
          <div className="flex items-center gap-2 shrink-0 min-w-0">
            {/* Wide Clear Glass Search Pill */}
            <button type="button" id="openCmdBtn" className="topbar-pill h-10 px-3.5 sm:px-4 rounded-full text-xs text-[var(--text-secondary)] inline-flex items-center justify-between gap-3 sm:w-60 xl:w-72 min-w-0 shrink">
              <span className="inline-flex items-center gap-2 min-w-0">
                <i data-lucide="search" className="w-4 h-4 text-[var(--text-primary)] opacity-80 shrink-0"></i>
                <span className="hidden md:inline truncate">Search modules, leads, orders...</span>
              </span>
              <kbd className="hidden sm:inline-flex items-center text-[10px] font-mono px-2 py-0.5 rounded-full border border-[var(--border-glass)] bg-[var(--bg-subcard)] text-[var(--text-secondary)] shrink-0">⌘K</kbd>
            </button>

            {/* Clear Glass Live Date & Time Pill */}
            <button type="button" id="topDatePill" title="Open Calendar" className="topbar-pill hidden xl:inline-flex items-center gap-2 h-10 px-4 rounded-full text-xs text-[var(--text-primary)] tabular-nums shrink-0">
              <i data-lucide="calendar" className="w-3.5 h-3.5 opacity-80"></i>
              <span id="topClockText">Monday 7 December · 15:39</span>
            </button>

            {/* Theme Toggle Clear Glass Circle RIGHT BESIDE Notification Bell */}
            <button type="button" id="topThemeBtn" title="Switch theme (Dark / Light)" aria-label="Toggle color theme" className="topbar-pill w-10 h-10 rounded-full flex items-center justify-center text-[var(--text-primary)] active:scale-95 shrink-0">
              <i id="topThemeIcon" data-lucide="moon" className="w-4 h-4"></i>
            </button>

            {/* Notification Bell Clear Glass Circle */}
            <div className="relative shrink-0">
              <button type="button" id="notifBtn" aria-label="Notifications" className="topbar-pill relative w-10 h-10 rounded-full flex items-center justify-center text-[var(--text-primary)]">
                <svg id="notifBellSvg" style={{ transformOrigin: "top center" }} className="w-4 h-4 overflow-visible" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path id="notifBellClapper" d="M10.268 21a2 2 0 0 0 3.464 0"></path>
                  <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"></path>
                </svg>
                <span id="notifBadge" className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--accent)] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums shadow-sm">3</span>
              </button>
              <div id="notifPopover" className="hidden absolute right-0 top-full mt-2 w-80 max-w-[90vw] glass-dropdown z-50 overflow-hidden anim-modal"></div>
            </div>

            {/* Coral + New Pill CTA */}
            <div className="relative shrink-0">
              <button type="button" id="newBtn" className="h-10 px-4 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-[0_6px_18px_rgba(240,90,55,0.34)]">
                <svg id="newBtnPlusSvg" className="anim-plus w-3.5 h-3.5" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line className="plus-line1" x1="12" y1="19" x2="12" y2="5"></line>
                  <line className="plus-line2" x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
                <span className="hidden sm:inline">New</span>
              </button>
              <div id="newPopover" className="hidden absolute right-0 top-full mt-2 w-56 glass-dropdown p-2 z-50 anim-modal space-y-2">
                <div>
                  <div className="px-2.5 py-1 section-label">Add</div>
                  <button type="button" data-open-form="lead" className="w-full text-left px-2.5 py-1.5 rounded-[10px] text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-glass-hover)] hover:text-[var(--text-primary)]">New Lead (Form)</button>
                  <button type="button" data-open-form="sale" className="w-full text-left px-2.5 py-1.5 rounded-[10px] text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-glass-hover)] hover:text-[var(--text-primary)]">New Sale / Order (Form)</button>
                  <button type="button" data-quick-route="invoices" className="w-full text-left px-2.5 py-1.5 rounded-[10px] text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-glass-hover)] hover:text-[var(--text-primary)]">Invoices & AR</button>
                </div>
                <div className="pt-1.5 border-t border-[var(--border-glass-subtle)]">
                  <div className="px-2.5 py-1 section-label">Ask</div>
                  <button type="button" data-quick-route="approvals" className="w-full text-left px-2.5 py-1.5 rounded-[10px] text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-glass-hover)] hover:text-[var(--text-primary)]">Submit Approval</button>
                  <button type="button" data-quick-route="calendar" className="w-full text-left px-2.5 py-1.5 rounded-[10px] text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-glass-hover)] hover:text-[var(--text-primary)]">Schedule Meeting</button>
                </div>
              </div>
            </div>

            {/* Circular Warm-Tinted Avatar Pill */}
            <button type="button" id="topAvatarBtn" title="Settings" className="w-10 h-10 rounded-full border border-[var(--border-glass)] bg-[#F5D9B0] text-[#1F2328] hover:ring-2 hover:ring-[var(--accent)] text-xs font-semibold flex items-center justify-center transition-all shrink-0 shadow-sm">AM</button>
          </div>
        </header>
  );
}
