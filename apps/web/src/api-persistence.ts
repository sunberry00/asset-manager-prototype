import { AssetNotFoundError, ValidationError, type Asset, type AssetId, type NewAsset, type Persistence } from "core";

/** Persistence over the HTTP API of apps/api, since the browser cannot write files itself. */
export class ApiPersistence implements Persistence {
  constructor(private readonly baseUrl = "/api") {}

  create(asset: NewAsset): Promise<Asset> {
    return this.send("POST", "/assets", asset);
  }

  async update(asset: Asset): Promise<Asset> {
    const response = await this.request("PUT", `/assets/${encodeURIComponent(asset.id)}`, asset);
    if (response.status === 404) throw new AssetNotFoundError(asset.id);
    return this.json(response);
  }

  async load(id: AssetId): Promise<Asset | undefined> {
    const response = await this.request("GET", `/assets/${encodeURIComponent(id)}`);
    return response.status === 404 ? undefined : this.json(response);
  }

  list(): Promise<Asset[]> {
    return this.send("GET", "/assets");
  }

  private async send<T>(method: string, path: string, body?: unknown): Promise<T> {
    return this.json(await this.request(method, path, body));
  }

  private request(method: string, path: string, body?: unknown): Promise<Response> {
    const init: RequestInit = { method };
    if (body !== undefined) {
      init.headers = { "Content-Type": "application/json" };
      init.body = JSON.stringify(body);
    }
    return fetch(`${this.baseUrl}${path}`, init);
  }

  private async json<T>(response: Response): Promise<T> {
    if (response.status === 400) {
      const body = (await response.json().catch(() => ({}))) as { errors?: ValidationError["errors"] };
      if (body.errors) throw new ValidationError(body.errors);
    }
    if (!response.ok) throw new Error(`API request failed with status ${response.status}`);
    return (await response.json()) as T;
  }
}
