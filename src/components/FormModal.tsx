export function FormModal() {
  return (
    <div
      id="formModal"
      className="fixed inset-0 z-[68] hidden items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
    >
      <div
        id="formModalPanel"
        className="w-full max-w-lg glass-dropdown overflow-visible flex flex-col max-h-[90vh] anim-modal"
      />
    </div>
  );
}
