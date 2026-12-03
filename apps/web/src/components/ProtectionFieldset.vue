<script setup lang="ts">
import {
  overallProtection,
  PROTECTION_CLASSES,
  PROTECTION_GOALS,
  type ProtectionGoal,
  type ProtectionGoalKey,
  type ProtectionRequirement,
  type RegulatoryRisk
} from "core";
import Fieldset from "primevue/fieldset";
import Message from "primevue/message";
import Select from "primevue/select";
import Tag from "primevue/tag";
import Textarea from "primevue/textarea";
import { computed } from "vue";
import { RISK_SEVERITY } from "../asset-type";

const model = defineModel<Required<ProtectionRequirement>>({ required: true });
defineProps<{ errors?: Partial<Record<ProtectionGoalKey, string>> }>();

const goals = PROTECTION_GOALS as readonly (ProtectionGoal & { key: ProtectionGoalKey })[];
const classes = [...PROTECTION_CLASSES];
const highest = PROTECTION_CLASSES.at(-1)!;
const overall = computed(() => overallProtection(model.value));

const classOf = (value: string | undefined) => PROTECTION_CLASSES.find((candidate) => candidate.value === value);

function needsComment(goal: ProtectionGoal): boolean {
  const level = model.value[goal.key as ProtectionGoalKey].level;
  return !!level && level !== highest.value;
}
</script>

<template>
  <Fieldset legend="Schutzbedarf">
    <p class="hint">
      Every protection goal starts at {{ highest.label }}. Choosing a lower class needs a comment that justifies it. Authentizität is only assessed
      where it applies.
    </p>
    <div class="goals">
      <div v-for="goal in goals" :key="goal.key" class="goal">
        <span :id="`protection-${goal.key}`" class="goal-label">{{ goal.label }}</span>
        <Select
          v-model="model[goal.key].level"
          :name="`protection.${goal.key}.level`"
          :options="classes"
          option-label="label"
          option-value="value"
          :placeholder="goal.optional ? 'Not assessed' : undefined"
          :show-clear="goal.optional"
          :aria-labelledby="`protection-${goal.key}`"
          fluid
        >
          <template #value="{ value, placeholder }">
            <Tag v-if="classOf(value)" :value="classOf(value)!.label" :severity="RISK_SEVERITY[classOf(value)!.risk]" />
            <span v-else>{{ placeholder }}</span>
          </template>
          <template #option="{ option }">
            <Tag :value="option.label" :severity="RISK_SEVERITY[option.risk as RegulatoryRisk]" />
          </template>
        </Select>
        <div class="goal-comment">
          <Textarea
            v-model="model[goal.key].comment"
            :name="`protection.${goal.key}.comment`"
            rows="1"
            auto-resize
            :placeholder="needsComment(goal) ? 'Comment, required for this class' : 'Comment'"
            :aria-label="`${goal.label} comment`"
            :invalid="!!errors?.[goal.key]"
            fluid
          />
          <Message v-if="errors?.[goal.key]" class="error" severity="error" size="small" variant="simple">{{ errors[goal.key] }}</Message>
        </div>
      </div>
      <div class="goal overall">
        <span class="goal-label">Overall</span>
        <span><Tag :value="overall.label" :severity="RISK_SEVERITY[overall.risk]" data-testid="overall-protection" /></span>
        <span class="hint">The highest class of all goals.</span>
      </div>
    </div>
  </Fieldset>
</template>

<style scoped>
.hint {
  margin: 0 0 0.75rem;
  color: var(--p-text-muted-color);
}

.goals {
  display: flex;
  flex-direction: column;
}

.goal {
  display: grid;
  grid-template-columns: 10rem minmax(14rem, 1fr) minmax(14rem, 1.5fr);
  gap: 0.5rem 1rem;
  align-items: start;
  padding: 0.5rem 0;
  border-top: 1px solid var(--p-content-border-color);
}

.goal:first-child {
  border-top: 0;
}

.goal-label {
  padding-top: 0.6rem;
  font-weight: 500;
}

.overall {
  align-items: center;
}

.overall .goal-label {
  padding-top: 0;
}

.overall .hint {
  margin: 0;
}

.goal-comment {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

@media (max-width: 48rem) {
  .goal {
    grid-template-columns: 1fr;
  }
}
</style>
