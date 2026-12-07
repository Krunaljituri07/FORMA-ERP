import { useEffect } from "react";
import { Backdrop } from "./components/Backdrop";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { MainStage } from "./components/MainStage";
import { CommandPalette } from "./components/CommandPalette";
import { FormModal } from "./components/FormModal";
import { DetailDrawer } from "./components/DetailDrawer";
import { ToastHost } from "./components/ToastHost";
import { MONTHLY, NAV_GROUPS, ROLES, createInitialState } from "./data/initialData";
import { mountFormaErpEngine } from "./engine/formaEngine";

export default function App() {
  useEffect(() => {
    const unmount = mountFormaErpEngine({
      MONTHLY,
      NAV_GROUPS,
      ROLES,
      createInitialState,
    });
    return () => {
      unmount();
    };
  }, []);

  return (
    <>
      <Backdrop />
      <Sidebar />

      {/* Main Column: Single Buttery Scroll Container */}
      <div className="relative z-10 flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        <TopBar />
        <MainStage />
      </div>

      <CommandPalette />
      <FormModal />
      <DetailDrawer />
      <ToastHost />
    </>
  );
}
