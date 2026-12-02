import { config } from "@vue/test-utils";
import PrimeVue from "primevue/config";

// The components render unstyled in tests, the theme only matters in the browser.
config.global.plugins = [[PrimeVue, { theme: "none" }]];
