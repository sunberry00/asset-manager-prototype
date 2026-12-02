import { AssetNotFoundError, ValidationError, type Asset } from "core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiPersistence } from "../api-persistence";

const contact = { name: "Server admin" };
const vm: Asset = {
  id: "hardware-vm",
  type: "hardware",
  name: "VM",
  mainContact: contact,
  responsible: contact,
  supportContact: contact,
  riskAssessment: "Low",
  relatedIds: []
};

function respond(status: number, body?: unknown) {
  const fetch = vi.fn().mockResolvedValue(new Response(body === undefined ? null : JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe("ApiPersistence", () => {
  const api = new ApiPersistence();

  it("creates, updates and lists through the API", async () => {
    const fetch = respond(201, vm);
    const { id: _, ...newAsset } = vm;
    expect(await api.create(newAsset)).toEqual(vm);
    expect(fetch).toHaveBeenCalledWith("/api/assets", expect.objectContaining({ method: "POST", body: JSON.stringify(newAsset) }));

    respond(200, vm);
    expect(await api.update(vm)).toEqual(vm);
    respond(200, [vm]);
    expect(await api.list()).toEqual([vm]);
  });

  it("maps 404 to undefined on load and to AssetNotFoundError on update", async () => {
    respond(404);
    expect(await api.load("hardware-missing")).toBeUndefined();
    respond(404);
    await expect(api.update(vm)).rejects.toBeInstanceOf(AssetNotFoundError);
    respond(200, vm);
    expect(await api.load(vm.id)).toEqual(vm);
  });

  it("turns validation errors of the API into a ValidationError", async () => {
    respond(400, { error: "Invalid asset", errors: { name: "Name is required" } });
    await expect(api.update(vm)).rejects.toEqual(new ValidationError({ name: "Name is required" }));
  });

  it("fails on other errors", async () => {
    respond(400, { error: "Body is not valid JSON" });
    await expect(api.list()).rejects.toThrow("status 400");
    respond(500);
    await expect(api.list()).rejects.toThrow("status 500");
  });
});
