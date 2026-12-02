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
    regulated: false,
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
      ["PHP 8.4", "software", "PHP 8.4 owner PHP 8.4@example.org", "PHP 8.4 lead", "Helpdesk"],
      ["Data management", "service", "Data management owner Data management@example.org", "Data management lead", "Helpdesk"]
    ]);
    expect(wrapper.find("a[href='mailto:PHP 8.4@example.org']").exists()).toBe(true);
  });

  it("says when nothing matches or nothing depends on the match", async () => {
    expect((await search("Oracle")).text()).toContain("No assets found");
    expect((await search("Backup")).text()).toContain("No services or procedures depend on it");
  });
});
