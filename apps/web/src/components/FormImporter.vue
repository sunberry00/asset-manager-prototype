<script setup lang="ts">
import {
  ASSET_TYPES,
  CRITICALITY_TIERS,
  criticalityOf,
  LIFECYCLE_PHASES,
  lifecycleOf,
  PROTECTION_CLASSES,
  PROTECTION_GOALS,
  REGULATORY_AREAS,
  areNeighbouringTypes,
  defaultLevel,
  type CriticalityTier,
  type LifecyclePhase,
  type OperatingConcept,
  type ProtectionGoal,
  type ProtectionRequirement,
  type RegulatoryArea,
  type RoleContact,
  type RegulatoryAssessment,
  createImport,
  isoDate,
  isReviewOverdue,
  missingRoles,
  requiresOperatingConcept,
  SOFTWARE_ROLES,
  ValidationError,
  type Asset,
  type NewAsset,
  type Persistence,
  type ValidationErrors
} from "core";
import Button from "primevue/button";
import Checkbox from "primevue/checkbox";
import Fieldset from "primevue/fieldset";
import InputText from "primevue/inputtext";
import Message from "primevue/message";
import Select from "primevue/select";
import Tag from "primevue/tag";
import Textarea from "primevue/textarea";
import { computed, onMounted, ref } from "vue";
import { RISK_SEVERITY, TYPE_SEVERITY } from "../asset-type";
import ProtectionFieldset from "./ProtectionFieldset.vue";
import RegulatoryFieldset from "./RegulatoryFieldset.vue";

const props = defineProps<{ persistence: Persistence }>();
const emit = defineEmits<{ saved: [asset: Asset] }>();

const importer = createImport(props.persistence);
const assets = ref<Asset[]>([]);
const editingId = ref("");
type Draft = NewAsset & {
  regulatory: Required<RegulatoryAssessment>;
  protection: Required<ProtectionRequirement>;
  criticality: CriticalityTier;
  lifecycle: LifecyclePhase;
  operatingConcept: Required<OperatingConcept>;
  additionalContacts: RoleContact[];
};

const draft = ref<Draft>(emptyAsset());
const errors = ref<ValidationErrors>({});
const message = ref("");

const contacts = [
  ["mainContact", "Main contact"],
  ["responsible", "Overall responsible"],
  ["supportContact", "Support contact"]
] as const;

const assetOptions = computed(() => [
  { label: "New asset", value: "" },
  ...assets.value.map((asset) => ({ label: `${asset.name} (${asset.type})`, value: asset.id }))
]);
const typeOptions = ASSET_TYPES.map((type) => ({ label: type, value: type }));
const tierOptions = [...CRITICALITY_TIERS].reverse();

const severityOf = (asset: Asset) => TYPE_SEVERITY[asset.type];

const relationOptions = computed(() =>
  assets.value.filter((other) => other.id !== editingId.value && areNeighbouringTypes(draft.value.type, other.type))
);

/** Every area with its default level, so the form shows and stores the highest risk until it is changed. */
function fullAssessment(assessment: RegulatoryAssessment = {}): Required<RegulatoryAssessment> {
  return Object.fromEntries(
    (REGULATORY_AREAS as readonly RegulatoryArea[]).map((area) => {
      const entry = assessment[area.key as keyof RegulatoryAssessment] ?? {};
      const level = entry.level ?? defaultLevel(area)?.value;
      return [area.key, { ...(level && { level }), comment: entry.comment ?? "", ...(area.choices && { choices: entry.choices ?? [] }) }];
    })
  ) as Required<RegulatoryAssessment>;
}

/** Every goal with its class, the highest one for required goals, so the form shows and stores it until it is changed. */
function fullProtection(requirement: ProtectionRequirement = {}): Required<ProtectionRequirement> {
  return Object.fromEntries(
    (PROTECTION_GOALS as readonly ProtectionGoal[]).map((goal) => {
      const entry = requirement[goal.key as keyof ProtectionRequirement] ?? {};
      const level = entry.level ?? (goal.optional ? undefined : PROTECTION_CLASSES.at(-1)!.value);
      return [goal.key, { ...(level && { level }), comment: entry.comment ?? "" }];
    })
  ) as Required<ProtectionRequirement>;
}

/** Drops the class of a cleared optional goal, which the select leaves as null. */
function assessedProtection(requirement: Required<ProtectionRequirement>): ProtectionRequirement {
  return Object.fromEntries(Object.entries(requirement).map(([key, { level, ...entry }]) => [key, { ...(level && { level }), ...entry }]));
}

