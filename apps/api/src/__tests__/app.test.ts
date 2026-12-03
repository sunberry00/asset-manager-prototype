import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MarkdownPersistence } from "markdown-persistence";
import { createApp } from "../app";

const server = {
  type: "hardware",
  name: "REDCap Server",
  mainContact: { name: "Server admin" },
  responsible: { name: "Head of IT" },
  supportContact: { name: "IT helpdesk" },
  riskAssessment: "Low"
};

let dir: string;
let app: (request: Request) => Promise<Response>;

function call(method: string, path: string, body?: unknown): Promise<Response> {
  return app(new Request(`http://localhost${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body) }));
}

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "api-"));
  await writeFile(join(dir, "index.html"), "<h1>Atlas</h1>");
  await writeFile(join(dir, "app.js"), "console.log('app')");
  app = createApp(new MarkdownPersistence(join(dir, "data")), { staticDir: dir });
});

afterEach(() => rm(dir, { recursive: true, force: true }));

describe("asset API", () => {
  it("creates, loads, updates and lists assets", async () => {
    const created = await call("POST", "/api/assets", server);
    expect(created.status).toBe(201);
    const { id } = await created.json();
    expect(id).toBe("hardware-redcap-server");

    expect(await (await call("GET", `/api/assets/${id}`)).json()).toMatchObject({ id, relatedIds: [] });
    const updated = await call("PUT", `/api/assets/${id}`, { ...server, riskAssessment: "High", location: "Room 2" });
    expect(await updated.json()).toMatchObject({ id, riskAssessment: "High", location: "Room 2" });
    expect(await (await call("GET", "/api/assets")).json()).toHaveLength(1);
  });

  it("answers 404 for unknown assets and 400 for invalid bodies", async () => {
    expect((await call("GET", "/api/assets/hardware-missing")).status).toBe(404);
    expect((await call("PUT", "/api/assets/hardware-missing", server)).status).toBe(404);
    expect((await call("POST", "/api/assets", { ...server, type: "car" })).status).toBe(400);
    expect((await app(new Request("http://localhost/api/assets", { method: "POST", body: "{" }))).status).toBe(400);
    expect((await call("DELETE", "/api/assets")).status).toBe(405);
  });

  it("rejects assets that Import does not accept, with the errors per field", async () => {
    const missing = await call("POST", "/api/assets", { type: "hardware", name: " " });
    expect(missing.status).toBe(400);
    expect(Object.keys((await missing.json()).errors)).toEqual(["name", "mainContact", "responsible", "supportContact", "riskAssessment"]);

    const lowered = await call("POST", "/api/assets", { ...server, regulatory: { dataProtection: { level: "anonymous" } } });
    expect(lowered.status).toBe(400);
    expect((await lowered.json()).errors).toEqual({
      regulatory: { dataProtection: "A comment is required when Datenschutz differs from Art. 9 Daten" }
    });

    const unknownTier = await call("POST", "/api/assets", { ...server, criticality: "tier-0" });
    expect((await unknownTier.json()).errors).toEqual({ criticality: "Unknown criticality tier: tier-0" });
    const concept = await call("POST", "/api/assets", { ...server, operatingConcept: { link: "javascript:alert(1)" } });
    expect((await concept.json()).errors).toEqual({ operatingConceptLink: "Link must start with http:// or https://" });
    const future = await call("POST", "/api/assets", { ...server, lastReviewed: "2999-01-01" });
    expect((await future.json()).errors).toEqual({ lastReviewed: "Review date lies in the future" });
    const unknownPhase = await call("POST", "/api/assets", { ...server, lifecycle: "retired" });
    expect((await unknownPhase.json()).errors).toEqual({ lifecycle: "Unknown lifecycle phase: retired" });
    const unprotected = await call("POST", "/api/assets", { ...server, protection: { availability: { level: "normal" } } });
    expect((await unprotected.json()).errors).toEqual({
      protection: { availability: "A comment is required when Verfügbarkeit is below sehr hoch" }
    });
    expect(await (await call("GET", "/api/assets")).json()).toEqual([]);
  });
});

describe("web app", () => {
  it("serves files and falls back to index.html, but never outside the directory", async () => {
    expect(await (await call("GET", "/app.js")).text()).toContain("app");
    expect(await (await call("GET", "/query")).text()).toBe("<h1>Atlas</h1>");
    expect(await (await call("GET", "/%2e%2e/%2e%2e/etc/passwd")).text()).toBe("<h1>Atlas</h1>");
    expect((await call("GET", "/api/unknown")).status).toBe(404);
  });
});
