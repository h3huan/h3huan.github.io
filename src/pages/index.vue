<template>
  <div class="home">
    <section class="home-hero">
      <div class="hero-copy">
        <h1 class="hero-title"><span class="hero-brand">{{ site.name }}</span> <span class="hero-name">{{ t('home.title') }}</span></h1>
        <p>{{ t('home.summary') }}</p>
        <a class="hero-cta" href="#tools">{{ t('browse') }} <span aria-hidden="true">↓</span></a>
      </div>
      <div class="hero-art" aria-hidden="true">
        <ToolArtwork kind="plot" class="hero-sheet sheet-plot" />
        <ToolArtwork kind="budget" class="hero-sheet sheet-budget" />
        <ToolArtwork kind="comma" class="hero-sheet sheet-comma" />
      </div>
    </section>

    <div id="tools" class="directory">
      <section v-for="group in toolGroups" :key="group.title" class="tool-group">
        <h2 class="group-title">{{ t(group.title) }}</h2>
        <div class="tool-grid" :class="{ 'tool-grid--pairs': group.tools.length % 2 === 0 }">
          <ToolCard v-for="kind in group.tools" :key="kind" :kind="kind" />
        </div>
      </section>
    </div>

    <section id="games" class="games">
      <h2>{{ t('gamesHeading') }}</h2>
      <p>{{ t('soon') }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { toolGroups } from '../i18n/routes'
import { useSiteLanguage } from '../i18n/useSiteLanguage'

const site = useSiteConfig()
const { t } = useSiteLanguage()
</script>

<style scoped>
.home {
  max-width: 1220px;
  margin: 0 auto;
  padding: 0 clamp(16px, 4vw, 52px) clamp(36px, 5vw, 64px);
  color: #1b1b1b;
}
.home-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  align-items: center;
  gap: clamp(30px, 5vw, 76px);
  padding: clamp(32px, 4.2vw, 60px) 0;
  border-bottom: 1px solid #d9d9d3;
}
.hero-title { font-weight: 650; letter-spacing: -.048em; line-height: 1.07; }
.hero-brand {
  display: block;
  margin-bottom: clamp(12px, 1.5vw, 20px);
  font-size: clamp(56px, 7.1vw, 96px);
  font-weight: 700;
  letter-spacing: -.065em;
  line-height: 1.02;
}
.hero-name { display: block; font-size: clamp(31px, 3.3vw, 46px); text-wrap: balance; }
.hero-copy p {
  max-width: 53ch;
  margin-top: 16px;
  color: #51514b;
  font-size: clamp(15px, 1.22vw, 17px);
  line-height: 1.65;
  text-wrap: balance;
}
.hero-cta {
  display: inline-flex;
  gap: 15px;
  align-items: center;
  min-height: 42px;
  margin-top: 21px;
  padding: 8px 16px;
  border-radius: 7px;
  background: #1b1b1b;
  color: white;
  font-size: 14px;
  font-weight: 650;
}
.hero-cta span { font-size: 18px; line-height: 1; }
.hero-cta:hover { background: #383833; }
.hero-cta:focus-visible { outline: 2px solid #1b1b1b; outline-offset: 4px; }

.hero-art {
  position: relative;
  isolation: isolate;
  aspect-ratio: 1.95;
  overflow: hidden;
  border: 1px solid #deded5;
  border-radius: 12px;
  background: radial-gradient(#cecdc2 1px, transparent 1.1px) 3px 3px / 15px 15px, #f4f3eb;
}
.hero-art .hero-sheet {
  position: absolute;
  border: 1.5px solid #282722;
  border-radius: 6px;
  box-shadow: 3px 4px 0 #282722;
}
.sheet-plot {
  --print-scale: 1.18;
  left: 7%; top: 18%; width: 49%; height: 66%;
  transform: rotate(-12deg);
}
.sheet-budget {
  --print-scale: .96;
  left: 54%; top: 9%; width: 32%; height: 52%;
  transform: rotate(11deg);
}
.sheet-comma {
  --print-scale: .86;
  left: 53%; top: 47%; width: 35%; height: 44%;
  transform: rotate(-6deg);
}
.directory, .games { scroll-margin-top: 80px; }
.tool-group { margin-top: clamp(25px, 3vw, 40px); }
.group-title, .games h2 {
  font-size: clamp(21px, 2.3vw, 30px);
  line-height: 1.25;
  letter-spacing: -.045em;
  font-weight: 650;
}
.tool-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 14px;
}
@media (min-width: 681px) {
  .tool-grid--pairs { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.games {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 18px;
  margin-top: clamp(30px, 4vw, 54px);
  padding-top: 19px;
  border-top: 1px solid #d9d9d3;
}
.games h2 { font-size: 18px; }
.games p { color: #62625c; font-size: 14px; }
@media (min-width: 681px) and (max-width: 890px) {
  .sheet-plot { --print-scale: .82; }
  .sheet-budget { --print-scale: .68; }
  .sheet-comma { --print-scale: .65; }
}
@media (max-width: 680px) {
  .home-hero { grid-template-columns: 1fr; gap: 22px; padding: 27px 0 24px; }
  .hero-art { width: 100%; height: clamp(136px, 36vw, 194px); aspect-ratio: auto; }
  .hero-copy p { margin-top: 10px; }
  .hero-cta { margin-top: 14px; }
  .sheet-plot { --print-scale: .62; }
  .sheet-budget { --print-scale: .58; top: 12%; }
  .sheet-comma { --print-scale: .61; }
  .tool-grid { grid-template-columns: 1fr; gap: 8px; margin-top: 11px; }
  .directory, .games { scroll-margin-top: 96px; }
}
</style>
