<template>
  <div class="tool-print" :data-art="kind" aria-hidden="true">
    <div v-if="kind === 'plot'" class="orbit-print"><i></i><i></i><i></i><i></i></div>
    <div v-else-if="kind === 'comma'" class="comma-print">,,</div>
    <div v-else-if="kind === 'budget'" class="bars-print"><i></i><i></i><i></i><i></i></div>
    <div v-else-if="kind === 'currency'" class="coins-print"><i>¥</i><i>$</i></div>
    <div v-else-if="kind === 'units'" class="handset-print"><i></i><i></i></div>
    <div v-else-if="kind === 'snake'" class="snake-print"><i></i><b></b></div>
    <div v-else-if="kind === 'compress'" class="photo-print"><i></i></div>
    <div v-else-if="kind === 'ico'" class="pixel-print"><i></i></div>
    <div v-else-if="kind === 'csvclean'" class="csv-print"><b>CSV</b><i></i></div>
    <div v-else-if="kind === 'jsontree'" class="tree-print"><b>{ }</b><i></i><i></i></div>
    <div v-else-if="kind === 'crypto'" class="lock-print"><i></i></div>
    <div v-else class="table-print">
      <b>{{ kind === "markdown" ? "#" : "[ ]" }}</b
      ><i></i>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { DirectoryId } from '../i18n/routes'

