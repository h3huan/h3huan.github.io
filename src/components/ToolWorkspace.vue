<template>
  <div class="tool-shell" :data-tool="kind">
    <div class="tool-frame">
      <nav class="tool-crumb" aria-label="面包屑">
        <NuxtLink to="/#tools">← 全部工具</NuxtLink><span aria-hidden="true">/</span
        ><span>{{ group }}</span>
      </nav>
      <header class="tool-intro">
        <div class="intro-copy">
          <h1>{{ title }}</h1>
          <p>{{ summary }}</p>
        </div>
        <div class="tool-print" aria-hidden="true">
          <div v-if="kind === 'plot'" class="orbit-print"><i></i><i></i><i></i><i></i></div>
          <div v-else-if="kind === 'comma'" class="comma-print">,,</div>
          <div v-else-if="kind === 'budget'" class="bars-print"><i></i><i></i><i></i><i></i></div>
          <div v-else-if="kind === 'currency'" class="coins-print"><i>¥</i><i>$</i></div>
          <div v-else class="table-print">
            <b>{{ kind === "markdown" ? "#" : "[ ]" }}</b
            ><i></i>
          </div>
        </div>
      </header>
      <slot />
      <div class="tool-resources">
        <details class="tool-guide">
          <summary>使用说明</summary>
          <div class="guide-content"><slot name="guide" /></div>
        </details>
        <slot name="related" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  kind: "comma" | "markdown" | "table" | "budget" | "currency" | "plot";
  title: string;
  summary: string;
  group: string;
}>();
</script>

<style src="../assets/styles/tools.css"></style>
