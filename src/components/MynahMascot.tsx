import type { CSSProperties, ReactElement } from "react";

export type MynahMood = "idle" | "happy" | "celebrate" | "thinking" | "listening";
export type MynahSize = "sm" | "md" | "lg";

export interface MynahMascotProps {
  mood?: MynahMood;
  size?: MynahSize;
  className?: string;
}

const SIZE_CLASS: Record<MynahSize, string> = {
  sm: "h-12 w-12",
  md: "h-24 w-24",
  lg: "h-40 w-40",
};

const MOOD_ANIM: Record<MynahMood, string> = {
  idle: "",
  happy: "mynah-anim mynah-hop",
  celebrate: "mynah-anim animate-bounce",
  thinking: "mynah-anim mynah-sway",
  listening: "mynah-anim mynah-listen",
};

// Theme-aware fills: the feather colours lighten in .dark / .superdark so the bird never vanishes into a dark card.
const CHARCOAL = "#0f172a";
const INK_FILL: CSSProperties = { fill: "var(--mynah-ink, #0f172a)" };
const TEAL_FILL: CSSProperties = { fill: "var(--mynah-teal, #115e59)" };
const TEAL_STROKE: CSSProperties = { stroke: "var(--mynah-teal, #115e59)" };
const GOLD = "#facc15";
const SAFFRON = "#f97316";

const MYNAH_CSS = `
@keyframes mynah-flutter-l { 0%,100% { transform: rotate(0deg); } 50% { transform: rotate(16deg); } }
@keyframes mynah-flutter-r { 0%,100% { transform: rotate(0deg); } 50% { transform: rotate(-16deg); } }
@keyframes mynah-hop { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-6%); } }
@keyframes mynah-sway { 0%,100% { transform: rotate(-2deg); } 50% { transform: rotate(2deg); } }
@keyframes mynah-listen { 0%,100% { transform: scale(1); } 50% { transform: scale(1.04); } }
@keyframes mynah-wave { 0%,100% { opacity: 0.25; } 50% { opacity: 1; } }
.mynah-wing-l { animation: mynah-flutter-l 0.45s ease-in-out infinite; }
.mynah-wing-r { animation: mynah-flutter-r 0.45s ease-in-out infinite; }
.mynah-hop { animation: mynah-hop 0.9s ease-in-out infinite; }
.mynah-sway { animation: mynah-sway 2.4s ease-in-out infinite; }
.mynah-listen { animation: mynah-listen 1.2s ease-in-out infinite; }
.mynah-wave { animation: mynah-wave 1s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .mynah-anim, .mynah-wing-l, .mynah-wing-r, .mynah-wave { animation: none !important; }
}
`;

const LEFT_WING_STYLE: CSSProperties = { transformOrigin: "34px 70px" };
const RIGHT_WING_STYLE: CSSProperties = { transformOrigin: "86px 70px" };

const STAR_PATH = "M0 -6 L1.8 -1.8 L6 0 L1.8 1.8 L0 6 L-1.8 1.8 L-6 0 L-1.8 -1.8 Z";

