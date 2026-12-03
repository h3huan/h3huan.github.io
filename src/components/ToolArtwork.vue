<template>
  <div class="tool-print" :data-art="kind" aria-hidden="true">
    <div v-if="kind === 'plot'" class="orbit-print"><i></i><i></i><i></i><i></i></div>
    <div v-else-if="kind === 'comma'" class="comma-print">,,</div>
    <div v-else-if="kind === 'budget'" class="bars-print"><i></i><i></i><i></i><i></i></div>
    <div v-else-if="kind === 'currency'" class="coins-print"><i>¥</i><i>$</i></div>
    <div v-else class="table-print">
      <b>{{ kind === "markdown" ? "#" : "[ ]" }}</b
      ><i></i>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ToolId } from '../i18n/routes'

defineProps<{ kind: ToolId }>()
</script>

<style scoped>
.tool-print {
  --accent: #ede95d;
  --art-ink: #472773;
  flex: none;
  overflow: hidden;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  isolation: isolate;
  background: var(--accent);
  color: var(--art-ink);
  border-radius: 6px;
}
.tool-print[data-art="plot"] {
  --accent: #cbb7ff;
  --art-ink: #372566;
}
.tool-print[data-art="budget"] {
  --accent: #bbe99e;
  --art-ink: #214630;
}
.tool-print[data-art="currency"] {
  --accent: #a9dffa;
  --art-ink: #153e50;
}
.tool-print[data-art="markdown"] {
  --accent: #ffc9d2;
  --art-ink: #772b48;
}
.tool-print[data-art="table"] {
  --accent: #ffcda8;
  --art-ink: #65341d;
}
.tool-print > div {
  scale: var(--print-scale, 1);
}
.tool-print i {
  display: block;
}
.orbit-print {
  width: 148px;
  height: 84px;
  position: relative;
  transform: rotate(-12deg);
}
.orbit-print i {
  position: absolute;
  inset: 0;
  border: 3px solid currentColor;
  border-radius: 50%;
}
.orbit-print i:nth-child(2) {
  transform: rotate(28deg);
}
.orbit-print i:nth-child(3) {
  transform: rotate(57deg);
}
.orbit-print i:nth-child(4) {
  transform: rotate(87deg);
}
.comma-print {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 130px;
  height: 70px;
  font: 900 170px/1 Georgia, serif;
  letter-spacing: -9px;
  text-indent: -10px;
  transform: rotate(-12deg) translateY(-57px);
}
.bars-print {
  display: flex;
  align-items: end;
  gap: 6px;
  height: 84px;
  padding: 0 10px;
  border-bottom: 3px solid;
  transform: rotate(-9deg);
}
.bars-print i {
  background: currentColor;
  width: 22px;
  height: 25%;
}
.bars-print i:nth-child(2) {
  height: 50%;
}
.bars-print i:nth-child(3) {
  height: 70%;
}
.bars-print i:nth-child(4) {
  height: 100%;
}
.coins-print {
  display: flex;
  align-items: center;
  transform: rotate(-12deg);
}
.coins-print i {
  display: grid;
  place-items: center;
  width: 84px;
  aspect-ratio: 1;
  border: 3px solid var(--art-ink);
  border-radius: 50%;
  background: #f7f36b;
  font:
    600 46px/1 Georgia,
    serif;
}
.coins-print i + i {
  margin-left: -15px;
  background: var(--art-ink);
  color: var(--accent);
}
.table-print {
  display: flex;
  align-items: center;
  transform: rotate(-8deg);
}
.table-print b {
  display: grid;
  place-items: center;
  width: 76px;
  height: 68px;
  background: var(--art-ink);
  color: var(--accent);
  font: 600 39px/1 "IBM Plex Mono", Consolas, monospace;
}
.table-print i {
  width: 86px;
  height: 68px;
  margin-left: -4px;
  transform: translateY(9px);
  border: 2px solid currentColor;
  background-color: #fff2cc;
  background-image:
    linear-gradient(to right, currentColor 2px, transparent 2px),
    linear-gradient(to bottom, currentColor 2px, transparent 2px);
  background-size:
    28px 100%,
    100% 17px;
}
</style>
