<script setup lang="ts">
import Menubar from "primevue/menubar";
import type { MenuItem } from "primevue/menuitem";
import { computed, ref } from "vue";
import { ApiPersistence } from "./api-persistence";
import FormImporter from "./components/FormImporter.vue";
import QueryView from "./components/QueryView.vue";

const persistence = new ApiPersistence();
const view = ref<"query" | "import">("query");

const items = computed<MenuItem[]>(() => [
  { key: "query", label: "Search", icon: "pi pi-search", command: () => (view.value = "query") },
  { key: "import", label: "Register asset", icon: "pi pi-plus-circle", command: () => (view.value = "import") }
]);
</script>

<template>
  <header>
    <Menubar :model="items" aria-label="Main">
      <template #start>
        <span class="brand">
          <i class="pi pi-sitemap" aria-hidden="true" />
          <h1>Atlas</h1>
        </span>
      </template>
      <template #item="{ item, props }">
        <a v-bind="props.action" :class="{ active: item.key === view }" :aria-current="item.key === view ? 'page' : undefined">
          <i :class="item.icon" aria-hidden="true" />
          <span>{{ item.label }}</span>
        </a>
      </template>
      <template #end>
        <span class="subtitle">IMI asset manager prototype</span>
      </template>
    </Menubar>
  </header>
  <main>
    <QueryView v-if="view === 'query'" :persistence="persistence" />
    <FormImporter v-else :persistence="persistence" />
  </main>
</template>

<style scoped>
header {
  position: sticky;
  top: 0;
  z-index: 1;
}

:deep(.p-menubar) {
  border-radius: 0;
  border-width: 0 0 1px;
  padding: 0.5rem 1.5rem;
}

.brand {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-right: 1.5rem;
  color: var(--p-primary-color);
}

.brand .pi {
  font-size: 1.4rem;
}

.brand h1 {
  font-size: 1.4rem;
}

a.active,
a.active .pi {
  color: var(--p-primary-color);
  font-weight: 600;
}

.subtitle {
  color: var(--p-text-muted-color);
}

main {
  max-width: 72rem;
  margin: 0 auto;
  padding: 1.5rem;
}
</style>
