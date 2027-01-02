import type { CSSProperties, ReactNode } from "react";

/*
 * Simple solids for the little isometric scenes, built from flat elements folded in 3D with CSS.
 * Everything sits on a square board: x runs to the lower right, y to the lower left, z is up, all in
 * pixels. Only the sides the viewer can see are drawn. Styles are in app/scenes.css.
 */

const px = (n: number) => `${n}px`;

interface BoardProps {
  /** The board's side. */
  size: number;
  /** What stands in front of the solids: `Standing` elements. */
  front?: ReactNode;
  children: ReactNode;
}

/** The board, seen from above at an angle, in the middle of its parent. */
export function Board({ size, front, children }: BoardProps) {
  return (
    <div aria-hidden className="iso">
      <div className="iso-board" style={{ width: px(size), height: px(size) }}>
        {children}
      </div>
      {front}
    </div>
  );
}

interface BlockProps {
  x: number;
  y: number;
  z?: number;
  /** Size along x, y and z. */
  w: number;
  d: number;
  h: number;
  /** The colours of the top, left and right sides. */
  top: string;
  left: string;
  right: string;
  radius?: number;
  className?: string;
  style?: CSSProperties;
  /** Drawn on the top side. */
  children?: ReactNode;
  /** Drawn on the left and right sides. On the right one, "across" runs up the wall. */
  onLeft?: ReactNode;
  onRight?: ReactNode;
}

export function Block({ x, y, z = 0, w, d, h, top, left, right, radius, className = "", style, children, onLeft, onRight }: BlockProps) {
  return (
    <div
      className={`iso-solid ${className}`}
      style={{ left: px(x), top: px(y), width: px(w), height: px(d), "--z": px(z), ...style } as CSSProperties}
    >
      <span
        className="iso-left"
        style={{ top: px(d - h), width: px(w), height: px(h), background: left }}
      >
        {onLeft}
      </span>
      <span className="iso-right" style={{ left: px(w), width: px(h), height: px(d), background: right }}>
        {onRight}
      </span>
      <span
        className="iso-top"
        style={{ width: px(w), height: px(d), background: top, borderRadius: radius, transform: `translateZ(${h}px)` }}
      >
        {children}
      </span>
    </div>
  );
}

interface HouseProps {
  x: number;
  y: number;
  /** Size along x and y, wall height and roof height. */
  w: number;
  d: number;
  h: number;
  roof: number;
  wall?: [left: string, right: string];
  tiles?: string;
  className?: string;
  style?: CSSProperties;
}

/** A house with a pitched roof, a door and a window. */
export function SmallHouse({
  x,
  y,
  w,
  d,
  h,
  roof,
  wall = ["#fffaf1", "#eadfd0"],
  tiles = "#7a57c7",
  className = "",
  style,
}: HouseProps) {
  const slope = Math.hypot(d / 2, roof);
  const angle = (Math.atan2(roof, d / 2) * 180) / Math.PI;
  return (
    <div
      className={`iso-solid ${className}`}
      style={{ left: px(x), top: px(y), width: px(w), height: px(d), "--z": "0px", ...style } as CSSProperties}
    >
      <span className="iso-left" style={{ top: px(d - h), width: px(w), height: px(h), background: wall[0] }}>
        <span className="iso-door" />
        <span className="iso-window" />
      </span>
      <span className="iso-right" style={{ left: px(w), width: px(h), height: px(d), background: wall[1] }}>
        <span className="iso-window iso-window-side" />
      </span>
      <span
        className="iso-gable"
        style={{
          left: px(w),
          width: px(roof),
          height: px(d),
          background: wall[1],
          transform: `translateZ(${h}px) rotateY(-90deg)`,
        }}
      />
      <span
        className="iso-slope"
        style={{
          width: px(w),
          height: px(slope),
          background: tiles,
          filter: "brightness(0.78)",
          transformOrigin: "50% 0",
          transform: `translateZ(${h}px) rotateX(${angle}deg)`,
        }}
      />
      <span
        className="iso-slope"
        style={{
          top: px(d - slope),
          width: px(w),
          height: px(slope),
          background: tiles,
          transformOrigin: "50% 100%",
          transform: `translateZ(${h}px) rotateX(${-angle}deg)`,
        }}
      />
    </div>
  );
}

/**
 * Something flat that faces the viewer, e.g. a pin, with its foot at (x, y, z), measured from the
 * middle of the board. Goes in the board's `front`.
 */
export function Standing({
  x,
  y,
  z,
  className = "",
  children,
}: {
  x: number;
  y: number;
  z: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className="iso-standing" style={{ "--x": px(x), "--y": px(y), "--z": px(z) } as CSSProperties}>
      <span className={`iso-standing-inner ${className}`}>{children}</span>
    </span>
  );
}
