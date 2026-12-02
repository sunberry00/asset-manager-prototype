<script setup lang="ts">
import { ref } from "vue";
import { ApiPersistence } from "./api-persistence";
import FormImporter from "./components/FormImporter.vue";
import QueryView from "./components/QueryView.vue";

const persistence = new ApiPersistence();
const view = ref<"query" | "import">("query");
</script>

<template>
  <main>
    <h1>Atlas</h1>
    <nav>
      <button type="button" :aria-pressed="view === 'query'" @click="view = 'query'">Search</button>
      <button type="button" :aria-pressed="view === 'import'" @click="view = 'import'">Register asset</button>
    </nav>
    <QueryView v-if="view === 'query'" :persistence="persistence" />
    <FormImporter v-else :persistence="persistence" />
  </main>
</template>
