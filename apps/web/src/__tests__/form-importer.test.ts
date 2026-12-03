import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { isoDate, type Asset, type NewAsset, type Persistence } from "core";
import { describe, expect, it } from "vitest";
import Select from "primevue/select";
import FormImporter from "../components/FormImporter.vue";

const contact = { name: "Server admin", email: "" };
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

function memory(assets: Asset[]): Persistence & { assets: Asset[] } {
  return {
    assets,
    create: async (asset: NewAsset) => {
      const created = { ...asset, id: `${asset.type}-${assets.length}` };
      assets.push(created);
      return created;
    },
    update: async (asset) => {
      assets.splice(
        assets.findIndex((other) => other.id === asset.id),
        1,
        asset
      );
      return asset;
    },
    load: async (id) => assets.find((asset) => asset.id === id),
    list: async () => [...assets]
  };
}

async function mountForm(persistence: Persistence) {
  const wrapper = mount(FormImporter, { props: { persistence } });
  await flushPromises();
  return wrapper;
}

// PrimeVue Select renders no native select, so pick the option through its events.
async function choose(wrapper: VueWrapper, name: string, value: string) {
  const select = wrapper.findAllComponents(Select).find((candidate) => candidate.props("name") === name)!;
  select.vm.$emit("update:modelValue", value);
  select.vm.$emit("change", { originalEvent: new Event("change"), value });
  await flushPromises();
}

