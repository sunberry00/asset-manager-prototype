<script setup lang="ts">
import {
  createQuery,
  criticalityOf,
  isDecommissioned,
  isReviewOverdue,
  lifecycleOf,
  overallProtection,
  type Asset,
  type Contact,
  type Persistence,
  type QueryResult
} from "core";
import Button from "primevue/button";
import Column from "primevue/column";
import DataTable from "primevue/datatable";
import IconField from "primevue/iconfield";
import InputIcon from "primevue/inputicon";
import InputText from "primevue/inputtext";
import Message from "primevue/message";
import Panel from "primevue/panel";
import Tag from "primevue/tag";
import { ref } from "vue";
import { RISK_SEVERITY, TYPE_ICON, TYPE_SEVERITY } from "../asset-type";

const props = defineProps<{ persistence: Persistence }>();

const query = createQuery(props.persistence);
const text = ref("");
const loading = ref(false);
const results = ref<QueryResult[] | undefined>();

async function search(): Promise<void> {
  loading.value = true;
  try {
    results.value = await query.search(text.value);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <section class="query-view">
    <h2>Search assets</h2>
    <p class="hint">
      Find a component by name or version and see which services and procedures depend on it, with their contacts. Decommissioned assets are found,
      but never listed as affected.
    </p>
    <form role="search" class="search" @submit.prevent="search">
      <IconField class="field">
        <InputIcon class="pi pi-search" />
        <InputText v-model="text" name="query" placeholder="Name or version, for example PHP 8.4" aria-label="Search" fluid />
      </IconField>
      <Button type="submit" label="Search" icon="pi pi-search" :loading="loading" />
    </form>

    <Message v-if="results && !results.length" severity="secondary" icon="pi pi-info-circle">No assets found</Message>

    <Panel v-for="{ match, affected } in results" :key="match.id" class="result">
      <template #header>
        <span class="result-header">
          <i :class="TYPE_ICON[match.type]" aria-hidden="true" />
          <h3>{{ match.name }}</h3>
          <Tag :value="match.type" :severity="TYPE_SEVERITY[match.type]" />
          <Tag v-if="isDecommissioned(match)" :value="lifecycleOf(match).label" severity="contrast" icon="pi pi-power-off" />
        </span>
      </template>
      <p v-if="match.description" class="description">{{ match.description }}</p>
      <Message v-if="!affected.length" severity="success" icon="pi pi-check-circle" size="small">No services or procedures depend on it</Message>
      <DataTable v-else :value="[match, ...affected]" data-key="id" size="small" striped-rows>
        <Column field="name" header="Affected" />
        <Column header="Type">
          <template #body="{ data }"><Tag :value="data.type" :severity="TYPE_SEVERITY[data.type as keyof typeof TYPE_SEVERITY]" /></template>
        </Column>
        <Column v-if="[match, ...affected].some((asset) => asset.location)" field="location" header="Location" />
        <Column v-if="[match, ...affected].some((asset) => asset.operatingConcept?.disasterRecovery)" header="Disaster recovery">
          <template #body="{ data }">
            <span class="contact">
              {{ (data as Asset).operatingConcept?.disasterRecovery }}
              <a v-if="(data as Asset).operatingConcept?.link" :href="(data as Asset).operatingConcept!.link" target="_blank" rel="noopener"
                >Operating concept</a
              >
            </span>
          </template>
        </Column>
        <Column header="Last review">
          <template #body="{ data }">
            <Tag
              v-if="isReviewOverdue(data as Asset)"
              :value="(data as Asset).lastReviewed ?? 'never'"
              severity="warn"
              icon="pi pi-exclamation-triangle"
              title="Not reviewed for more than a year"
            />
            <template v-else>{{ (data as Asset).lastReviewed }}</template>
          </template>
        </Column>
        <Column header="Lifecycle">
          <template #body="{ data }">{{ lifecycleOf(data as Asset).label }}</template>
        </Column>
        <Column header="Criticality">
          <template #body="{ data }">
            <Tag :value="criticalityOf(data as Asset).label" :severity="RISK_SEVERITY[criticalityOf(data as Asset).risk]" />
          </template>
        </Column>
        <Column header="Schutzbedarf">
          <template #body="{ data }">
            <Tag
              :value="overallProtection((data as Asset).protection).label"
              :severity="RISK_SEVERITY[overallProtection((data as Asset).protection).risk]"
            />
          </template>
        </Column>
        <Column
          v-for="[key, label] in [
            ['mainContact', 'Main contact'],
            ['responsible', 'Responsible'],
            ['supportContact', 'Support']
          ]"
          :key="key"
          :header="label"
        >
          <template #body="{ data }">
            <span class="contact">
              {{ (data[key] as Contact).name }}
              <a v-if="(data[key] as Contact).email" :href="`mailto:${(data[key] as Contact).email}`">{{ (data[key] as Contact).email }}</a>
            </span>
          </template>
        </Column>
        <Column v-if="[match, ...affected].some((asset) => asset.additionalContacts?.length)" header="Further contacts">
          <template #body="{ data }">
            <span v-for="(contact, index) in (data as Asset).additionalContacts" :key="index" class="contact">
              <span
                ><span class="role">{{ contact.role }}:</span> {{ contact.name }}</span
              >
              <a v-if="contact.email" :href="`mailto:${contact.email}`">{{ contact.email }}</a>
            </span>
          </template>
        </Column>
      </DataTable>
    </Panel>
  </section>
</template>

<style scoped>
.query-view {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.hint,
.description {
  margin: 0;
  color: var(--p-text-muted-color);
}

.search {
  display: flex;
  gap: 0.5rem;
}

.field {
  flex: 1;
}

.result-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.result-header .pi {
  color: var(--p-primary-color);
}

.description {
  margin-bottom: 0.75rem;
}

.contact {
  display: flex;
  flex-direction: column;
}

.contact + .contact {
  margin-top: 0.35rem;
}

.role {
  color: var(--p-text-muted-color);
}

.contact a {
  color: var(--p-primary-color);
  font-size: 0.85em;
  text-decoration: none;
}
</style>
