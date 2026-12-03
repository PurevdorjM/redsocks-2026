import { cp, mkdir, readFile, writeFile, access } from "node:fs/promises";
import { basename, resolve, join, relative } from "node:path";

const root = process.cwd();
const buildId = (await readFile(join(root, ".next/BUILD_ID"), "utf8")).trim();
if (!/^[a-zA-Z0-9_-]+$/.test(buildId)) throw new Error("Invalid build ID");
const destination = resolve(root, ".release", buildId);
if (relative(resolve(root, ".release"), destination) !== buildId) throw new Error("Release must stay inside workspace");
try { await access(destination); throw new Error("Release already exists; build again for a new release"); }
catch (error) { if (error.code !== "ENOENT") throw error; }
await mkdir(destination, { recursive: true });
const filter = source => !basename(source).startsWith(".env") && basename(source) !== ".git";
await cp(join(root, ".next/standalone"), destination, { recursive: true, filter, dereference: true });
await cp(join(root, ".next/static"), join(destination, ".next/static"), { recursive: true });
await cp(join(root, "public"), join(destination, "public"), { recursive: true });
await writeFile(join(destination, "RELEASE.txt"), `Red Socks invitation\nBuild: ${buildId}\nBuild platform: ${process.platform}/${process.arch}\nStart: node server.js\nSet HOSTNAME=0.0.0.0, PORT in hosting environment. Set SITE_URL before building.\nRebuild on the target OS for native dependencies such as sharp.\nRSVP remains disabled until Google Sheets configuration is supplied.\nNo credentials or raw project-docs artwork are included.\n`, "utf8");
console.log(`Release prepared: ${destination}`);
