import type { CSSProperties, ReactNode } from "react";
import { Bell, BadgeCheck, Heart, KeyRound, Mail, Paintbrush, Search, Sparkles, Star, UserRound, Wrench } from "lucide-react";
import { Block, Board, Standing } from "./solids";
import { Scene } from "./scene";

/**
 * A frame for one of the small 3D scenes below (or the landing page's step scenes): it's set down in
 * place as it's seen, turns a little under the mouse and stands still while off screen.
 */
export function Diorama({ children, size = "md" }: { children: ReactNode; size?: "sm" | "md" | "lg" }) {
  return (
    <Scene enter="land">
      <div className="diorama group" data-size={size}>
        {children}
      </div>
    </Scene>
  );
}

const SLAB = { top: "#f6f1ff", left: "#d9caf5", right: "#c7b4ec" };

/** A round badge for an icon that stands in front of a scene. */
function Badge({ children, className }: { children: ReactNode; className: string }) {
  return (
    <span className={`flex items-center justify-center rounded-full text-white shadow-lg ring-4 ring-white ${className}`}>
      {children}
    </span>
  );
}

/** Services: tools jump out of an open toolbox. */
export function ToolboxScene() {
  const tools = [
    { Icon: Wrench, x: -29, tone: "bg-brand-primary" },
    { Icon: Sparkles, x: 0, tone: "bg-amber-500" },
    { Icon: Paintbrush, x: 29, tone: "bg-[#d9684c]" },
  ];
  return (
    <Board
      size={170}
      front={tools.map(({ Icon, x, tone }, i) => (
        <Standing key={x} x={x} y={-x} z={56 + (i === 1 ? 14 : 0)} className={`scene-loop tool tool-${i + 1}`}>
          <Badge className={`h-11 w-11 ${tone}`}>
            <Icon className="h-5 w-5" />
          </Badge>
        </Standing>
      ))}
    >
      <Block x={0} y={0} w={170} d={170} h={10} radius={10} {...SLAB} />
      <div className="iso-layer" style={{ transform: "translateZ(10px)" }}>
        <Block x={22} y={46} w={126} d={72} h={44} radius={4} top="#33205f" left="#6f4fc0" right="#4c2f8e"
          onLeft={
            <>
              <span className="absolute inset-x-0 top-0 h-2.5 bg-[#8f70dd]" />
              <span className="absolute top-1.5 left-1/2 h-4 w-5 -translate-x-1/2 rounded-sm bg-amber-400" />
            </>
          }
        />
        {/* The lid, leaning back on its hinge. */}
        <span
          className="iso-flap"
          style={{ left: 22, top: 46 - 52, width: 126, height: 52, background: "#7d5ccd", transformOrigin: "50% 100%", transform: "translateZ(44px) rotateX(-68deg)" }}
        />
        <Block x={34} y={130} w={26} d={26} h={14} radius={3} top="#fde68a" left="#e0a458" right="#c88a3d" />
        <Block x={122} y={132} w={20} d={20} h={22} radius={3} top="#f3b3a2" left="#e07a5f" right="#c4614a" />
      </div>
    </Board>
  );
}

/** Pros: three people on a podium, and the one in front gets the badge. */
export function PodiumScene() {
  const places = [
    { x: 62, h: 62, tone: "bg-brand-primary", i: 1 },
    { x: 10, h: 42, tone: "bg-amber-500", i: 2 },
    { x: 114, h: 28, tone: "bg-[#d9684c]", i: 3 },
  ];
  return (
    <Board
      size={170}
      front={
        <>
          {places.map(({ x, h, tone, i }) => (
            <Standing key={x} x={x + 23 - 85} y={0} z={h + 16} className={`scene-loop pro pro-${i}`}>
              <Badge className={`h-9 w-9 ${tone}`}>
                <UserRound className="h-5 w-5" />
              </Badge>
            </Standing>
          ))}
          <Standing x={12} y={-12} z={108} className="scene-loop pro-badge">
            <BadgeCheck className="h-7 w-7 fill-emerald-600 text-white drop-shadow" />
          </Standing>
          <Standing x={-62} y={74} z={14} className="scene-loop pro-star">
            <Star className="h-6 w-6 fill-amber-400 text-amber-500" />
          </Standing>
        </>
      }
    >
      <Block x={0} y={0} w={170} d={170} h={10} radius={10} {...SLAB} />
      <div className="iso-layer" style={{ transform: "translateZ(10px)" }}>
        {places.map(({ x, h }) => (
          <Block key={x} x={x} y={62} w={46} d={46} h={h} radius={3} top="#e9defc" left="#9b7be4" right="#7a57c7" />
        ))}
      </div>
    </Board>
  );
}

