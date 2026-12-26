"use client";

import { useRef } from "react";
import { useShaderCanvas } from "./use-shader-canvas";

/**
 * A glossy 3D orb that slowly morphs and turns towards the mouse: a ray-marched sphere with a
 * rippling surface, lit in the brand's purple and amber with a soft rainbow sheen at its edges.
 * Transparent around it, so it floats over whatever is behind.
 */
const FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

float shape(vec3 p) {
  p.xz *= rot(uTime * 0.25 + uMouse.x * 0.9);
  p.yz *= rot(uTime * 0.17 - uMouse.y * 0.7);
  float d = length(p) - 1.0;
  d += 0.11 * sin(3.1 * p.x + uTime * 1.2) * sin(2.9 * p.y + uTime * 0.9) * sin(3.3 * p.z + uTime * 1.1);
  return d * 0.75;
}

vec3 normalAt(vec3 p) {
  vec2 e = vec2(0.0015, 0.0);
  return normalize(vec3(
    shape(p + e.xyy) - shape(p - e.xyy),
    shape(p + e.yxy) - shape(p - e.yxy),
    shape(p + e.yyx) - shape(p - e.yyx)));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  vec3 ro = vec3(0.0, 0.0, 3.4);
  vec3 rd = normalize(vec3(uv, -1.55));
  float t = 0.0;
  float hit = 0.0;
  for (int i = 0; i < 72; i++) {
    float d = shape(ro + rd * t);
    if (d < 0.001) { hit = 1.0; break; }
    t += d;
    if (t > 7.0) break;
  }
  if (hit < 0.5) { gl_FragColor = vec4(0.0); return; }

  vec3 p = ro + rd * t;
  vec3 n = normalAt(p);
  vec3 l = normalize(vec3(-0.5, 0.75, 0.65));
  float diffuse = max(dot(n, l), 0.0);
  float spec = pow(max(dot(reflect(-l, n), -rd), 0.0), 48.0);
  float rim = pow(1.0 - max(dot(n, -rd), 0.0), 2.4);

  vec3 deep = vec3(0.30, 0.18, 0.58);
  vec3 violet = vec3(0.62, 0.40, 0.98);
  vec3 amber = vec3(1.0, 0.76, 0.52);
  vec3 col = mix(deep, violet, n.y * 0.5 + 0.5);
  col = mix(col, amber, smoothstep(0.35, 1.0, -n.x * 0.6 - n.y * 0.4) * 0.7);
  col *= 0.45 + 0.75 * diffuse;
  vec3 sheen = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + rim * 0.9 + n.y * 0.25 + uTime * 0.04));
  col += sheen * rim * 0.75;
  col += vec3(1.0) * spec * 0.9;
  gl_FragColor = vec4(col, 1.0);
}
`;

export function Orb({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Drawn at more than the screen's resolution: the extra pixels smooth the orb's edge.
  useShaderCanvas(canvasRef, { fragment: FRAGMENT, quality: 1.5, transparent: true });

  return (
    <div className={`relative ${className}`}>
      {/* Where WebGL isn't available: a soft sphere in CSS. */}
      <div
        aria-hidden
        className="absolute inset-[12%] rounded-full bg-[radial-gradient(circle_at_35%_30%,#f5d0fe,#9b6cf2_35%,#4c2f8e_70%)] opacity-60 blur-[2px]"
      />
      <canvas
        ref={canvasRef}
        aria-hidden
        style={{ opacity: 0 }}
        className="pointer-events-none relative block h-full w-full transition-opacity duration-700"
      />
    </div>
  );
}