function emptyAsset(): Draft {
  const contact = () => ({ name: "", email: "" });
  return {
    type: "hardware",
    name: "",
    description: "",
    location: "",
    mainContact: contact(),
    responsible: contact(),
    supportContact: contact(),
    riskAssessment: "",
    criticality: criticalityOf({}).value as CriticalityTier,
    lifecycle: lifecycleOf({}).value,
    operatingConcept: { backup: "", disasterRecovery: "", link: "" },
    additionalContacts: [],
    regulatory: fullAssessment(),
    protection: fullProtection(),
    relatedIds: []
  };
}

function addContact(): void {
  draft.value.additionalContacts.push({ role: "", name: "", email: "" });
}

const missing = computed(() => missingRoles(draft.value));

function addMissingRoles(): void {
  for (const role of missing.value) draft.value.additionalContacts.push({ role, name: "", email: "" });
}

function removeContact(index: number): void {
  draft.value.additionalContacts.splice(index, 1);
}

async function refresh(): Promise<void> {
  assets.value = await props.persistence.list();
}

function edit(): void {
  const asset = assets.value.find((other) => other.id === editingId.value);
  const { id: _, ...rest } = asset ?? { id: "", ...emptyAsset() };
  draft.value = JSON.parse(
    JSON.stringify({
      ...emptyAsset(),
      ...rest,
      regulatory: fullAssessment(rest.regulatory),
      protection: fullProtection(rest.protection),
      criticality: criticalityOf(rest).value,
      lifecycle: lifecycleOf(rest).value,
      operatingConcept: { backup: "", disasterRecovery: "", link: "", ...rest.operatingConcept }
    })
  ) as Draft;
  errors.value = {};
  message.value = "";
}

async function save(): Promise<void> {
  const { additionalContacts, protection, operatingConcept, ...rest } = draft.value;
  const concept = Object.fromEntries(Object.entries(operatingConcept).filter(([, value]) => value.trim()));
  const asset: NewAsset = {
    ...rest,
    ...(Object.keys(concept).length && { operatingConcept: concept }),
    protection: assessedProtection(protection),
    ...(additionalContacts.length && { additionalContacts }),
    relatedIds: draft.value.relatedIds.filter((id) => relationOptions.value.some((other) => other.id === id))
  };
  try {
    const saved = editingId.value ? await importer.update({ ...asset, id: editingId.value }) : await importer.create(asset);
    errors.value = {};
    message.value = `Saved ${saved.name}`;
    editingId.value = saved.id;
    await refresh();
    emit("saved", saved);
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error;
    errors.value = error.errors;
    message.value = "";
  }
}

onMounted(refresh);
</script>

