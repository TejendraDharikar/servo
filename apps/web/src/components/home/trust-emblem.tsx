import type { CSSProperties } from "react";
import { BadgeCheck, CircleDollarSign, Flag, Star } from "lucide-react";

const SHIELD = "M50 4 L92 18 V54 C92 82 74 102 50 114 C26 102 8 82 8 54 V18 Z";
const LAYERS = 9;
const BADGES = [BadgeCheck, CircleDollarSign, Star, Flag];

/**
 * A solid shield (the same shape stacked nine deep) that turns from side to side, with a badge for
 * each promise circling it. Decoration: the cards below say the same in words.
 */
export function TrustEmblem() {
  return (
    <div aria-hidden className="trust-emblem">
      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id="trust-face" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#9b78ea" />
            <stop offset="1" stopColor="#5a3a9f" />
          </linearGradient>
        </defs>
      </svg>
      <div className="trust-orbit">
        {BADGES.map((Icon, i) => (
          <span key={i} className="scene-loop trust-arm" style={{ "--at": `${i * 90}deg` } as CSSProperties}>
            <span className="scene-loop trust-badge">
              <Icon className="h-5 w-5" />
            </span>
          </span>
        ))}
      </div>
      <div className="scene-loop trust-shield">
        {Array.from({ length: LAYERS }, (_, i) => {
          const face = i === LAYERS - 1 || i === 0;
          return (
            <svg key={i} viewBox="0 0 100 118" style={{ transform: `translateZ(${(i - (LAYERS - 1) / 2) * 3}px)` }}>
              <path d={SHIELD} fill={face ? "url(#trust-face)" : "#452a85"} />
              {face && (
                <>
                  <path d={SHIELD} fill="none" stroke="#c9b6f2" strokeWidth="3" transform="translate(7 8) scale(0.86)" />
                  <path
                    d="M31 58 L45 72 L71 43"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </>
              )}
            </svg>
          );
        })}
      </div>
    </div>
  );
}
