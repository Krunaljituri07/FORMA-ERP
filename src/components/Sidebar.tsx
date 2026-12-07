export function Sidebar() {
  return (
    <>
      {/* Desktop Full-Height Glass Sidebar */}
      <aside
        id="desktopSidebar"
        style={{ width: "var(--sidebar-width)" }}
        className="relative z-20 hidden lg:block shrink-0 h-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
      />

      {/* Mobile Drawer Sidebar (<1024px) */}
      <div
        id="mobileDrawer"
        className="fixed inset-0 z-50 hidden lg:hidden bg-black/50 backdrop-blur-[2px]"
      >
        <div id="mobileSidebarHost" className="w-[272px] max-w-[85vw] h-full" />
      </div>
    </>
  );
}