<template>
  <section class="form-view">
    <h2>{{ editingId ? "Edit asset" : "Register asset" }}</h2>
    <form class="form-importer" @submit.prevent="save">
      <Fieldset legend="General">
        <div class="grid">
          <div class="field">
            <label for="editing">Asset</label>
            <Select
              v-model="editingId"
              input-id="editing"
              name="editing"
              :options="assetOptions"
              option-label="label"
              option-value="value"
              placeholder="New asset"
              filter
              fluid
              @change="edit"
            />
          </div>
          <div class="field">
            <label for="type">Type</label>
            <Select v-model="draft.type" input-id="type" name="type" :options="typeOptions" option-label="label" option-value="value" fluid>
              <template #value="{ value }"><Tag :value="value" :severity="TYPE_SEVERITY[value as keyof typeof TYPE_SEVERITY]" /></template>
            </Select>
          </div>
          <div class="field">
            <label for="lifecycle">Lifecycle</label>
            <Select
              v-model="draft.lifecycle"
              input-id="lifecycle"
              name="lifecycle"
              :options="[...LIFECYCLE_PHASES]"
              option-label="label"
              option-value="value"
              :invalid="!!errors.lifecycle"
              fluid
            />
            <Message v-if="errors.lifecycle" class="error" severity="error" size="small" variant="simple">{{ errors.lifecycle }}</Message>
          </div>
          <div class="field wide">
            <label for="name">Name <span class="required">*</span></label>
            <InputText id="name" v-model="draft.name" name="name" :invalid="!!errors.name" fluid />
            <Message v-if="errors.name" class="error" severity="error" size="small" variant="simple">{{ errors.name }}</Message>
          </div>
          <div class="field">
            <span id="last-review-label" class="label">Last review</span>
            <span class="inline review" role="group" aria-labelledby="last-review-label">
              <Tag
                :value="draft.lastReviewed ?? 'never'"
                :severity="isReviewOverdue(draft) ? 'warn' : 'success'"
                :icon="isReviewOverdue(draft) ? 'pi pi-exclamation-triangle' : 'pi pi-check'"
                data-testid="last-review"
              />
              <Button
                label="Reviewed today"
                icon="pi pi-calendar"
                severity="secondary"
                outlined
                size="small"
                @click="draft.lastReviewed = isoDate()"
              />
            </span>
            <Message v-if="errors.lastReviewed" class="error" severity="error" size="small" variant="simple">{{ errors.lastReviewed }}</Message>
          </div>
          <div class="field wide">
            <label for="location">Location</label>
            <InputText id="location" v-model="draft.location" name="location" placeholder="Server room, data centre or cloud region" fluid />
          </div>
          <div class="field wide">
            <label for="description">Description</label>
            <Textarea id="description" v-model="draft.description" name="description" rows="2" auto-resize fluid />
          </div>
        </div>
      </Fieldset>

      <Fieldset legend="Contacts">
        <div class="contacts">
          <div v-for="[key, label] in contacts" :key="key" class="contact">
            <h3>{{ label }} <span class="required">*</span></h3>
            <InputText
              v-model="draft[key].name"
              :name="`${key}.name`"
              placeholder="Name or role"
              :aria-label="`${label} name`"
              :invalid="!!errors[key]"
              fluid
            />
            <InputText v-model="draft[key].email" :name="`${key}.email`" type="email" placeholder="Email" :aria-label="`${label} email`" fluid />
            <Message v-if="errors[key]" class="error" severity="error" size="small" variant="simple">{{ errors[key] }}</Message>
          </div>
        </div>
        <h3 v-if="draft.additionalContacts.length" class="further">Further contacts</h3>
        <div v-for="(contact, index) in draft.additionalContacts" :key="index" class="further-contact">
          <InputText
            v-model="contact.role"
            :name="`additionalContacts.${index}.role`"
            placeholder="Role, for example data protection officer"
            list="policy-roles"
            :aria-label="`Further contact ${index + 1} role`"
            :invalid="!!errors.additionalContacts && !contact.role.trim()"
            fluid
          />
          <InputText
            v-model="contact.name"
            :name="`additionalContacts.${index}.name`"
            placeholder="Name"
            :aria-label="`Further contact ${index + 1} name`"
            :invalid="!!errors.additionalContacts && !contact.name.trim()"
            fluid
          />
          <InputText
            v-model="contact.email"
            :name="`additionalContacts.${index}.email`"
            type="email"
            placeholder="Email"
            :aria-label="`Further contact ${index + 1} email`"
            fluid
          />
          <Button
            icon="pi pi-trash"
            severity="secondary"
            text
            :aria-label="`Remove further contact ${index + 1}`"
            class="remove-contact"
            @click="removeContact(index)"
          />
        </div>
        <Message v-if="errors.additionalContacts" class="error" severity="error" size="small" variant="simple">{{
          errors.additionalContacts
        }}</Message>
        <datalist id="policy-roles">
          <option v-for="role in draft.type === 'software' ? SOFTWARE_ROLES : []" :key="role" :value="role" />
        </datalist>
        <Message v-if="missing.length" severity="warn" size="small" icon="pi pi-users" class="missing-roles" data-testid="missing-roles">
          The policy asks software assets for contacts in these roles: {{ missing.join(", ") }}
        </Message>
        <div class="contact-actions">
          <Button label="Add contact" icon="pi pi-plus" severity="secondary" outlined size="small" @click="addContact" />
          <Button
            v-if="missing.length"
            label="Add policy roles"
            icon="pi pi-user-plus"
            severity="secondary"
            outlined
            size="small"
            @click="addMissingRoles"
          />
        </div>
      </Fieldset>

      <RegulatoryFieldset v-model="draft.regulatory" :errors="errors.regulatory" />

      <ProtectionFieldset v-model="draft.protection" :errors="errors.protection" />

      <Fieldset legend="Risk">
        <div class="grid">
          <div class="field">
            <label for="criticality">Criticality</label>
            <Select
              v-model="draft.criticality"
              input-id="criticality"
              name="criticality"
              :options="tierOptions"
              option-label="label"
              option-value="value"
              :invalid="!!errors.criticality"
              fluid
            >
              <template #value="{ value }"
                ><Tag :value="criticalityOf({ criticality: value }).label" :severity="RISK_SEVERITY[criticalityOf({ criticality: value }).risk]"
              /></template>
              <template #option="{ option }"
                ><Tag :value="option.label" :severity="RISK_SEVERITY[option.risk as keyof typeof RISK_SEVERITY]"
              /></template>
            </Select>
            <Message v-if="errors.criticality" class="error" severity="error" size="small" variant="simple">{{ errors.criticality }}</Message>
          </div>
          <div class="field wide">
            <label for="riskAssessment">Risk assessment <span class="required">*</span></label>
            <Textarea
              id="riskAssessment"
              v-model="draft.riskAssessment"
              name="riskAssessment"
              rows="2"
              auto-resize
              :invalid="!!errors.riskAssessment"
              fluid
            />
            <Message v-if="errors.riskAssessment" class="error" severity="error" size="small" variant="simple">{{ errors.riskAssessment }}</Message>
          </div>
        </div>
      </Fieldset>

      <Fieldset legend="Operating concept">
        <p class="hint">
          {{
            requiresOperatingConcept(draft)
              ? "Required: the policy asks business-critical software (Tier 1) for backup and disaster recovery."
              : "Optional for this asset. The policy requires it for business-critical software (Tier 1)."
          }}
        </p>
        <div class="grid">
          <div class="field">
            <label for="backup">Backup <span v-if="requiresOperatingConcept(draft)" class="required">*</span></label>
            <Textarea id="backup" v-model="draft.operatingConcept.backup" name="backup" rows="2" auto-resize :invalid="!!errors.backup" fluid />
            <Message v-if="errors.backup" class="error" severity="error" size="small" variant="simple">{{ errors.backup }}</Message>
          </div>
          <div class="field">
            <label for="disasterRecovery">Disaster recovery <span v-if="requiresOperatingConcept(draft)" class="required">*</span></label>
            <Textarea
              id="disasterRecovery"
              v-model="draft.operatingConcept.disasterRecovery"
              name="disasterRecovery"
              rows="2"
              auto-resize
              :invalid="!!errors.disasterRecovery"
              fluid
            />
            <Message v-if="errors.disasterRecovery" class="error" severity="error" size="small" variant="simple">{{
              errors.disasterRecovery
            }}</Message>
          </div>
          <div class="field wide">
            <label for="operatingConceptLink">Link to the full operating concept</label>
            <InputText
              id="operatingConceptLink"
              v-model="draft.operatingConcept.link"
              name="operatingConceptLink"
              type="url"
              placeholder="https://"
              :invalid="!!errors.operatingConceptLink"
              fluid
            />
            <Message v-if="errors.operatingConceptLink" class="error" severity="error" size="small" variant="simple">{{
              errors.operatingConceptLink
            }}</Message>
          </div>
        </div>
      </Fieldset>

      <Fieldset legend="Related assets">
        <p class="hint">Only assets one level above or below can be related.</p>
        <div class="relations">
          <div v-for="other in relationOptions" :key="other.id" class="inline">
            <Checkbox v-model="draft.relatedIds" :input-id="`related-${other.id}`" :value="other.id" />
            <label :for="`related-${other.id}`">{{ other.name }}</label>
            <Tag :value="other.type" :severity="severityOf(other)" />
          </div>
        </div>
        <Message v-if="!relationOptions.length" severity="secondary" size="small" variant="simple">No assets of a neighbouring level yet</Message>
        <Message v-if="errors.relatedIds" class="error" severity="error" size="small" variant="simple">{{ errors.relatedIds }}</Message>
      </Fieldset>

      <div class="actions">
        <Button type="submit" :label="editingId ? 'Save changes' : 'Create asset'" :icon="editingId ? 'pi pi-save' : 'pi pi-plus'" />
        <Message v-if="message" severity="success" icon="pi pi-check" role="status" :closable="false">{{ message }}</Message>
      </div>
    </form>
  </section>
</template>

<style scoped>
.form-view,
.form-importer {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
  gap: 1rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.wide {
  grid-column: 1 / -1;
}

label,
.label,
.contact h3 {
  font-weight: 500;
}

.contact h3 {
  font-size: 1em;
  color: var(--p-text-color);
}

.required {
  color: var(--p-red-500);
}

.contacts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: 1rem;
}

.contact {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.further {
  font-size: 1em;
  font-weight: 500;
  color: var(--p-text-color);
  margin-top: 1.25rem;
  margin-bottom: 0.5rem;
}

.further-contact {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr auto;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.missing-roles {
  margin-top: 0.75rem;
}

.contact-actions {
  display: flex;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.review {
  min-height: 2.5rem;
}

.inline {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.relations {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 2rem;
  margin-bottom: 0.5rem;
}

.hint {
  margin: 0 0 0.75rem;
  color: var(--p-text-muted-color);
}

.actions {
  display: flex;
  align-items: center;
  gap: 1rem;
}
</style>