export function MynahMascot({ mood = "idle", size = "md", className }: MynahMascotProps): ReactElement {
  const joyful = mood === "happy" || mood === "celebrate";
  const thinking = mood === "thinking";
  const listening = mood === "listening";
  const celebrating = mood === "celebrate";

  const headStyle: CSSProperties = {
    transformOrigin: "60px 62px",
    transform: thinking ? "rotate(-10deg)" : listening ? "rotate(9deg)" : "rotate(0deg)",
    transition: "transform 400ms ease",
  };

  const wrapperClass = [SIZE_CLASS[size], "inline-block shrink-0", MOOD_ANIM[mood], className ?? ""]
    .filter((part) => part.length > 0)
    .join(" ");

  const pupilLeft = thinking ? { cx: 50, cy: 41.5 } : { cx: 49, cy: 45 };
  const pupilRight = thinking ? { cx: 74, cy: 41.5 } : { cx: 73, cy: 45 };
  const pupilR = listening ? 4 : 3.2;

  return (
    <div className={wrapperClass}>
      <style>{MYNAH_CSS}</style>
      <svg
        viewBox="0 0 120 130"
        className="h-full w-full overflow-visible"
        role="img"
        aria-label={listening ? "MynahWise mynah bird mascot, listening" : "MynahWise mynah bird mascot"}
      >
        {/* Tail */}
        <path d="M48 100 L40 124 L60 113 L80 124 L72 100 Z" style={INK_FILL} />

        {/* Feet */}
        <g stroke={SAFFRON} strokeWidth="3" strokeLinecap="round" fill="none">
          <path d="M50 106 L50 119 M45 120 L50 119 L55 120" />
          <path d="M70 106 L70 119 M65 120 L70 119 L75 120" />
        </g>

        {/* Body */}
        <ellipse cx="60" cy="82" rx="30" ry="28" style={TEAL_FILL} />
        <ellipse cx="60" cy="90" rx="18" ry="17" fill="#14827a" opacity="0.65" />
        <ellipse cx="45" cy="72" rx="5" ry="10" fill="#ffffff" opacity="0.14" transform="rotate(12 45 72)" />

        {/* Wings */}
        <g className={joyful ? "mynah-anim mynah-wing-l" : ""} style={LEFT_WING_STYLE}>
          <path d="M34 70 C20 78 22 100 40 104 C44 92 44 80 34 70 Z" style={INK_FILL} />
          <path d="M33 76 C27 84 28 94 36 99" style={TEAL_STROKE} strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
        <g className={joyful ? "mynah-anim mynah-wing-r" : ""} style={RIGHT_WING_STYLE}>
          <path d="M86 70 C100 78 98 100 80 104 C76 92 76 80 86 70 Z" style={INK_FILL} />
          <path d="M87 76 C93 84 92 94 84 99" style={TEAL_STROKE} strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>

        {/* Head */}
        <g style={headStyle}>
          {/* Crest tuft */}
          <path d="M50 26 Q60 14 70 26 Q60 22 50 26 Z" style={TEAL_FILL} />
          {/* Head base */}
          <circle cx="60" cy="46" r="25" style={INK_FILL} />
          <ellipse cx="60" cy="30" rx="14" ry="6.5" style={TEAL_FILL} opacity="0.75" />

          {/* Golden wattles */}
          <path d="M43 40 C32 42 30 56 40 64 C44 58 47 52 47 46 Z" fill={GOLD} />
          <path d="M77 40 C88 42 90 56 80 64 C76 58 73 52 73 46 Z" fill={GOLD} />

          {/* Eyes */}
          {joyful ? (
            <g stroke="#ffffff" strokeWidth="3" strokeLinecap="round" fill="none">
              <path d="M42 47 Q48 38 54 47" />
              <path d="M66 47 Q72 38 78 47" />
            </g>
          ) : (
            <g>
              <circle cx="48" cy="44" r="6.5" fill="#ffffff" />
              <circle cx="72" cy="44" r="6.5" fill="#ffffff" />
              <circle cx={pupilLeft.cx} cy={pupilLeft.cy} r={pupilR} fill={CHARCOAL} />
              <circle cx={pupilRight.cx} cy={pupilRight.cy} r={pupilR} fill={CHARCOAL} />
              <circle cx={pupilLeft.cx + 1.2} cy={pupilLeft.cy - 1.2} r="1" fill="#ffffff" />
              <circle cx={pupilRight.cx + 1.2} cy={pupilRight.cy - 1.2} r="1" fill="#ffffff" />
            </g>
          )}

          {/* Curious raised brow */}
          {thinking && (
            <path d="M66 34 Q72 30 78 34" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" fill="none" />
          )}

          {/* Beak */}
          <path d="M51 52 Q60 48 69 52 Q66 64 60 68 Q54 64 51 52 Z" fill={SAFFRON} />
          <path d="M55 54 Q60 52 65 54" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.5" strokeLinecap="round" fill="none" />
          <circle cx="56" cy="55.5" r="1" fill="#c2410c" />
          <circle cx="64" cy="55.5" r="1" fill="#c2410c" />
          {joyful ? (
            <g>
              <path d="M54.5 60 Q60 69 65.5 60 Z" fill="#7c2d12" />
              <path d="M55 64 Q60 70 65 64 Q60 67 55 64 Z" fill="#fb923c" />
            </g>
          ) : listening ? (
            <ellipse cx="60" cy="61.5" rx="3.2" ry="2.6" fill="#7c2d12" />
          ) : (
            <path d="M54 60 Q60 63 66 60" stroke="#c2410c" strokeWidth="1.5" strokeLinecap="round" fill="none" />
          )}
        </g>

        {/* Listening: sound waves arriving at the ear */}
        {listening && (
          <g fill="none" strokeLinecap="round" strokeWidth="3" style={TEAL_STROKE}>
            <path className="mynah-wave" d="M24 38 Q17 48 24 58" />
            <path className="mynah-wave" d="M15 32 Q5 48 15 64" style={{ ...TEAL_STROKE, animationDelay: "0.25s" }} />
            <path className="mynah-wave" d="M96 38 Q103 48 96 58" style={{ ...TEAL_STROKE, animationDelay: "0.5s" }} />
          </g>
        )}

        {/* Thinking bubbles */}
        {thinking && (
          <g className="animate-pulse">
            <circle cx="90" cy="20" r="2" style={TEAL_FILL} opacity="0.5" />
            <circle cx="98" cy="12" r="3" style={TEAL_FILL} opacity="0.65" />
            <text x="104" y="10" fontSize="14" fontWeight="800" style={TEAL_FILL}>
              ?
            </text>
          </g>
        )}

        {/* Celebration sparkles */}
        {celebrating && (
          <g fill={GOLD}>
            <g transform="translate(14 24)">
              <path className="animate-pulse" d={STAR_PATH} />
            </g>
            <g transform="translate(106 28)">
              <path className="animate-pulse" d={STAR_PATH} style={{ animationDelay: "0.3s" }} />
            </g>
            <g transform="translate(102 94)">
              <path className="animate-pulse" d={STAR_PATH} style={{ animationDelay: "0.6s" }} />
            </g>
            <g transform="translate(16 98)">
              <path className="animate-pulse" d={STAR_PATH} style={{ animationDelay: "0.9s" }} />
            </g>
          </g>
        )}
      </svg>
    </div>
  );
}

export interface MynahBrandProps {
  className?: string;
}

export function MynahBrand({ className }: MynahBrandProps): ReactElement {
  const wrapperClass = ["flex items-center gap-2.5", className ?? ""]
    .filter((part) => part.length > 0)
    .join(" ");

  return (
    <div className={wrapperClass}>
      <MynahMascot size="sm" mood="idle" />
      <div className="leading-none">
        <div className="text-xl font-extrabold tracking-tight text-teal-800 dark:text-teal-300">MynahWise</div>
        <div className="mt-1 text-[10px] font-medium uppercase tracking-widest text-teal-700/60 dark:text-teal-300/60">
          AI Language Companion
        </div>
      </div>
    </div>
  );
}