defineProps<{ kind: DirectoryId }>()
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
.tool-print[data-art="units"] {
  --accent: #cbd7a9;
  --art-ink: #303b32;
}
.tool-print[data-art="snake"] { --accent: #c0cf92; --art-ink: #2c4027; }
.tool-print[data-art="jsontree"] { --accent: #bed3ff; --art-ink: #253970; }
.tool-print[data-art="crypto"] { --accent: #ffcf93; --art-ink: #633527; }
.lock-print { position: relative; width: 83px; height: 89px; transform: rotate(8deg); }
.lock-print::before {
  content: ''; position: absolute; left: 17px; top: 0; width: 43px; height: 44px;
  border: 5px solid; border-radius: 25px 25px 0 0;
}
.lock-print i {
  position: absolute; inset: 33px 0 0; border: 3px solid; border-radius: 5px;
  background: #fff2cd; box-shadow: 4px 4px currentColor;
}
.lock-print i::after {
  content: ''; position: absolute; inset: 9px 0;
  background: radial-gradient(circle, currentColor 7px, transparent 8px) center top / 20px 19px no-repeat,
    linear-gradient(currentColor, currentColor) center 13px / 6px 15px no-repeat;
}
.tree-print { position: relative; width: 110px; height: 88px; transform: rotate(-6deg); }
.tree-print b, .tree-print i {
  position: absolute; border: 3px solid; background: #f5f3df;
  box-shadow: 3px 3px var(--art-ink);
}
.tree-print b { top: 1px; left: 3px; padding: 0 8px; font: bold 28px/1 Consolas, monospace; }
.tree-print i { left: 59px; top: 40px; width: 38px; height: 14px; }
.tree-print i:last-child { top: 69px; }
.tree-print::before, .tree-print::after {
  content: ''; position: absolute; left: 23px; width: 38px; height: 13px;
  border: solid currentColor; border-width: 0 0 3px 3px; top: 32px;
}
.tree-print::after { top: 45px; height: 30px; }
.snake-print {
  position: relative;
  width: 102px;
  height: 79px;
  border: 4px solid;
  background: radial-gradient(#84965c 1px, transparent 1.5px) 0 0 / 8px 8px, #d8e7ae;
  box-shadow: 4px 4px currentColor;
}
.snake-print i {
  position: absolute;
  left: 12px;
  top: 23px;
  width: 9px;
  height: 9px;
  background: currentColor;
  box-shadow: 0 11px, 0 22px, 11px 22px, 22px 22px, 33px 22px,
    33px 11px, 33px 0, 33px -11px, 44px -11px, 55px -11px;
}
.snake-print b {
  position: absolute;
  right: 10px;
  top: 37px;
  width: 9px;
  height: 9px;
  border: 3px solid;
}
.handset-print {
  position: relative;
  width: 64px;
  height: 94px;
  padding: 15px 7px 8px;
  color: var(--art-ink);
  border: 3px solid;
  border-radius: 14px 14px 18px 18px;
  background: #96a29c;
  box-shadow: 3px 3px currentColor;
  transform: rotate(-12deg);
}
.handset-print::before {
  content: "";
  position: absolute;
  top: 5px;
  left: 21px;
  width: 15px;
  height: 3px;
  border-radius: 2px;
  background: currentColor;
}
.handset-print i:first-child {
  height: 28px;
  border: 2px solid;
  background: repeating-linear-gradient(90deg, currentColor 0 2px, transparent 2px 6px) 4px 4px / 32px 9px no-repeat, #d7e8a4;
}
.handset-print i:last-child {
  height: 27px;
  margin: 6px 3px 0;
  background:
    linear-gradient(currentColor 0 0) center top / 16px 5px no-repeat,
    radial-gradient(ellipse 4px 2px at center, currentColor 90%, transparent) center 10px / 12px 7px repeat-x,
    radial-gradient(ellipse 4px 2px at center, currentColor 90%, transparent) center 18px / 12px 7px repeat-x;
}
.tool-print[data-art="markdown"] {
  --accent: #ffc9d2;
  --art-ink: #772b48;
}
.tool-print[data-art="table"] {
  --accent: #ffcda8;
  --art-ink: #65341d;
}
.tool-print[data-art="csvclean"] { --accent: #aad9d6; --art-ink: #174944; }
.csv-print {
  display: grid;
  grid-template-rows: auto 1fr;
  width: 85px;
  height: 84px;
  border: 3px solid;
  padding: 6px 9px 9px;
  background: #ecf6df;
  box-shadow: 5px 5px var(--accent), 8px 8px currentColor;
  transform: rotate(7deg);
}
.csv-print b { font: 700 22px/1.1 Consolas, monospace; }
.csv-print i {
  margin-top: 5px;
  border: 2px solid;
  background:
    linear-gradient(90deg, transparent 33%, currentColor 33% 36%, transparent 36% 66%, currentColor 66% 69%, transparent 69%),
    repeating-linear-gradient(0deg, transparent 0 9px, currentColor 9px 11px);
}
.tool-print[data-art="compress"] {
  --accent: #a6e8d6;
  --art-ink: #184f4a;
}
.tool-print[data-art="ico"] {
  --accent: #b5cfff;
  --art-ink: #263967;
}
.photo-print {
  position: relative;
  width: 106px;
  height: 70px;
  border: 3px solid;
  background: #eaf9d6;
  box-shadow: 5px 5px var(--accent), 8px 8px currentColor;
  transform: rotate(-9deg);
}
.photo-print::before {
  content: "";
  position: absolute;
  left: 12px;
  top: 9px;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: currentColor;
}
.photo-print i {
  position: absolute;
  inset: 12px 4px 4px;
  background: currentColor;
  clip-path: polygon(0 100%, 32% 36%, 48% 64%, 72% 8%, 100% 100%);
}
.pixel-print {
  display: grid;
  place-items: center;
  width: 82px;
  height: 82px;
  padding: 9px;
  transform: rotate(7deg);
  background:
    linear-gradient(currentColor, currentColor) left top / 20px 3px,
    linear-gradient(currentColor, currentColor) left top / 3px 20px,
    linear-gradient(currentColor, currentColor) right bottom / 20px 3px,
    linear-gradient(currentColor, currentColor) right bottom / 3px 20px;
  background-repeat: no-repeat;
}
.pixel-print i {
  width: 100%;
  height: 100%;
  background: currentColor;
  clip-path: polygon(0 0, 20% 0, 20% 12%, 36% 12%, 36% 24%, 52% 24%, 52% 36%, 68% 36%, 68% 48%, 84% 48%, 84% 60%, 58% 60%, 58% 72%, 70% 72%, 70% 88%, 54% 88%, 54% 76%, 42% 76%, 42% 62%, 30% 62%, 30% 72%, 16% 72%, 16% 84%, 0 84%);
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
