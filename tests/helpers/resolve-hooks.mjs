// Test-only resolver: maps "@/..." to src/, stubs "server-only" and next/server.
const src = new URL("../../src/", import.meta.url);
const stubs = {
  "server-only": "data:text/javascript,export{}",
  "next/server": "data:text/javascript,export const connection=async()=>{}",
};
export async function resolve(specifier, context, next) {
  if (stubs[specifier]) return { url: stubs[specifier], shortCircuit: true };
  if (specifier.startsWith("@/")) {
    const path = specifier.slice(2);
    const file = /\.\w+$/.test(path) ? path : `${path}.ts`;
    return next(new URL(file, src).href, context);
  }
  return next(specifier, context);
}
