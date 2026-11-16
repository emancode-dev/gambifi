// Node resolve hooks so scripts can import the app's TypeScript with "@/..." paths and extensionless imports.
import { existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);

function isFile(u) {
  try {
    return statSync(fileURLToPath(u)).isFile();
  } catch {
    return false;
  }
}

function find(u) {
  for (const ext of ["", ".ts", ".tsx", "/index.ts"]) {
    const cand = new URL(u.href + ext);
    if (existsSync(fileURLToPath(cand)) && isFile(cand)) return cand.href;
  }
  return null;
}

export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) {
    const hit = find(new URL(spec.slice(2), root));
    if (hit) return next(hit, ctx);
  }
  if ((spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL && !/\.[cm]?[jt]sx?$/.test(spec)) {
    const hit = find(new URL(spec, ctx.parentURL));
    if (hit) return next(hit, ctx);
  }
  return next(spec, ctx);
}
