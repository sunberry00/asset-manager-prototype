<script setup lang="ts">
import {
  ASSET_TYPES,
  areNeighbouringTypes,
  createImport,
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
import ToggleSwitch from "primevue/toggleswitch";
import { computed, onMounted, ref } from "vue";
import { TYPE_SEVERITY } from "../asset-type";

const props = defineProps<{ persistence: Persistence }>();
const emit = defineEmits<{ saved: [asset: Asset] }>();

const importer = createImport(props.persistence);
const assets = ref<Asset[]>([]);
const editingId = ref("");
const draft = ref<NewAsset>(emptyAsset());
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

const relationOptions = computed(() =>
  assets.value.filter((other) => other.id !== editingId.value && areNeighbouringTypes(draft.value.type, other.type))
);

function emptyAsset(): NewAsset {
  const contact = () => ({ name: "", email: "" });
  return {
    type: "hardware",
    name: "",
    description: "",
    mainContact: contact(),
    responsible: contact(),
    supportContact: contact(),
    riskAssessment: "",
    regulated: false,
    relatedIds: []
  };
}

async function refresh(): Promise<void> {
  assets.value = await props.persistence.list();
}

function edit(): void {
  const asset = assets.value.find((other) => other.id === editingId.value);
  const { id: _, ...rest } = asset ?? { id: "", ...emptyAsset() };
  draft.value = JSON.parse(JSON.stringify({ ...emptyAsset(), ...rest })) as NewAsset;
  errors.value = {};
  message.value = "";
}

async function save(): Promise<void> {
  const asset = { ...draft.value, relatedIds: draft.value.relatedIds.filter((id) => relationOptions.value.some((other) => other.id === id)) };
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
          <div class="field wide">
            <label for="name">Name <span class="required">*</span></label>
            <InputText id="name" v-model="draft.name" name="name" :invalid="!!errors.name" fluid />
            <Message v-if="errors.name" class="error" severity="error" size="small" variant="simple">{{ errors.name }}</Message>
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
      </Fieldset>

      <Fieldset legend="Risk">
        <div class="grid">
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
          <div class="inline wide">
            <ToggleSwitch v-model="draft.regulated" input-id="regulated" name="regulated" />
            <label for="regulated">Regulated, for example under the Medical Device Regulation</label>
          </div>
        </div>
      </Fieldset>

      <Fieldset legend="Related assets">
        <p class="hint">Only assets one level above or below can be related.</p>
        <div class="relations">
          <div v-for="other in relationOptions" :key="other.id" class="inline">
            <Checkbox v-model="draft.relatedIds" :input-id="`related-${other.id}`" :value="other.id" />
            <label :for="`related-${other.id}`">{{ other.name }}</label>
            <Tag :value="other.type" :severity="TYPE_SEVERITY[other.type]" />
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
