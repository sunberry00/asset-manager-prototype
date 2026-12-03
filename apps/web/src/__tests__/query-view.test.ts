import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { isoDate, type Asset, type AssetType, type Persistence } from "core";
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

/** The cells of the column with the given header, one per row. */
function column(wrapper: VueWrapper, header: string): string[] {
  const index = wrapper.findAll("th").findIndex((cell) => cell.text() === header);
  return wrapper.findAll("tbody tr").map((row) => row.findAll("td")[index]!.text());
}

describe("QueryView", () => {
  it("lists the match and the affected assets with their contacts", async () => {
    const wrapper = await search("php 8.4");
    expect(column(wrapper, "Affected")).toEqual(["PHP 8.4", "Data management"]);
    expect(column(wrapper, "Type")).toEqual(["software", "service"]);
    expect(column(wrapper, "Main contact")).toEqual(["PHP 8.4 owner PHP 8.4@example.org", "Data management owner Data management@example.org"]);
    expect(column(wrapper, "Responsible")).toEqual(["PHP 8.4 lead", "Data management lead"]);
    expect(column(wrapper, "Support")).toEqual(["Helpdesk", "Helpdesk"]);
    expect(column(wrapper, "Lifecycle")).toEqual(["Betrieb", "Betrieb"]);
    expect(column(wrapper, "Criticality")).toEqual(["Tier 1 - geschäftskritisch", "Tier 1 - geschäftskritisch"]);
    expect(column(wrapper, "Schutzbedarf")).toEqual(["sehr hoch", "sehr hoch"]);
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
    expect(column(wrapper, "Schutzbedarf")).toEqual(["hoch", "sehr hoch"]);
    delete assets[0]!.protection;
  });

  it("shows the criticality tier of each asset", async () => {
    assets[1]!.criticality = "tier-2";
    const wrapper = await search("php 8.4");
    expect(column(wrapper, "Criticality")).toEqual(["Tier 1 - geschäftskritisch", "Tier 2"]);
    delete assets[1]!.criticality;
  });

  it("marks a decommissioned match and shows the lifecycle phase", async () => {
    assets[0]!.lifecycle = "decommissioned";
    assets[1]!.lifecycle = "maintenance";
    const wrapper = await search("php 8.4");
    expect(wrapper.find(".result-header").text()).toContain("Außerbetriebnahme");
    expect(column(wrapper, "Lifecycle")).toEqual(["Außerbetriebnahme", "Wartung"]);
    delete assets[0]!.lifecycle;
    delete assets[1]!.lifecycle;
  });

  it("adds a column for the location when an asset has one", async () => {
    expect((await search("php 8.4")).findAll("th").map((cell) => cell.text())).not.toContain("Location");
    assets[0]!.location = "Data centre, room 2";
    expect(column(await search("php 8.4"), "Location")).toEqual(["Data centre, room 2", ""]);
    delete assets[0]!.location;
  });

  it("marks assets whose last review is more than a year ago", async () => {
    assets[0]!.lastReviewed = isoDate();
    assets[1]!.lastReviewed = "2020-01-01";
    const wrapper = await search("php 8.4");
    expect(column(wrapper, "Last review")).toEqual([isoDate(), "2020-01-01"]);
    expect(wrapper.findAll("tbody tr")[1]!.find(".p-tag-warn").exists()).toBe(true);
    expect(wrapper.findAll("tbody tr")[0]!.find(".p-tag-warn").exists()).toBe(false);
    delete assets[0]!.lastReviewed;
    delete assets[1]!.lastReviewed;
    expect(column(await search("php 8.4"), "Last review")).toEqual(["never", "never"]);
  });

  it("adds a column for disaster recovery with the link to the operating concept", async () => {
    assets[0]!.operatingConcept = { backup: "Snapshot", disasterRecovery: "Restore the snapshot", link: "https://wiki.example.org/php" };
    const wrapper = await search("php 8.4");
    expect(column(wrapper, "Disaster recovery")).toEqual(["Restore the snapshot Operating concept", ""]);
    expect(wrapper.find("a[href='https://wiki.example.org/php']").exists()).toBe(true);
    delete assets[0]!.operatingConcept;
  });

  it("says when nothing matches or nothing depends on the match", async () => {
    expect((await search("Oracle")).text()).toContain("No assets found");
    expect((await search("Backup")).text()).toContain("No services or procedures depend on it");
  });
});
