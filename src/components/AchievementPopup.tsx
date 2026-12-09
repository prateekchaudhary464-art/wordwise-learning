import { useEffect, useId, useRef } from "react";
import type { ReactElement } from "react";
import { MynahMascot } from "./MynahMascot";

export interface AchievementPopupProps {
  open: boolean;
  title: string;
  subtitle: string;
  badge?: string;
  variant?: "corner" | "modal";
  onClose: () => void;
}

const AUTO_DISMISS_MS = 2500;

interface ConfettiDot {
  left: number;
  delay: number;
  duration: number;
  size: number;
  color: string;
}

const CONFETTI: ConfettiDot[] = [
  { left: 6, delay: 0.0, duration: 3.2, size: 8, color: "bg-yellow-400" },
  { left: 14, delay: 0.6, duration: 3.8, size: 6, color: "bg-orange-500" },
  { left: 22, delay: 0.2, duration: 3.0, size: 10, color: "bg-teal-500" },
  { left: 30, delay: 1.1, duration: 3.6, size: 7, color: "bg-rose-400" },
  { left: 38, delay: 0.4, duration: 3.4, size: 9, color: "bg-sky-400" },
  { left: 46, delay: 1.4, duration: 3.9, size: 6, color: "bg-yellow-400" },
  { left: 54, delay: 0.8, duration: 3.1, size: 8, color: "bg-teal-500" },
  { left: 62, delay: 0.1, duration: 3.7, size: 10, color: "bg-orange-500" },
  { left: 70, delay: 1.2, duration: 3.3, size: 7, color: "bg-rose-400" },
  { left: 78, delay: 0.5, duration: 3.9, size: 9, color: "bg-yellow-400" },
  { left: 86, delay: 0.9, duration: 3.2, size: 6, color: "bg-sky-400" },
  { left: 94, delay: 0.3, duration: 3.6, size: 8, color: "bg-teal-500" },
  { left: 10, delay: 1.6, duration: 3.5, size: 7, color: "bg-sky-400" },
  { left: 34, delay: 1.8, duration: 3.1, size: 9, color: "bg-orange-500" },
  { left: 58, delay: 1.7, duration: 3.8, size: 6, color: "bg-rose-400" },
  { left: 82, delay: 1.5, duration: 3.4, size: 10, color: "bg-teal-500" },
];

const POPUP_CSS = `
@keyframes mynah-pop-in {
  0% { opacity: 0; transform: translateY(16px) scale(0.85); }
  70% { opacity: 1; transform: translateY(-2px) scale(1.03); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes mynah-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes mynah-confetti {
  0% { transform: translateY(-20px) rotate(0deg); opacity: 0; }
  10% { opacity: 1; }
  100% { transform: translateY(420px) rotate(360deg); opacity: 0; }
}
@keyframes mynah-glow {
  0%,100% { box-shadow: 0 0 10px rgba(250,204,21,0.55), 0 0 22px rgba(250,204,21,0.35); }
  50% { box-shadow: 0 0 18px rgba(250,204,21,0.95), 0 0 38px rgba(250,204,21,0.6); }
}
@keyframes mynah-shrink { from { transform: scaleX(1); } to { transform: scaleX(0); } }
.mynah-pop-in { animation: mynah-pop-in 0.4s ease-out both; }
.mynah-fade-in { animation: mynah-fade-in 0.25s ease-out both; }
.mynah-confetti { animation-name: mynah-confetti; animation-timing-function: linear; animation-iteration-count: infinite; }
.mynah-glow { animation: mynah-glow 1.8s ease-in-out infinite; }
.mynah-shrink { transform-origin: left center; animation: mynah-shrink ${AUTO_DISMISS_MS}ms linear forwards; }
@media (prefers-reduced-motion: reduce) {
  .mynah-pop-in, .mynah-fade-in, .mynah-confetti, .mynah-glow, .mynah-shrink { animation: none !important; }
}
`;

