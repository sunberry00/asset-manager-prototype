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
import { computed, onMounted, ref } from "vue";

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
  <form class="form-importer" @submit.prevent="save">
    <label>
      Asset
      <select v-model="editingId" name="editing" @change="edit">
        <option value="">New asset</option>
        <option v-for="asset in assets" :key="asset.id" :value="asset.id">{{ asset.name }} ({{ asset.type }})</option>
      </select>
    </label>
    <label>
      Type
      <select v-model="draft.type" name="type">
        <option v-for="type in ASSET_TYPES" :key="type" :value="type">{{ type }}</option>
      </select>
    </label>
    <label>Name <input v-model="draft.name" name="name" /></label>
    <small v-if="errors.name" class="error">{{ errors.name }}</small>
    <label>Description <textarea v-model="draft.description" name="description" /></label>
    <fieldset v-for="[key, label] in contacts" :key="key">
      <legend>{{ label }}</legend>
      <label>Name <input v-model="draft[key].name" :name="`${key}.name`" /></label>
      <label>Email <input v-model="draft[key].email" :name="`${key}.email`" type="email" /></label>
      <small v-if="errors[key]" class="error">{{ errors[key] }}</small>
    </fieldset>
    <label>Risk assessment <textarea v-model="draft.riskAssessment" name="riskAssessment" /></label>
    <small v-if="errors.riskAssessment" class="error">{{ errors.riskAssessment }}</small>
    <label><input v-model="draft.regulated" name="regulated" type="checkbox" /> Regulated</label>
    <fieldset>
      <legend>Related assets</legend>
      <label v-for="other in relationOptions" :key="other.id">
        <input v-model="draft.relatedIds" type="checkbox" :value="other.id" /> {{ other.name }} ({{ other.type }})
      </label>
      <small v-if="!relationOptions.length">No assets of a neighbouring level yet</small>
      <small v-if="errors.relatedIds" class="error">{{ errors.relatedIds }}</small>
    </fieldset>
    <button type="submit">{{ editingId ? "Save changes" : "Create asset" }}</button>
    <p v-if="message" role="status">{{ message }}</p>
  </form>
</template>
