import { MarkdownPersistence } from "markdown-persistence";
import { createApp } from "./app";

const port = Number(process.env.PORT ?? 3000);
const dataDir = process.env.DATA_DIR ?? "data";
const staticDir = process.env.STATIC_DIR;

const server = Bun.serve({ port, fetch: createApp(new MarkdownPersistence(dataDir), { staticDir }) });

console.log(`Listening on ${server.url}, data in ${dataDir}${staticDir ? `, web app from ${staticDir}` : ""}`);
