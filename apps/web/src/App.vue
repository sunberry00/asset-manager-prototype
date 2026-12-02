<script setup lang="ts">
import { ApiPersistence } from "./api-persistence";
import FormImporter from "./components/FormImporter.vue";

const persistence = new ApiPersistence();
</script>

<template>
  <main>
    <h1>Atlas</h1>
    <h2>Register asset</h2>
    <FormImporter :persistence="persistence" />
  </main>
</template>
