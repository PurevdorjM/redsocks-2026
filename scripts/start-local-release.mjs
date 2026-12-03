// Local-only preview: load secrets from the workspace, never copy them into a release.
import nextEnv from "@next/env";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
nextEnv.loadEnvConfig(root, true, { info() {}, error() {} });
const buildId = (await readFile(resolve(root, ".next/BUILD_ID"), "utf8")).trim();
if (!/^[A-Za-z0-9_-]+$/.test(buildId)) throw new Error("Invalid build ID");
const port = process.argv[2] ?? "3110";
if (!/^\d{4,5}$/.test(port) || Number(port) > 65535) throw new Error("Invalid preview port");
process.env.PORT = port;
process.env.HOSTNAME = "127.0.0.1";
await import(pathToFileURL(resolve(root, ".release", buildId, "server.js")).href);
