import { MarkdownPersistence } from "markdown-persistence";
import { createApp } from "./app";
import { seedIfEmpty } from "./seed";

const port = Number(process.env.PORT ?? 3000);
const dataDir = process.env.DATA_DIR ?? "data";
const staticDir = process.env.STATIC_DIR;

const persistence = new MarkdownPersistence(dataDir);
const seeded = await seedIfEmpty(persistence);
if (seeded) console.log(`Loaded ${seeded} seed assets into the empty ${dataDir}`);

const server = Bun.serve({ port, fetch: createApp(persistence, { staticDir }) });

console.log(`Listening on ${server.url}, data in ${dataDir}${staticDir ? `, web app from ${staticDir}` : ""}`);
