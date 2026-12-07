export function DetailDrawer() {
  return (
    <div
      id="detailDrawer"
      className="fixed inset-0 z-[65] hidden justify-end bg-black/45 backdrop-blur-[2px]"
    >
      <div
        id="drawerPanel"
        className="h-full w-full max-w-md glass-dropdown rounded-none rounded-l-[var(--radius-card)] border-y-0 border-r-0 flex flex-col anim-drawer"
      />
    </div>
  );
}
