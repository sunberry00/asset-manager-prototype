import "primeicons/primeicons.css";
import "./assets/main.css";
import PrimeVue from "primevue/config";
import { createApp } from "vue";
import App from "./App.vue";
import { AtlasPreset } from "./theme";

createApp(App)
  .use(PrimeVue, { theme: { preset: AtlasPreset, options: { darkModeSelector: "system" } } })
  .mount("#app");
