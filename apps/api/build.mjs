// Production build: bundles the API and the workspace packages it uses (@servo/*)
// into dist/server.mjs. npm packages stay external and are installed in the image.
// Workspace packages ship TypeScript source, which plain Node can't run, so they
// have to be compiled in here rather than loaded at runtime.
import { build } from "esbuild";
import { rm } from "node:fs/promises";

const keepExternal = {
  name: "external-npm-packages",
  setup(b) {
    // Bare imports ("express", "@prisma/client/...") stay external; relative imports
    // and @servo/* workspace packages get bundled.
    b.onResolve({ filter: /^[^./]/ }, (args) => {
      if (args.path.startsWith("@servo/")) return undefined;
      return { path: args.path, external: true };
    });
  },
};

await rm("dist", { recursive: true, force: true });

await build({
  entryPoints: { server: "src/server.ts" },
  outdir: "dist",
  outExtension: { ".js": ".mjs" },
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  sourcemap: true,
  logLevel: "info",
  plugins: [keepExternal],
});
