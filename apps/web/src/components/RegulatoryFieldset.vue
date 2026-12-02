<script setup lang="ts">
import { defaultLevel, REGULATORY_AREAS, type RegulatoryArea, type RegulatoryAssessment, type RegulatoryKey, type RegulatoryRisk } from "core";
import Fieldset from "primevue/fieldset";
import Message from "primevue/message";
import MultiSelect from "primevue/multiselect";
import Select from "primevue/select";
import Tag from "primevue/tag";
import Textarea from "primevue/textarea";

const model = defineModel<Required<RegulatoryAssessment>>({ required: true });
defineProps<{ errors?: Partial<Record<RegulatoryKey, string>> }>();

const areas = REGULATORY_AREAS as readonly (RegulatoryArea & { key: RegulatoryKey })[];

const SEVERITY: Record<RegulatoryRisk, "success" | "secondary" | "warn" | "danger"> = {
  low: "success",
  medium: "secondary",
  elevated: "warn",
  high: "danger"
};

function severityOf(area: RegulatoryArea, value: string | undefined) {
  const level = area.levels.find((candidate) => candidate.value === value);
  return level && SEVERITY[level.risk];
}

/** A comment justifies every level below the default, and is the whole entry where there are no levels. */
function needsComment(area: RegulatoryArea): boolean {
  const level = model.value[area.key as RegulatoryKey].level;
  return area.levels.length > 0 && level !== defaultLevel(area)?.value;
}
</script>

<template>
  <Fieldset legend="Regulatorik">
    <p class="hint">Every area starts at its highest risk. Choosing a lower level needs a comment that justifies it.</p>
    <div class="areas">
      <div v-for="area in areas" :key="area.key" class="area">
        <span :id="`regulatory-${area.key}`" class="area-label">{{ area.label }}</span>
        <div class="area-value">
          <Select
            v-if="area.levels.length"
            v-model="model[area.key].level"
            :name="`regulatory.${area.key}.level`"
            :options="[...area.levels]"
            option-label="label"
            option-value="value"
            :aria-labelledby="`regulatory-${area.key}`"
            fluid
          >
            <template #value="{ value }">
              <Tag :value="area.levels.find((level) => level.value === value)?.label" :severity="severityOf(area, value)" />
            </template>
            <template #option="{ option }">
              <Tag :value="option.label" :severity="SEVERITY[option.risk as RegulatoryRisk]" />
            </template>
          </Select>
          <MultiSelect
            v-else-if="area.choices"
            v-model="model[area.key].choices"
            :name="`regulatory.${area.key}.choices`"
            :options="[...area.choices.options]"
            :placeholder="area.choices.label"
            :aria-labelledby="`regulatory-${area.key}`"
            display="chip"
            fluid
          />
        </div>
        <div class="area-comment">
          <Textarea
            v-model="model[area.key].comment"
            :name="`regulatory.${area.key}.comment`"
            rows="1"
            auto-resize
            :placeholder="needsComment(area) ? 'Comment, required for this level' : area.choices ? 'Resulting obligations' : 'Comment'"
            :aria-label="`${area.label} comment`"
            :invalid="!!errors?.[area.key]"
            fluid
          />
          <Message v-if="errors?.[area.key]" class="error" severity="error" size="small" variant="simple">{{ errors[area.key] }}</Message>
        </div>
      </div>
    </div>
  </Fieldset>
</template>

<style scoped>
.hint {
  margin: 0 0 0.75rem;
  color: var(--p-text-muted-color);
}

.areas {
  display: flex;
  flex-direction: column;
}

.area {
  display: grid;
  grid-template-columns: 10rem minmax(14rem, 1fr) minmax(14rem, 1.5fr);
  gap: 0.5rem 1rem;
  align-items: start;
  padding: 0.5rem 0;
  border-top: 1px solid var(--p-content-border-color);
}

.area:first-child {
  border-top: 0;
}

.area-label {
  padding-top: 0.6rem;
  font-weight: 500;
}

.area-comment {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

@media (max-width: 48rem) {
  .area {
    grid-template-columns: 1fr;
  }
}
</style>