/** Rooms: a furnished room with two walls cut away. Evening comes, the lamp goes on, and there's a key. */
export function RoomScene() {
  return (
    <Board
      size={170}
      front={
        <Standing x={34} y={52} z={34} className="scene-loop room-key">
          <Badge className="h-11 w-11 bg-amber-500">
            <KeyRound className="h-5 w-5" />
          </Badge>
        </Standing>
      }
    >
      <Block x={0} y={0} w={170} d={170} h={8} top="#ecd9bd" left="#d1b48c" right="#bd9e74">
        <span className="absolute top-[62px] left-[26px] h-[86px] w-[70px] rounded-full bg-[#cdbaf1]" />
        <span className="absolute top-[72px] left-[36px] h-[66px] w-[50px] rounded-full bg-[#e9defc]" />
      </Block>
      <div className="iso-layer" style={{ transform: "translateZ(8px)" }}>
        <Block x={0} y={0} w={170} d={6} h={70} top="#fff" left="#f4eeff" right="#d9caf5"
          onLeft={<span className="scene-loop room-window absolute top-3 left-5 h-8 w-11 border-[3px] border-white" />}
        />
        <Block x={0} y={6} w={6} d={164} h={70} top="#fff" left="#d9caf5" right="#e6dbfa"
          onRight={<span className="absolute top-[74px] left-0 h-9 w-[52px] rounded-r-sm bg-[#9a6b45]" />}
        />
        {/* Bed */}
        <Block x={98} y={10} w={64} d={104} h={14} top="#a9794f" left="#8d613c" right="#7a5232" />
        <Block x={101} y={13} z={14} w={58} d={98} h={9} radius={4} top="#ffffff" left="#ece6f7" right="#dcd3ee" />
        <Block x={109} y={17} z={23} w={42} d={20} h={6} radius={5} top="#fbf8ff" left="#e1d7f3" right="#cfc1ea" />
        <Block x={99} y={50} z={17} w={62} d={63} h={8} radius={4} top="#7a57c7" left="#6041a5" right="#4c2f8e" />
        {/* Bedside table and lamp */}
        <Block x={70} y={10} w={22} d={22} h={20} top="#c08f62" left="#a9794f" right="#8d613c" />
        <Block x={79} y={19} z={20} w={4} d={4} h={10} top="#6b4a33" left="#6b4a33" right="#523827" />
        <Block x={73} y={13} z={30} w={16} d={16} h={13} radius={3} top="#fff1c4" left="#ffd97a" right="#f6c04d" className="scene-loop room-lamp" />
        {/* A plant in the corner */}
        <Block x={12} y={146} w={14} d={14} h={12} top="#8a5a3c" left="#e07a5f" right="#c4614a" />
        <Block x={9} y={143} z={12} w={20} d={20} h={22} radius={6} top="#8fc07c" left="#6ea65a" right="#5a9048" />
      </div>
    </Board>
  );
}

/** An open cardboard box, with whatever stands in front of it. */
function CardboardBox({ front }: { front: ReactNode }) {
  const flap = (style: CSSProperties) => <span className="iso-flap" style={{ background: "#e8c79a", ...style }} />;
  return (
    <Board size={170} front={front}>
      <span className="absolute inset-[22px] rounded-full bg-brand-primary/10" />
      <Block x={38} y={38} w={94} d={94} h={56} top="#8f6a42" left="#dcb684" right="#c79d68"
        onLeft={<span className="absolute inset-y-0 left-1/2 w-3 -translate-x-1/2 bg-[#eed7b3]" />}
      />
      {flap({ left: 38, top: 4, width: 94, height: 34, transformOrigin: "50% 100%", transform: "translateZ(56px) rotateX(-58deg)" })}
      {flap({ left: 4, top: 38, width: 34, height: 94, transformOrigin: "100% 50%", transform: "translateZ(56px) rotateY(58deg)", background: "#dcb684" })}
      {flap({ left: 38, top: 132, width: 94, height: 30, transformOrigin: "50% 0", transform: "translateZ(56px) rotateX(-42deg)", background: "#f0d5ad" })}
      {flap({ left: 132, top: 38, width: 30, height: 94, transformOrigin: "0 50%", transform: "translateZ(56px) rotateY(42deg)", background: "#d6ae79" })}
    </Board>
  );
}

/** Nothing here: a magnifying glass looks into an empty box. */
export function EmptyBoxScene() {
  return (
    <CardboardBox
      front={
        <Standing x={6} y={0} z={60} className="scene-loop peeking-lens">
          <Search className="h-16 w-16 text-brand-primary drop-shadow-lg" strokeWidth={2.4} />
        </Standing>
      }
    />
  );
}

/** Saved: hearts float up out of a box. */
export function SavedScene() {
  return (
    <CardboardBox
      front={[-26, 24, 0].map((x, i) => (
        <Standing key={x} x={x} y={-x} z={64} className={`scene-loop heart heart-${i + 1}`}>
          <Heart className={`fill-rose-500 text-rose-600 drop-shadow ${i === 2 ? "h-11 w-11" : "h-7 w-7"}`} />
        </Standing>
      ))}
    />
  );
}

/** Notifications: a letter drops into the post box, its flag goes up and a bell rings. */
export function PostBoxScene() {
  return (
    <Board
      size={170}
      front={
        <>
          <Standing x={0} y={4} z={92} className="scene-loop post-letter">
            <span className="flex h-10 w-14 items-center justify-center rounded-md bg-white text-brand-primary shadow-lg ring-1 ring-brand-lavender-border">
              <Mail className="h-6 w-6" />
            </span>
          </Standing>
          <Standing x={58} y={-10} z={66} className="scene-loop post-bell">
            <Badge className="h-10 w-10 bg-amber-500">
              <Bell className="h-5 w-5" />
            </Badge>
          </Standing>
        </>
      }
    >
      <Block x={0} y={0} w={170} d={170} h={10} radius={10} top="#e9f3e4" left="#cfe0c8" right="#bdd2b5" />
      <div className="iso-layer" style={{ transform: "translateZ(10px)" }}>
        <Block x={74} y={78} w={18} d={18} h={34} top="#8d613c" left="#a9794f" right="#8d613c" />
        <Block x={38} y={58} z={34} w={90} d={58} h={46} radius={4} top="#8b6bd6" left="#6f4fc0" right="#4c2f8e"
          onLeft={<span className="absolute top-3 left-1/2 h-2 w-14 -translate-x-1/2 rounded-full bg-[#1e1240]" />}
        />
        {[16, 138].map((x) => (
          <Block key={x} x={x} y={130} w={18} d={18} h={16} radius={4} top="#8fc07c" left="#6ea65a" right="#5a9048" />
        ))}
      </div>
    </Board>
  );
}
