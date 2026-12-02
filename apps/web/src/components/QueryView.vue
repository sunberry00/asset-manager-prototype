<script setup lang="ts">
import { createQuery, type Contact, type Persistence, type QueryResult } from "core";
import { ref } from "vue";

const props = defineProps<{ persistence: Persistence }>();

const query = createQuery(props.persistence);
const text = ref("");
const results = ref<QueryResult[] | undefined>();

async function search(): Promise<void> {
  results.value = await query.search(text.value);
}

function format(contact: Contact): string {
  return contact.email ? `${contact.name} <${contact.email}>` : contact.name;
}
</script>

<template>
  <section class="query-view">
    <form role="search" @submit.prevent="search">
      <input v-model="text" name="query" placeholder="Name or version, for example PHP 8.4" />
      <button type="submit">Search</button>
    </form>
    <p v-if="results && !results.length">No assets found</p>
    <article v-for="{ match, affected } in results" :key="match.id">
      <h3>{{ match.name }} ({{ match.type }})</h3>
      <p v-if="!affected.length">No services or procedures depend on it</p>
      <table v-else>
        <thead>
          <tr>
            <th>Affected</th>
            <th>Type</th>
            <th>Main contact</th>
            <th>Responsible</th>
            <th>Support</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="asset in [match, ...affected]" :key="asset.id">
            <td>{{ asset.name }}</td>
            <td>{{ asset.type }}</td>
            <td>{{ format(asset.mainContact) }}</td>
            <td>{{ format(asset.responsible) }}</td>
            <td>{{ format(asset.supportContact) }}</td>
          </tr>
        </tbody>
      </table>
    </article>
  </section>
</template>
