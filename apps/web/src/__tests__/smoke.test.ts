import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import App from "../App.vue";

describe("App", () => {
  it("renders the form importer", () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("[]")));
    const wrapper = mount(App);
    expect(wrapper.find("h1").text()).toBe("Atlas");
    expect(wrapper.find("form.form-importer").exists()).toBe(true);
    vi.unstubAllGlobals();
  });
});