export function AchievementPopup({
  open,
  title,
  subtitle,
  badge,
  variant = "corner",
  onClose,
}: AchievementPopupProps): ReactElement | null {
  const titleId = useId();
  const onCloseRef = useRef<() => void>(onClose);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Corner variant: auto-dismiss after 2.5s.
  useEffect(() => {
    if (open && variant === "corner") {
      const id = window.setTimeout(() => {
        onCloseRef.current();
      }, AUTO_DISMISS_MS);
      return () => {
        window.clearTimeout(id);
      };
    }
    return undefined;
  }, [open, variant, title, subtitle]);

  // Modal variant: focus the button and close on Escape.
  useEffect(() => {
    if (open && variant === "modal") {
      buttonRef.current?.focus();
      const onKey = (event: KeyboardEvent): void => {
        if (event.key === "Escape") {
          onCloseRef.current();
        }
      };
      window.addEventListener("keydown", onKey);
      return () => {
        window.removeEventListener("keydown", onKey);
      };
    }
    return undefined;
  }, [open, variant]);

  if (!open) return null;

  if (variant === "modal") {
    return (
      <div
        className="mynah-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            onClose();
          }
        }}
      >
        <style>{POPUP_CSS}</style>
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="mynah-pop-in relative w-full max-w-sm overflow-hidden rounded-3xl bg-gradient-to-b from-amber-50 to-teal-50 p-6 text-center shadow-2xl"
        >
          {/* Floating confetti dots */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {CONFETTI.map((dot, index) => (
              <span
                key={`${dot.left}-${index}`}
                className={`mynah-confetti absolute top-0 rounded-full ${dot.color}`}
                style={{
                  left: `${dot.left}%`,
                  width: dot.size,
                  height: dot.size,
                  animationDelay: `${dot.delay}s`,
                  animationDuration: `${dot.duration}s`,
                }}
              />
            ))}
          </div>

          <div className="relative flex flex-col items-center">
            <div className="relative">
              <div className="absolute inset-0 -z-0 scale-90 rounded-full bg-yellow-300/50 blur-2xl" aria-hidden="true" />
              <MynahMascot mood="celebrate" size="lg" className="relative" />
            </div>

            {badge && (
              <span className="mynah-glow mt-3 inline-flex items-center gap-1.5 rounded-full bg-yellow-300 px-4 py-1.5 text-sm font-extrabold text-teal-900">
                {badge}
              </span>
            )}

            <h2 id={titleId} className="mt-3 text-2xl font-extrabold text-teal-900">
              {title}
            </h2>
            <p className="mt-1 text-sm text-teal-800/70">{subtitle}</p>

            <button
              ref={buttonRef}
              type="button"
              onClick={onClose}
              className="mt-6 w-full rounded-2xl border-b-4 border-teal-800 bg-teal-600 px-6 py-3 text-lg font-extrabold text-white transition-all hover:bg-teal-500 active:border-b-0 active:translate-y-1"
            >
              Keep Going!
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Corner variant: Duolingo-style speech bubble.
  return (
    <div
      role="status"
      aria-live="polite"
      className="mynah-pop-in fixed bottom-4 right-4 z-50 flex items-end gap-1"
    >
      <style>{POPUP_CSS}</style>
      <MynahMascot mood="happy" size="md" />
      <div className="relative max-w-[14rem] overflow-hidden rounded-2xl border-2 border-teal-700/20 bg-white px-4 py-3 pr-8 shadow-xl">
        <span
          className="absolute -left-[9px] bottom-6 hidden"
          aria-hidden="true"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-1.5 top-1.5 rounded-full p-1 text-teal-800/50 transition-colors hover:bg-teal-50 hover:text-teal-800"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        {badge && (
          <span className="mb-1 inline-block rounded-full bg-yellow-300 px-2 py-0.5 text-[11px] font-extrabold text-teal-900">
            {badge}
          </span>
        )}
        <p className="text-base font-extrabold leading-tight text-teal-900">{title}</p>
        <p className="mt-0.5 text-xs text-teal-800/70">{subtitle}</p>
        <div className="mynah-shrink absolute bottom-0 left-0 h-1 w-full bg-teal-500/70" aria-hidden="true" />
      </div>
      {/* Speech-bubble tail pointing at the mascot */}
      <div
        className="absolute bottom-6 left-[5.35rem] h-3 w-3 rotate-45 border-b-2 border-l-2 border-teal-700/20 bg-white"
        aria-hidden="true"
      />
    </div>
  );
}