describe("FormImporter", () => {
  it("creates an asset related to a neighbouring level", async () => {
    const persistence = memory([vm]);
    const wrapper = await mountForm(persistence);
    await choose(wrapper, "type", "software");
    await wrapper.find("input[name=name]").setValue("PHP 8.4");
    for (const key of ["mainContact", "responsible", "supportContact"]) await wrapper.find(`input[name='${key}.name']`).setValue("Web admin");
    await wrapper.find("textarea[name=riskAssessment]").setValue("Medium");
    await wrapper.find("textarea[name=backup]").setValue("Nightly snapshot of the VM");
    await wrapper.find("textarea[name=disasterRecovery]").setValue("Restore the snapshot");
    await wrapper.find("input#related-hardware-vm").setValue(true);
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(persistence.assets[1]).toMatchObject({ type: "software", name: "PHP 8.4", relatedIds: ["hardware-vm"] });
    expect(wrapper.find("[role=status]").text()).toBe("Saved PHP 8.4");
    expect(wrapper.emitted("saved")).toHaveLength(1);
  });

  it("shows validation errors next to the fields", async () => {
    const wrapper = await mountForm(memory([]));
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.findAll(".error").map((error) => error.text())).toContain("Name is required");
    expect(wrapper.text()).toContain("No assets of a neighbouring level yet");
  });

  it("edits an existing asset with the same form", async () => {
    const persistence = memory([{ ...vm }]);
    const wrapper = await mountForm(persistence);
    await choose(wrapper, "editing", "hardware-vm");
    expect((wrapper.find("input[name=name]").element as HTMLInputElement).value).toBe("VM");
    await wrapper.find("input[name=name]").setValue("VM production");
    await wrapper.find("input[name=location]").setValue("Data centre, room 2");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(persistence.assets).toEqual([
      {
        ...vm,
        name: "VM production",
        description: "",
        location: "Data centre, room 2",
        regulatory: expect.any(Object),
        protection: expect.any(Object),
        criticality: "tier-1",
        lifecycle: "operation"
      }
    ]);
    expect(persistence.assets[0]!.regulatory?.dataProtection).toEqual({ level: "art-9", comment: "" });
    expect(wrapper.find("button[type=submit]").text()).toBe("Save changes");
  });

  it("requires a comment when a regulatory level is lowered", async () => {
    const persistence = memory([{ ...vm }]);
    const wrapper = await mountForm(persistence);
    await choose(wrapper, "editing", "hardware-vm");
    await choose(wrapper, "regulatory.dataProtection.level", "no-personal-data");
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(wrapper.findAll(".error").map((error) => error.text())).toEqual(["A comment is required when Datenschutz differs from Art. 9 Daten"]);

    await wrapper.find("textarea[name='regulatory.dataProtection.comment']").setValue("Only device inventory, no patient data");
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(persistence.assets[0]!.regulatory?.dataProtection).toEqual({
      level: "no-personal-data",
      comment: "Only device inventory, no patient data"
    });
    expect(persistence.assets[0]!.regulatory?.aiAct).toEqual({ level: "high", comment: "" });
  });

  it("assesses the protection requirement and shows the overall class", async () => {
    const persistence = memory([{ ...vm }]);
    const wrapper = await mountForm(persistence);
    await choose(wrapper, "editing", "hardware-vm");
    expect(wrapper.find("[data-testid=overall-protection]").text()).toBe("sehr hoch");
    for (const goal of ["confidentiality", "integrity", "availability"]) {
      await choose(wrapper, `protection.${goal}.level`, "normal");
      await wrapper.find(`textarea[name='protection.${goal}.comment']`).setValue("Test system without study data");
    }
    await choose(wrapper, "protection.authenticity.level", "high");
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(wrapper.findAll(".error").map((error) => error.text())).toEqual(["A comment is required when Authentizität is below sehr hoch"]);
    expect(wrapper.find("[data-testid=overall-protection]").text()).toBe("hoch");

    await choose(wrapper, "protection.authenticity.level", null as never);
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(wrapper.find("[data-testid=overall-protection]").text()).toBe("normal");
    expect(persistence.assets[0]!.protection).toEqual({
      confidentiality: { level: "normal", comment: "Test system without study data" },
      integrity: { level: "normal", comment: "Test system without study data" },
      availability: { level: "normal", comment: "Test system without study data" },
      authenticity: { comment: "" }
    });
  });

  it("requires backup and disaster recovery for software in Tier 1 only", async () => {
    const persistence = memory([{ ...vm, type: "software" }]);
    const wrapper = await mountForm(persistence);
    await choose(wrapper, "editing", "hardware-vm");
    await wrapper.find("input[name=operatingConceptLink]").setValue("javascript:alert(1)");
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(wrapper.findAll(".error").map((error) => error.text())).toEqual([
      "Backup is required for business-critical software",
      "Disaster recovery is required for business-critical software",
      "Link must start with http:// or https://"
    ]);

    await choose(wrapper, "criticality", "tier-2");
    await wrapper.find("input[name=operatingConceptLink]").setValue("https://wiki.example.org/php");
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(persistence.assets[0]!.operatingConcept).toEqual({ link: "https://wiki.example.org/php" });
  });

  it("records today as the last review", async () => {
    const persistence = memory([{ ...vm, lastReviewed: "2020-01-01" }]);
    const wrapper = await mountForm(persistence);
    await choose(wrapper, "editing", "hardware-vm");
    expect(wrapper.find("[data-testid=last-review]").classes()).toContain("p-tag-warn");
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "Reviewed today")!
      .trigger("click");
    expect(wrapper.find("[data-testid=last-review]").text()).toBe(isoDate());
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(persistence.assets[0]!.lastReviewed).toBe(isoDate());
  });

  it("starts in operation and stores another lifecycle phase", async () => {
    const persistence = memory([{ ...vm }]);
    const wrapper = await mountForm(persistence);
    await choose(wrapper, "editing", "hardware-vm");
    expect(wrapper.find("#lifecycle").text()).toBe("Betrieb");
    await choose(wrapper, "lifecycle", "decommissioned");
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(persistence.assets[0]!.lifecycle).toBe("decommissioned");
  });

  it("starts at Tier 1 and stores a lower criticality", async () => {
    const persistence = memory([{ ...vm }]);
    const wrapper = await mountForm(persistence);
    await choose(wrapper, "editing", "hardware-vm");
    expect(wrapper.find("#criticality").text()).toBe("Tier 1 - geschäftskritisch");
    await choose(wrapper, "criticality", "tier-3");
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(persistence.assets[0]!.criticality).toBe("tier-3");
  });

  it("offers the roles of the policy for software assets", async () => {
    const persistence = memory([{ ...vm, type: "software", additionalContacts: [{ role: "Security", name: "CISO" }] }]);
    const wrapper = await mountForm(persistence);
    await choose(wrapper, "editing", "hardware-vm");
    expect(wrapper.find("[data-testid=missing-roles]").text()).toContain("Product Owner, Architekt, Entwicklung, Regulatory");
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "Add policy roles")!
      .trigger("click");
    expect(wrapper.findAll("input[name$='.role']").map((input) => (input.element as HTMLInputElement).value)).toEqual([
      "Security",
      "Product Owner",
      "Architekt",
      "Entwicklung",
      "Regulatory"
    ]);
    expect(wrapper.find("[data-testid=missing-roles]").exists()).toBe(false);
    await choose(wrapper, "type", "hardware");
    expect(wrapper.findAll("datalist#policy-roles option")).toHaveLength(0);
  });

  it("adds, validates and removes further contacts", async () => {
    const persistence = memory([{ ...vm }]);
    const wrapper = await mountForm(persistence);
    await choose(wrapper, "editing", "hardware-vm");
    const add = wrapper.findAll("button").find((button) => button.text() === "Add contact")!;
    await add.trigger("click");
    await add.trigger("click");
    await wrapper.find("input[name='additionalContacts.0.role']").setValue("Data protection officer");
    await wrapper.find("input[name='additionalContacts.0.name']").setValue("DPO");
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(wrapper.findAll(".error").map((error) => error.text())).toEqual(["Further contact 2 needs a role and a name"]);

    await wrapper.find("button[aria-label='Remove further contact 2']").trigger("click");
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(persistence.assets[0]!.additionalContacts).toEqual([{ role: "Data protection officer", name: "DPO", email: "" }]);
  });
});
