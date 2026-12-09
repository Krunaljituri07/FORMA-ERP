import { useEffect, useRef, useState } from "react";
import { Backdrop } from "./components/Backdrop";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { MainStage } from "./components/MainStage";
import { CommandPalette } from "./components/CommandPalette";
import { FormModal } from "./components/FormModal";
import { DetailDrawer } from "./components/DetailDrawer";
import { ToastHost } from "./components/ToastHost";
import { LoginPage } from "./components/LoginPage";
import { MONTHLY, NAV_GROUPS, ROLES, createInitialState } from "./data/initialData";
import { mountFormaErpEngine } from "./engine/formaEngine";

type AuthPhase = "login" | "transitioning" | "ready";

export default function App() {
  const [authPhase, setAuthPhase] = useState<AuthPhase>("login");
  const transitionTimerRef = useRef<number | null>(null);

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

  useEffect(() => {
    const onLogout = () => {
      if (transitionTimerRef.current) {
        window.clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = null;
      }
      setAuthPhase("login");
    };
    window.addEventListener("bidorbis:logout", onLogout);
    return () => {
      window.removeEventListener("bidorbis:logout", onLogout);
      if (transitionTimerRef.current) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const handleLoginSuccess = (email: string) => {
    setAuthPhase("transitioning");
    window.dispatchEvent(new CustomEvent("bidorbis:login-complete", { detail: { email } }));
    transitionTimerRef.current = window.setTimeout(() => {
      setAuthPhase("ready");
      transitionTimerRef.current = null;
    }, 760);
  };

  return (
    <>
      <Backdrop />

      <div
        className={`app-shell-wrap flex flex-1 min-w-0 h-full ${
          authPhase === "login"
            ? "app-shell-hidden"
            : authPhase === "transitioning"
              ? "app-shell-entering"
              : "app-shell-ready"
        }`}
        aria-hidden={authPhase === "login"}
      >
        <Sidebar />

        {/* Main Column: Single Buttery Scroll Container */}
        <div className="app-shell-main relative z-10 flex-1 min-w-0 h-full flex flex-col overflow-hidden">
          <TopBar />
          <MainStage />
        </div>
      </div>

      <CommandPalette />
      <FormModal />
      <DetailDrawer />
      <ToastHost />

      {authPhase !== "ready" && (
        <LoginPage exiting={authPhase === "transitioning"} onSuccess={handleLoginSuccess} />
      )}
    </>
  );
}
