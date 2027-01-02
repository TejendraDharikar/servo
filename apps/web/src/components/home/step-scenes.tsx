import { Check, MapPin, Search, Star } from "lucide-react";
import { Block, Board, SmallHouse, Standing } from "@/components/visual/solids";

const LAWN = { top: "#e9f3e4", left: "#cfe0c8", right: "#bdd2b5" };
const ROAD = "#dcd6e8";

/** Step 1: a magnifying glass looks over a few houses, and the one it finds gets a pin. */
export function DiscoverScene() {
  return (
    <Board
      size={170}
      front={
        <>
          <Standing x={48} y={48} z={54} className="scene-loop found-pin">
            <MapPin className="h-9 w-9 fill-amber-400 text-amber-700" strokeWidth={1.6} />
          </Standing>
          <Standing x={0} y={0} z={46} className="scene-loop seeking-lens">
            <Search className="h-16 w-16 text-brand-primary drop-shadow-lg" strokeWidth={2.4} />
          </Standing>
        </>
      }
    >
      <Block x={0} y={0} w={170} d={170} h={10} radius={10} {...LAWN}>
        <span className="absolute inset-y-0 left-[73px] w-6" style={{ background: ROAD }} />
        <span className="absolute inset-x-0 top-[73px] h-6" style={{ background: ROAD }} />
      </Block>
      <div className="iso-layer" style={{ transform: "translateZ(10px)" }}>
        <SmallHouse x={14} y={16} w={46} d={42} h={24} roof={17} tiles="#e0a458" />
        <SmallHouse x={110} y={16} w={46} d={42} h={24} roof={17} tiles="#8b6bd6" />
        <SmallHouse x={14} y={112} w={46} d={42} h={24} roof={17} tiles="#e07a5f" />
        <SmallHouse x={110} y={112} w={46} d={42} h={28} roof={19} tiles="#6041a5" className="found-house" />
      </div>
    </Board>
  );
}

/** Step 2: a calendar of little blocks. One day rises out of it and, unless told otherwise, gets ticked. */
export function BookScene({ ticked = true }: { ticked?: boolean }) {
  const days = Array.from({ length: 16 }, (_, i) => ({ col: i % 4, row: Math.floor(i / 4) }));
  const chosen = 9;
  return (
    <Board
      size={170}
      front={
        ticked && (
          <>
            <Standing x={-20} y={30} z={50} className="scene-loop chosen-tick">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg ring-4 ring-white">
                <Check className="h-6 w-6" strokeWidth={3} />
              </span>
            </Standing>
          </>
        )
      }
    >
      <Block x={0} y={0} w={170} d={170} h={14} radius={10} top="#ffffff" left="#ded3f2" right="#cbbce8">
        <span className="absolute inset-x-0 top-0 h-7 rounded-t-[10px] bg-brand-primary" />
      </Block>
      <div className="iso-layer" style={{ transform: "translateZ(14px)" }}>
        {[34, 126].map((x) => (
          <Block key={x} x={x} y={7} w={10} d={10} h={16} top="#fde68a" left="#e0a458" right="#c88a3d" />
        ))}
        {days.map(({ col, row }, i) =>
          i === chosen ? (
            <Block
              key={i}
              x={13 + col * 37}
              y={40 + row * 31}
              w={31}
              d={25}
              h={12}
              radius={3}
              top="#f6b545"
              left="#dd9430"
              right="#c27d22"
              className="scene-loop chosen-day"
            />
          ) : (
            <Block
              key={i}
              x={13 + col * 37}
              y={40 + row * 31}
              w={31}
              d={25}
              h={6}
              radius={3}
              top={i === 2 || i === 7 || i === 12 ? "#eceaf1" : "#f0e9fc"}
              left="#d5c7ef"
              right="#c4b3e6"
            />
          ),
        )}
      </div>
    </Board>
  );
}

/** Step 3: the van pulls up at the house, the lights come on and, once it's done, the job is ticked off. */
export function DoneScene({ done = true }: { done?: boolean }) {
  return (
    <Board
      size={170}
      front={
        done && (
          <>
            <Standing x={-7} y={-32} z={72} className="scene-loop done-tick">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg ring-4 ring-white">
                <Check className="h-7 w-7" strokeWidth={3} />
              </span>
            </Standing>
            {[0, 1, 2].map((i) => (
              <Standing key={i} x={-7} y={-32} z={72} className={`scene-loop done-star done-star-${i + 1}`}>
                <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
              </Standing>
            ))}
          </>
        )
      }
    >
      <Block x={0} y={0} w={170} d={170} h={10} radius={10} {...LAWN}>
        <span className="absolute inset-x-0 top-[118px] h-9" style={{ background: ROAD }} />
        <span className="absolute inset-x-3 top-[135px] border-t-2 border-dashed border-white" />
      </Block>
      <div className="iso-layer" style={{ transform: "translateZ(10px)" }}>
        <SmallHouse x={34} y={20} w={88} d={66} h={42} roof={30} className="scene-loop done-house" />
        {[10, 138].map((x) => (
          <Block key={x} x={x} y={66} w={16} d={16} h={20} top="#8fc07c" left="#6ea65a" right="#5a9048" radius={4} />
        ))}
        <div className="iso-layer scene-loop arriving-van">
          <Block x={0} y={123} z={4} w={38} d={24} h={26} top="#8f70dd" left="#6041a5" right="#4c2f8e" />
          <Block x={38} y={123} z={4} w={15} d={24} h={17} top="#fde68a" left="#e0a458" right="#cfe3f5" />
          {[7, 36].map((x) => (
            <span key={x} className="iso-wheel" style={{ left: x, top: 147 - 10 }} />
          ))}
        </div>
      </div>
    </Board>
  );
}
