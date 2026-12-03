import { flushPromises, mount } from "@vue/test-utils";
import type { Asset, AssetType, Persistence } from "core";
import { describe, expect, it } from "vitest";
import QueryView from "../components/QueryView.vue";

function asset(id: string, type: AssetType, relatedIds: string[] = []): Asset {
  return {
    id,
    type,
    name: id,
    mainContact: { name: `${id} owner`, email: `${id}@example.org` },
    responsible: { name: `${id} lead` },
    supportContact: { name: "Helpdesk" },
    riskAssessment: "",
    relatedIds
  };
}

const assets = [asset("PHP 8.4", "software"), asset("Data management", "service", ["PHP 8.4"]), asset("Backup", "procedure")];
const persistence: Persistence = {
  create: async () => assets[0]!,
  update: async (a) => a,
  load: async () => undefined,
  list: async () => assets
};

async function search(text: string) {
  const wrapper = mount(QueryView, { props: { persistence } });
  await wrapper.find("input[name=query]").setValue(text);
  await wrapper.find("form").trigger("submit");
  await flushPromises();
  return wrapper;
}

describe("QueryView", () => {
  it("lists the match and the affected assets with their contacts", async () => {
    const wrapper = await search("php 8.4");
    const rows = wrapper.findAll("tbody tr").map((row) => row.findAll("td").map((cell) => cell.text()));
    expect(rows).toEqual([
      ["PHP 8.4", "software", "Tier 1 - geschäftskritisch", "sehr hoch", "PHP 8.4 owner PHP 8.4@example.org", "PHP 8.4 lead", "Helpdesk"],
      [
        "Data management",
        "service",
        "Tier 1 - geschäftskritisch",
        "sehr hoch",
        "Data management owner Data management@example.org",
        "Data management lead",
        "Helpdesk"
      ]
    ]);
    expect(wrapper.find("a[href='mailto:PHP 8.4@example.org']").exists()).toBe(true);
  });

  it("adds a column for further contacts when an asset has them", async () => {
    assets[1]!.additionalContacts = [{ role: "Data protection officer", name: "DPO", email: "dpo@example.org" }];
    const wrapper = await search("php 8.4");
    expect(wrapper.findAll("th").map((cell) => cell.text())).toContain("Further contacts");
    expect(wrapper.findAll("tbody tr")[1]!.findAll("td").at(-1)!.text()).toBe("Data protection officer: DPOdpo@example.org");
    delete assets[1]!.additionalContacts;
  });

  it("shows the overall protection requirement of each asset", async () => {
    assets[0]!.protection = { confidentiality: { level: "high" }, integrity: { level: "normal" }, availability: { level: "normal" } };
    const wrapper = await search("php 8.4");
    expect(wrapper.findAll("tbody tr").map((row) => row.findAll("td")[3]!.text())).toEqual(["hoch", "sehr hoch"]);
    delete assets[0]!.protection;
  });

  it("shows the criticality tier of each asset", async () => {
    assets[1]!.criticality = "tier-2";
    const wrapper = await search("php 8.4");
    expect(wrapper.findAll("tbody tr").map((row) => row.findAll("td")[2]!.text())).toEqual(["Tier 1 - geschäftskritisch", "Tier 2"]);
    delete assets[1]!.criticality;
  });

  it("says when nothing matches or nothing depends on the match", async () => {
    expect((await search("Oracle")).text()).toContain("No assets found");
    expect((await search("Backup")).text()).toContain("No services or procedures depend on it");
  });
});
