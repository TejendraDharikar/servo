"use client";

import { useEffect, useRef } from "react";

/**
 * Flowing 3D "silk": a shaded noise surface drawn with WebGL, in the brand's colours. No
 * library; one small shader.
 *
 * Cheap by design: drawn at a fraction of the screen's resolution (it's soft anyway), paused
 * while off screen or in a background tab, one still frame when the visitor asks for less motion,
 * and nothing at all (the CSS behind it shows) where WebGL isn't available.
 */

type Palette = {
  base: string;
  a: string;
  b: string;
  c: string;
  light: string;
  /** How strongly the folds are lit: lower is calmer. */
  shine: number;
};

const PALETTES = {
  /** Pale, for behind dark text. */
  light: { base: "#FBF9F6", a: "#E6DAFA", b: "#FCE3C4", c: "#F8D3DE", light: "#FFFFFF", shine: 0.6 },
  /** Deep purple with bright folds, for behind white text. */
  dark: { base: "#1E1240", a: "#5B3BA8", b: "#A855F7", c: "#E07A5F", light: "#F5D0FE", shine: 1 },
} satisfies Record<string, Palette>;

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAGMENT = `
precision mediump float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
uniform vec3 uBase, uA, uB, uC, uLight;
uniform float uShine;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}
// Height of the silk at p; w gets the warp, for colouring.
float silk(vec2 p, out vec2 w) {
  float t = uTime * 0.06;
  vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
  w = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + t * 0.8 + uMouse * 0.35), fbm(p + 3.0 * q + vec2(8.3, 2.8) - uMouse * 0.25));
  return fbm(p + 2.6 * w);
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  // Sized by the longer side, so a wide, short banner gets broad folds, not busy ones.
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / max(uRes.x, uRes.y) * 2.2;
  vec2 w, w2;
  float h = silk(p, w);
  float e = 0.02;
  float hx = silk(p + vec2(e, 0.0), w2);
  float hy = silk(p + vec2(0.0, e), w2);
  // The surface's slope gives it a normal, and light makes the folds look 3D.
  vec3 n = normalize(vec3((h - hx) * 3.0, (h - hy) * 3.0, e * 1.2));
  vec3 l = normalize(vec3(-0.45 + uMouse.x * 0.3, 0.55 + uMouse.y * 0.3, 0.7));
  float diffuse = clamp(dot(n, l), 0.0, 1.0);
  float spec = pow(max(dot(reflect(-l, n), vec3(0.0, 0.0, 1.0)), 0.0), 18.0);

  vec3 col = mix(uBase, uA, smoothstep(0.25, 0.75, h));
  col = mix(col, uB, smoothstep(0.45, 0.85, w.x) * 0.85);
  col = mix(col, uC, smoothstep(0.5, 0.9, w.y) * 0.6);
  col *= 1.0 - 0.18 * uShine + 0.3 * uShine * diffuse;
  col = mix(col, uLight, spec * 0.55 * uShine);
  gl_FragColor = vec4(col, 1.0);
}
`;

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

interface AuroraProps {
  variant?: keyof typeof PALETTES;
  className?: string;
  /** Fraction of the screen's resolution to draw at. */
  quality?: number;
}

export function Aurora({ variant = "light", className = "", quality = 0.5 }: AuroraProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) return;

    const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram();
    if (!vs || !fs || !program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    // One triangle that covers the screen.
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const uRes = uniform("uRes");
    const uTime = uniform("uTime");
    const uMouse = uniform("uMouse");
    const palette: Palette = PALETTES[variant];
    gl.uniform3fv(uniform("uBase"), rgb(palette.base));
    gl.uniform3fv(uniform("uA"), rgb(palette.a));
    gl.uniform3fv(uniform("uB"), rgb(palette.b));
    gl.uniform3fv(uniform("uC"), rgb(palette.c));
    gl.uniform3fv(uniform("uLight"), rgb(palette.light));
    gl.uniform1f(uniform("uShine"), palette.shine);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    let visible = true;
    let frame = 0;
    // A random start, so each page's silk is folded differently.
    const start = performance.now() - Math.random() * 60_000;

    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2) * quality;
      const width = Math.max(1, Math.round(canvas.clientWidth * scale));
      const height = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
    };

    const draw = (now: number) => {
      resize();
      mouse.x += (mouse.tx - mouse.x) * 0.04;
      mouse.y += (mouse.ty - mouse.y) * 0.04;
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, (now - start) / 1000);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const loop = (now: number) => {
      frame = 0;
      draw(now);
      if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(loop);
    };
    const play = () => {
      if (!frame) frame = requestAnimationFrame(loop);
    };

    draw(performance.now());
    // Fade in over the CSS fallback once there's a picture.
    canvas.style.opacity = "1";
    play();

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) play();
    });
    observer.observe(canvas);
    const onVisibility = () => !document.hidden && play();
    const onMove = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      mouse.tx = ((event.clientX - box.left) / box.width - 0.5) * 2;
      mouse.ty = -((event.clientY - box.top) / box.height - 0.5) * 2;
    };
    const onResize = () => reduced.matches && draw(performance.now());
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", onResize);
    reduced.addEventListener("change", play);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
      reduced.removeEventListener("change", play);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [variant, quality]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      style={{ opacity: 0 }}
      className={`pointer-events-none block h-full w-full transition-opacity duration-1000 ${className}`}
    />
  );
}
