import { FormEvent, useEffect, useRef, useState } from "react";

interface LoginPageProps {
  exiting: boolean;
  onSuccess: (email: string) => void;
}

export function LoginPage({ exiting, onSuccess }: LoginPageProps) {
  const [email, setEmail] = useState("Admin@bidorbis.io");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [passError, setPassError] = useState(false);
  const [resetNotice, setResetNotice] = useState("");
  const [shakePass, setShakePass] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    if (typeof document !== "undefined") {
      return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    }
    return "light";
  });

  const passInputRef = useRef<HTMLInputElement | null>(null);
  const submitTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    setTheme(current);
    return () => {
      if (submitTimerRef.current) window.clearTimeout(submitTimerRef.current);
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  const todayLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const triggerPasswordShake = (message: string) => {
    setErrorMsg(message);
    setPassError(true);
    setResetNotice("");
    setShakePass(false);
    window.requestAnimationFrame(() => setShakePass(true));
    if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = window.setTimeout(() => setShakePass(false), 400);
    passInputRef.current?.focus();
    passInputRef.current?.select();
  };

  const handleToggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    const root = document.documentElement;
    root.classList.add("theme-smooth");
    root.setAttribute("data-theme", next);
    try {
      localStorage.setItem("forma_ardena_theme", next);
    } catch {
      // ignore storage restrictions
    }
    window.dispatchEvent(new CustomEvent("bidorbis:theme-change", { detail: { theme: next } }));
    window.setTimeout(() => root.classList.remove("theme-smooth"), 220);
  };

  const handleFillDemo = () => {
    setEmail("Admin@bidorbis.io");
    setPassword("Admin@123");
    setErrorMsg("");
    setPassError(false);
    setResetNotice("");
    passInputRef.current?.focus();
  };

  const handleForgotPassword = () => {
    setErrorMsg("");
    setPassError(false);
    setResetNotice(`Password reset link sent to ${email.trim() || "Admin@bidorbis.io"} (demo).`);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (submitting || exiting) return;

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg("Please enter your email address.");
      return;
    }

    if (!password.trim()) {
      triggerPasswordShake("Please enter your password.");
      return;
    }

    if (password.trim() !== "Admin@123") {
      triggerPasswordShake("Incorrect password. Use Admin@123 to sign in.");
      return;
    }

    setErrorMsg("");
    setPassError(false);
    setResetNotice("");
    setSubmitting(true);

    submitTimerRef.current = window.setTimeout(() => {
      onSuccess(cleanEmail);
    }, 520);
  };

  return (
    <div
      id="loginOverlay"
      className={`login-overlay fixed inset-0 z-[90] flex items-center justify-center p-4 sm:p-6 ${
        exiting ? "login-overlay-exit" : "login-overlay-enter"
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="loginHeading"
    >
      {/* Subtle Ambient BidOrbis Glow */}
      <div className="login-ambient" aria-hidden="true" />

      {/* Top-right Theme Switcher Pill */}
      <button
        type="button"
        onClick={handleToggleTheme}
        title="Switch theme (Dark / Light)"
        aria-label="Toggle color theme"
        className="topbar-pill fixed top-4 right-4 sm:top-6 sm:right-6 w-10 h-10 rounded-full flex items-center justify-center text-[var(--text-primary)] active:scale-95 z-10"
      >
        {theme === "dark" ? (
          <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
          </svg>
        ) : (
          <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2" />
            <path d="M12 20v2" />
            <path d="m4.93 4.93 1.41 1.41" />
            <path d="m17.66 17.66 1.41 1.41" />
            <path d="M2 12h2" />
            <path d="M20 12h2" />
            <path d="m6.34 17.66-1.41 1.41" />
            <path d="m19.07 4.93-1.41 1.41" />
          </svg>
        )}
      </button>

      {/* Centered Frosted Glass Login Card */}
      <div
        className={`login-card relative z-10 w-full max-w-[392px] rounded-[24px] p-7 sm:p-8 ${
          exiting ? "login-card-exit" : "login-card-enter"
        }`}
      >
        {/* Original BidOrbis Wordmark */}
        <div className="login-stagger-1 flex items-center mb-6">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="520 438 880 125"
            fill="currentColor"
            className="h-[22px] w-auto text-[var(--logo-color)] block shrink-0"
            role="img"
            aria-label="BidOrbis"
          >
            <path d="M 618.960938 448.320312 C 629.945312 448.320312 637.761719 450.507812 642.398438 454.878906 C 647.039062 459.253906 649.359375 465.867188 649.359375 474.71875 L 649.359375 482.402344 C 649.359375 491.359375 645.945312 498.136719 639.121094 502.71875 C 646.480469 506.988281 650.160156 513.867188 650.160156 523.359375 L 650.160156 532.640625 C 650.160156 536.910156 649.679688 540.75 648.71875 544.160156 C 647.761719 547.574219 646.1875 550.480469 644 552.878906 C 641.8125 555.28125 638.90625 557.121094 635.28125 558.402344 C 631.652344 559.679688 627.171875 560.320312 621.839844 560.320312 L 526.800781 560.320312 C 523.601562 560.320312 522 558.71875 522 555.519531 L 522 453.121094 C 522 449.921875 523.601562 448.320312 526.800781 448.320312 Z M 546.480469 494.878906 L 612.078125 494.878906 C 617.414062 494.878906 621.039062 494.082031 622.960938 492.480469 C 624.882812 490.878906 625.839844 488.535156 625.839844 485.441406 L 625.839844 480 C 625.839844 476.695312 624.90625 474.265625 623.039062 472.71875 C 621.171875 471.175781 618.160156 470.402344 614 470.402344 L 548.558594 470.402344 C 547.171875 470.402344 546.480469 471.09375 546.480469 472.480469 Z M 546.480469 512.320312 L 546.480469 536.160156 C 546.480469 537.546875 547.171875 538.242188 548.558594 538.242188 L 614.160156 538.242188 C 618.425781 538.242188 621.464844 537.46875 623.28125 535.921875 C 625.09375 534.375 626 531.894531 626 528.480469 L 626 522.402344 C 626 519.09375 625.011719 516.589844 623.039062 514.878906 C 621.066406 513.175781 617.414062 512.320312 612.078125 512.320312 Z M 546.480469 512.320312 " />
            <path d="M 687.917969 440 C 690.265625 440 691.4375 441.175781 691.4375 443.519531 L 691.4375 458.71875 C 691.4375 461.175781 690.265625 462.402344 687.917969 462.402344 L 672.238281 462.402344 C 669.78125 462.402344 668.558594 461.175781 668.558594 458.71875 L 668.558594 443.519531 C 668.558594 441.175781 669.78125 440 672.238281 440 Z M 687.917969 472.480469 C 690.265625 472.480469 691.4375 473.707031 691.4375 476.160156 L 691.4375 556.800781 C 691.4375 559.148438 690.265625 560.320312 687.917969 560.320312 L 672.238281 560.320312 C 669.890625 560.320312 668.71875 559.148438 668.71875 556.800781 L 668.71875 476.160156 C 668.71875 473.707031 669.890625 472.480469 672.238281 472.480469 Z M 687.917969 472.480469 " />
            <path d="M 808.558594 472.480469 L 808.558594 443.839844 C 808.558594 441.496094 809.730469 440.320312 812.078125 440.320312 L 827.757812 440.320312 C 830.101562 440.320312 831.277344 441.496094 831.277344 443.839844 L 831.277344 528 C 831.277344 533.761719 830.636719 538.695312 829.355469 542.800781 C 828.078125 546.910156 825.972656 550.265625 823.039062 552.878906 C 820.101562 555.496094 816.183594 557.386719 811.277344 558.558594 C 806.371094 559.734375 800.34375 560.320312 793.195312 560.320312 L 748.398438 560.320312 C 741.144531 560.320312 735.089844 559.734375 730.238281 558.558594 C 725.382812 557.386719 721.488281 555.496094 718.558594 552.878906 C 715.621094 550.265625 713.519531 546.910156 712.238281 542.800781 C 710.957031 538.695312 710.316406 533.761719 710.316406 528 L 710.316406 504.960938 C 710.316406 499.199219 710.957031 494.265625 712.238281 490.160156 C 713.519531 486.054688 715.621094 482.695312 718.558594 480.082031 C 721.488281 477.46875 725.382812 475.546875 730.238281 474.320312 C 735.089844 473.097656 741.144531 472.480469 748.398438 472.480469 Z M 790.957031 541.121094 C 794.476562 541.121094 797.355469 540.828125 799.597656 540.242188 C 801.839844 539.65625 803.621094 538.695312 804.957031 537.359375 C 806.289062 536.027344 807.222656 534.242188 807.757812 532 C 808.289062 529.761719 808.558594 526.933594 808.558594 523.519531 L 808.558594 491.679688 L 750.636719 491.679688 C 747.222656 491.679688 744.398438 491.976562 742.15625 492.558594 C 739.917969 493.148438 738.128906 494.105469 736.796875 495.441406 C 735.464844 496.777344 734.53125 498.589844 733.996094 500.878906 C 733.464844 503.175781 733.195312 505.976562 733.195312 509.28125 L 733.195312 523.519531 C 733.195312 526.933594 733.464844 529.761719 733.996094 532 C 734.53125 534.242188 735.464844 536.027344 736.796875 537.359375 C 738.128906 538.695312 739.917969 539.65625 742.15625 540.242188 C 744.398438 540.828125 747.222656 541.121094 750.636719 541.121094 Z M 790.957031 541.121094 " />
            <path d="M 944.554688 448.320312 C 952.660156 448.320312 959.566406 449.09375 965.273438 450.640625 C 970.980469 452.1875 975.621094 454.640625 979.195312 458 C 982.769531 461.359375 985.355469 465.707031 986.953125 471.039062 C 988.554688 476.375 989.355469 482.878906 989.355469 490.558594 L 989.355469 518.082031 C 989.355469 525.761719 988.554688 532.296875 986.953125 537.679688 C 985.355469 543.066406 982.769531 547.441406 979.195312 550.800781 C 975.621094 554.160156 970.980469 556.589844 965.273438 558.082031 C 959.566406 559.574219 952.660156 560.320312 944.554688 560.320312 L 895.113281 560.320312 C 887.007812 560.320312 880.128906 559.574219 874.476562 558.082031 C 868.820312 556.589844 864.207031 554.160156 860.636719 550.800781 C 857.0625 547.441406 854.445312 543.066406 852.796875 537.679688 C 851.140625 532.296875 850.316406 525.761719 850.316406 518.082031 L 850.316406 490.558594 C 850.316406 482.878906 851.140625 476.375 852.796875 471.039062 C 854.445312 465.707031 857.0625 461.359375 860.636719 458 C 864.207031 454.640625 868.820312 452.1875 874.476562 450.640625 C 880.128906 449.09375 887.007812 448.320312 895.113281 448.320312 Z M 874.796875 516.320312 C 874.796875 520.480469 875.140625 523.976562 875.835938 526.800781 C 876.527344 529.628906 877.675781 531.867188 879.273438 533.519531 C 880.875 535.175781 883.035156 536.347656 885.753906 537.039062 C 888.476562 537.734375 891.914062 538.082031 896.074219 538.082031 L 943.59375 538.082031 C 947.753906 538.082031 951.195312 537.734375 953.914062 537.039062 C 956.636719 536.347656 958.796875 535.175781 960.394531 533.519531 C 961.996094 531.867188 963.140625 529.628906 963.835938 526.800781 C 964.527344 523.976562 964.875 520.480469 964.875 516.320312 L 964.875 492.320312 C 964.875 488.160156 964.527344 484.667969 963.835938 481.839844 C 963.140625 479.015625 961.996094 476.777344 960.394531 475.121094 C 958.796875 473.46875 956.636719 472.296875 953.914062 471.601562 C 951.195312 470.910156 947.753906 470.558594 943.59375 470.558594 L 896.074219 470.558594 C 891.914062 470.558594 888.476562 470.910156 885.753906 471.601562 C 883.035156 472.296875 880.875 473.46875 879.273438 475.121094 C 877.675781 476.777344 876.527344 479.015625 875.835938 481.839844 C 875.140625 484.667969 874.796875 488.160156 874.796875 492.320312 Z M 874.796875 516.320312 " />
            <path d="M 1091.113281 472.480469 C 1093.03125 472.480469 1093.992188 473.441406 1093.992188 475.359375 L 1093.992188 488.800781 C 1093.992188 490.71875 1093.03125 491.679688 1091.113281 491.679688 L 1048.550781 491.679688 C 1045.136719 491.679688 1042.3125 491.976562 1040.074219 492.558594 C 1037.832031 493.148438 1036.046875 494.109375 1034.714844 495.441406 C 1033.378906 496.777344 1032.445312 498.585938 1031.914062 500.878906 C 1031.378906 503.175781 1031.113281 505.976562 1031.113281 509.28125 L 1031.113281 556.800781 C 1031.113281 559.148438 1029.9375 560.320312 1027.59375 560.320312 L 1011.914062 560.320312 C 1009.457031 560.320312 1008.230469 559.148438 1008.230469 556.800781 L 1008.230469 504.960938 C 1008.230469 499.199219 1008.871094 494.265625 1010.152344 490.160156 C 1011.433594 486.054688 1013.539062 482.695312 1016.472656 480.082031 C 1019.40625 477.46875 1023.296875 475.546875 1028.152344 474.320312 C 1033.003906 473.09375 1039.058594 472.480469 1046.3125 472.480469 Z M 1091.113281 472.480469 " />
            <path d="M 1125.671875 440.320312 C 1128.015625 440.320312 1129.191406 441.496094 1129.191406 443.839844 L 1129.191406 472.480469 L 1189.191406 472.480469 C 1196.335938 472.480469 1202.363281 473.09375 1207.269531 474.320312 C 1212.175781 475.546875 1216.09375 477.46875 1219.03125 480.078125 C 1221.964844 482.695312 1224.070312 486.054688 1225.351562 490.160156 C 1226.628906 494.265625 1227.269531 499.199219 1227.269531 504.960938 L 1227.269531 528 C 1227.269531 533.761719 1226.628906 538.695312 1225.351562 542.800781 C 1224.070312 546.910156 1221.964844 550.265625 1219.03125 552.878906 C 1216.09375 555.496094 1212.175781 557.386719 1207.269531 558.558594 C 1202.363281 559.734375 1196.335938 560.320312 1189.191406 560.320312 L 1144.390625 560.320312 C 1137.136719 560.320312 1131.082031 559.734375 1126.230469 558.558594 C 1121.375 557.386719 1117.484375 555.496094 1114.550781 552.878906 C 1111.617188 550.265625 1109.511719 546.910156 1108.230469 542.800781 C 1106.949219 538.695312 1106.308594 533.761719 1106.308594 528 L 1106.308594 443.839844 C 1106.308594 441.496094 1107.535156 440.320312 1109.992188 440.320312 Z M 1129.191406 491.679688 L 1129.191406 523.519531 C 1129.191406 526.933594 1129.457031 529.761719 1129.992188 532 C 1130.523438 534.242188 1131.457031 536.027344 1132.792969 537.359375 C 1134.121094 538.695312 1135.910156 539.65625 1138.152344 540.242188 C 1140.390625 540.828125 1143.214844 541.121094 1146.628906 541.121094 L 1186.949219 541.121094 C 1190.46875 541.121094 1193.351562 540.828125 1195.589844 540.242188 C 1197.832031 539.65625 1199.617188 538.695312 1200.949219 537.359375 C 1202.28125 536.027344 1203.214844 534.242188 1203.75 532 C 1204.28125 529.761719 1204.550781 526.933594 1204.550781 523.519531 L 1204.550781 509.28125 C 1204.550781 505.976562 1204.28125 503.175781 1203.75 500.878906 C 1203.214844 498.585938 1202.28125 496.777344 1200.949219 495.441406 C 1199.617188 494.105469 1197.832031 493.148438 1195.589844 492.558594 C 1193.351562 491.976562 1190.46875 491.679688 1186.949219 491.679688 Z M 1129.191406 491.679688 " />
            <path d="M 1265.511719 440 C 1267.855469 440 1269.03125 441.175781 1269.03125 443.519531 L 1269.03125 458.71875 C 1269.03125 461.175781 1267.855469 462.402344 1265.511719 462.402344 L 1249.828125 462.402344 C 1247.375 462.402344 1246.148438 461.175781 1246.148438 458.71875 L 1246.148438 443.519531 C 1246.148438 441.175781 1247.375 440 1249.828125 440 Z M 1265.511719 472.480469 C 1267.855469 472.480469 1269.03125 473.707031 1269.03125 476.160156 L 1269.03125 556.800781 C 1269.03125 559.148438 1267.855469 560.320312 1265.511719 560.320312 L 1249.828125 560.320312 C 1247.480469 560.320312 1246.308594 559.148438 1246.308594 556.800781 L 1246.308594 476.160156 C 1246.308594 473.707031 1247.480469 472.480469 1249.828125 472.480469 Z M 1265.511719 472.480469 " />
            <path d="M 1390.628906 472.480469 C 1392.546875 472.480469 1393.507812 473.441406 1393.507812 475.359375 L 1393.507812 488.160156 C 1393.507812 490.082031 1392.546875 491.039062 1390.628906 491.039062 L 1318.46875 491.039062 C 1315.160156 491.039062 1312.867188 491.65625 1311.589844 492.878906 C 1310.308594 494.105469 1309.667969 495.894531 1309.667969 498.242188 L 1309.667969 500.640625 C 1309.667969 502.777344 1310.308594 504.457031 1311.589844 505.679688 C 1312.867188 506.910156 1315.160156 507.519531 1318.46875 507.519531 L 1372.386719 507.519531 C 1381.347656 507.519531 1387.746094 509.386719 1391.589844 513.121094 C 1395.429688 516.855469 1397.347656 522.136719 1397.347656 528.960938 L 1397.347656 537.917969 C 1397.347656 541.441406 1396.921875 544.585938 1396.066406 547.359375 C 1395.214844 550.136719 1393.800781 552.480469 1391.828125 554.402344 C 1389.851562 556.320312 1387.269531 557.789062 1384.066406 558.800781 C 1380.867188 559.816406 1376.921875 560.320312 1372.226562 560.320312 L 1290.308594 560.320312 C 1288.386719 560.320312 1287.429688 559.359375 1287.429688 557.441406 L 1287.429688 544.640625 C 1287.429688 542.71875 1288.386719 541.761719 1290.308594 541.761719 L 1366.148438 541.761719 C 1369.453125 541.761719 1371.773438 541.175781 1373.105469 540 C 1374.441406 538.828125 1375.105469 536.855469 1375.105469 534.082031 L 1375.105469 529.761719 C 1375.105469 527.628906 1374.441406 525.976562 1373.105469 524.800781 C 1371.773438 523.628906 1369.453125 523.039062 1366.148438 523.039062 L 1312.386719 523.039062 C 1303.429688 523.039062 1297.027344 521.199219 1293.1875 517.519531 C 1289.347656 513.839844 1287.429688 508.480469 1287.429688 501.441406 L 1287.429688 494.402344 C 1287.429688 491.09375 1287.851562 488.082031 1288.707031 485.359375 C 1289.5625 482.640625 1290.972656 480.320312 1292.945312 478.402344 C 1294.921875 476.480469 1297.507812 475.015625 1300.707031 474 C 1303.90625 472.988281 1307.851562 472.480469 1312.546875 472.480469 Z M 1390.628906 472.480469 " />
          </svg>
        </div>

        {/* Heading */}
        <div className="login-stagger-2 space-y-1.5 mb-6">
          <h1
            id="loginHeading"
            className="text-[22px] font-semibold tracking-tight text-[var(--text-primary)] leading-tight"
          >
            Welcome back
          </h1>
          <p className="text-[12.5px] text-[var(--text-muted)] leading-relaxed">
            Sign in to BidOrbis to see your clients, deals and day.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="login-stagger-3 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="loginEmail"
              className="block text-[11.5px] font-medium text-[var(--text-secondary)]"
            >
              Email
            </label>
            <input
              id="loginEmail"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errorMsg) setErrorMsg("");
              }}
              placeholder="name@bidorbis.io"
              className="login-input w-full h-10 px-3.5 rounded-[12px] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-all"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="loginPassword"
              className="block text-[11.5px] font-medium text-[var(--text-secondary)]"
            >
              Password <span className="text-[var(--danger)]">*</span>
            </label>
            <div className={`relative ${shakePass ? "login-shake" : ""}`}>
              <input
                ref={passInputRef}
                id="loginPassword"
                type={showPassword ? "text" : "password"}
                required
                aria-required="true"
                aria-invalid={passError}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMsg) setErrorMsg("");
                  if (passError) setPassError(false);
                }}
                className={`login-input w-full h-10 pl-3.5 pr-10 rounded-[12px] text-[13px] text-[var(--text-primary)] transition-all ${
                  passError ? "login-input-error" : ""
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              >
                {showPassword ? (
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
                    <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
                    <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
                    <path d="m2 2 20 20" />
                  </svg>
                ) : (
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Remember me + Forgot password */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none text-[12px] text-[var(--text-secondary)]">
              <button
                type="button"
                role="checkbox"
                aria-checked={rememberMe}
                onClick={() => setRememberMe((v) => !v)}
                className={`w-4 h-4 rounded-[5px] border flex items-center justify-center transition-all duration-200 ${
                  rememberMe
                    ? "bg-[var(--accent)] border-[var(--accent)] text-white shadow-[0_2px_8px_rgba(59,79,228,0.32)]"
                    : "bg-[var(--bg-subcard)] border-[var(--border-glass)] text-transparent"
                }`}
              >
                <svg
                  className="w-3 h-3"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </button>
              <span>Remember me</span>
            </label>

            <button
              type="button"
              onClick={handleForgotPassword}
              className="text-[12px] font-medium text-[var(--accent-text)] hover:underline transition-opacity"
            >
              Forgot password?
            </button>
          </div>

          {errorMsg && (
            <div className="text-[11.5px] text-[var(--danger)] bg-[var(--danger-subtle)] border border-[var(--danger)]/25 rounded-[10px] px-3 py-2">
              {errorMsg}
            </div>
          )}

          {resetNotice && (
            <div className="text-[11.5px] text-[var(--accent-text)] bg-[var(--accent-subtle)] border border-[var(--accent-border)] rounded-[10px] px-3 py-2">
              {resetNotice}
            </div>
          )}

          {/* Primary Sign In CTA */}
          <button
            type="submit"
            disabled={submitting || exiting}
            className="login-submit-btn w-full h-11 mt-1 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[13px] font-semibold flex items-center justify-center gap-2 disabled:opacity-90"
          >
            {submitting || exiting ? (
              <>
                <svg
                  className="w-4 h-4 login-spinner"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="9"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeOpacity="0.28"
                  />
                  <path
                    d="M21 12a9 9 0 0 0-9-9"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </svg>
                <span>Signing in...</span>
              </>
            ) : (
              <span>Sign in</span>
            )}
          </button>
        </form>

        {/* Demo Hint & Current Date Footer */}
        <div className="login-stagger-4 mt-5 pt-4 border-t border-[var(--border-glass-subtle)] text-center space-y-1.5">
          <button
            type="button"
            onClick={handleFillDemo}
            className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors leading-relaxed"
          >
            Demo: <span className="font-medium text-[var(--text-secondary)]">Admin@bidorbis.io</span> or your email · pass:{" "}
            <span className="font-semibold text-[var(--accent-text)]">Admin@123</span>
          </button>
          <div className="text-[10.5px] text-[var(--text-muted)] opacity-80">{todayLabel}</div>
        </div>
      </div>
    </div>
  );
}
