import { resolve, sep } from "node:path";
import { ASSET_TYPES, AssetNotFoundError, createImport, ValidationError, type Asset, type NewAsset, type Persistence } from "core";

export interface AppOptions {
  /** Directory of the built web app. Without it the server only answers /api requests. */
  staticDir?: string;
}

class BadRequest extends Error {}

const ASSET_PATH = /^\/api\/assets\/([^/]+)$/;

/** Builds the fetch handler of the server: a JSON API over Persistence, plus the web app in production. */
export function createApp(persistence: Persistence, options: AppOptions = {}): (request: Request) => Promise<Response> {
  // Writes go through Import, so the API enforces the same rules as the Form Importer.
  const importer = createImport(persistence);
  return async (request) => {
    const { pathname } = new URL(request.url);
    try {
      if (pathname === "/api/assets") {
        if (request.method === "GET") return Response.json(await persistence.list());
        if (request.method === "POST") return Response.json(await importer.create(await readAsset(request)), { status: 201 });
        return methodNotAllowed("GET, POST");
      }
      const match = ASSET_PATH.exec(pathname);
      if (match) {
        const id = decodeURIComponent(match[1]!);
        if (request.method === "GET") {
          const asset = await persistence.load(id);
          return asset ? Response.json(asset) : notFound();
        }
        if (request.method === "PUT") return Response.json(await importer.update({ ...(await readAsset(request)), id } as Asset));
        return methodNotAllowed("GET, PUT");
      }
      if (pathname.startsWith("/api/")) return notFound();
      return options.staticDir && request.method === "GET" ? await serveStatic(options.staticDir, pathname) : notFound();
    } catch (error) {
      if (error instanceof BadRequest) return Response.json({ error: error.message }, { status: 400 });
      if (error instanceof ValidationError) return Response.json({ error: error.message, errors: error.errors }, { status: 400 });
      if (error instanceof AssetNotFoundError) return notFound();
      throw error;
    }
  };
}

/** Reads the request body as an asset. Checks the shape Import relies on, Import checks the content. */
async function readAsset(request: Request): Promise<NewAsset> {
  const body = await request.json().catch(() => {
    throw new BadRequest("Body is not valid JSON");
  });
  if (typeof body !== "object" || body === null || !ASSET_TYPES.includes(body.type)) {
    throw new BadRequest("Asset needs a known type");
  }
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const contact = (value: unknown) => {
    const { name, email } = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
    return { name: text(name), ...(typeof email === "string" && { email }) };
  };
  return {
    ...body,
    name: text(body.name),
    mainContact: contact(body.mainContact),
    responsible: contact(body.responsible),
    supportContact: contact(body.supportContact),
    ...(Array.isArray(body.additionalContacts) && {
      additionalContacts: body.additionalContacts.map((value: unknown) => ({
        ...contact(value),
        role: text((value as { role?: unknown } | null)?.role)
      }))
    }),
    riskAssessment: text(body.riskAssessment),
    ...(body.criticality !== undefined && { criticality: text(body.criticality) }),
    ...(body.lifecycle !== undefined && { lifecycle: text(body.lifecycle) }),
    ...(body.location !== undefined && { location: text(body.location) }),
    ...(body.lastReviewed !== undefined && { lastReviewed: text(body.lastReviewed) }),
    ...(typeof body.operatingConcept === "object" &&
      body.operatingConcept !== null && {
        operatingConcept: {
          backup: text(body.operatingConcept.backup),
          disasterRecovery: text(body.operatingConcept.disasterRecovery),
          link: text(body.operatingConcept.link)
        }
      }),
    relatedIds: Array.isArray(body.relatedIds) ? body.relatedIds.filter((id: unknown) => typeof id === "string") : [],
    ...(typeof body.regulatory === "object" && body.regulatory !== null && { regulatory: body.regulatory }),
    ...(typeof body.protection === "object" && body.protection !== null && { protection: body.protection })
  };
}

/** Serves a file of the web app, and index.html for every other path so client-side routes work. */
async function serveStatic(staticDir: string, pathname: string): Promise<Response> {
  const root = resolve(staticDir);
  const path = resolve(root, `.${decodeURIComponent(pathname)}`);
  const file = Bun.file(path);
  if (path.startsWith(root + sep) && (await file.exists())) return new Response(file);
  const index = Bun.file(resolve(root, "index.html"));
  return (await index.exists()) ? new Response(index) : notFound();
}

function notFound(): Response {
  return Response.json({ error: "Not found" }, { status: 404 });
}

function methodNotAllowed(allow: string): Response {
  return Response.json({ error: "Method not allowed" }, { status: 405, headers: { Allow: allow } });
}
