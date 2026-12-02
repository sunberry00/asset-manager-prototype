import { definePreset } from "@primeuix/themes";
import Lara from "@primeuix/themes/lara";

// Lara with its emerald accent, as in the DNR app of the IMI. In the light
// scheme the accent is one shade darker than Lara's default so that white
// button labels reach WCAG AA contrast (5.5:1 instead of 3.8:1).
export const AtlasPreset = definePreset(Lara, {
  semantic: {
    colorScheme: {
      light: {
        primary: {
          color: "{primary.700}",
          contrastColor: "#ffffff",
          hoverColor: "{primary.800}",
          activeColor: "{primary.900}"
        }
      }
    }
  }
});
