export function CommandPalette() {
  return (
    <div id="cmdModal" className="fixed inset-0 z-[70] hidden items-start justify-center pt-[14vh] p-4 bg-black/35 backdrop-blur-[4px] opacity-0">
        <div id="cmdPanelBox" className="w-full max-w-md cmd-glass overflow-hidden opacity-0 scale-95 -translate-y-2">
          <div className="flex items-center gap-2.5 px-4 h-12 border-b border-[var(--border-glass)]">
            <i data-lucide="search" className="w-4 h-4 text-[var(--text-secondary)]"></i>
            <input id="cmdInput" type="text" placeholder="Jump to any page or open a form..." className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none !border-0 !shadow-none" />
            <button type="button" id="closeCmdBtn" className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--bg-subcard)] border border-[var(--border-glass)] text-[var(--text-secondary)] hover:border-[var(--accent)]">ESC</button>
          </div>
          <div id="cmdList" className="max-h-72 smooth-scroll p-2 space-y-0.5"></div>
        </div>
      </div>
  );
}
