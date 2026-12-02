import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import App from "../App.vue";

describe("App", () => {
  it("starts with the search and switches to the form importer", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("[]")));
    const wrapper = mount(App);
    expect(wrapper.find("h1").text()).toBe("Atlas");
    expect(wrapper.find("section.query-view").exists()).toBe(true);
    await wrapper
      .findAll(".p-menubar a")
      .find((link) => link.text() === "Register asset")!
      .trigger("click");
    expect(wrapper.find("form.form-importer").exists()).toBe(true);
    vi.unstubAllGlobals();
  });
});
