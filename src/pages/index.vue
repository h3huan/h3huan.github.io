<template>
  <div class="home">

    <!-- ── Hero ───────────────────────────────────────── -->
    <section class="hero">
      <div class="hero-inner">
        <h1 class="hero-title">{{ site.name }} {{ t('home.title') }}</h1>
        <p class="hero-sub">{{ t('home.summary') }}</p>
        <a href="#tools" class="hero-cta">{{ t('browse') }} ↓</a>
      </div>
    </section>

    <!-- ── Tool sections ──────────────────────────────── -->
    <div class="page-body" id="tools">

      <!-- 文本 & 格式 -->
      <section class="tool-section">
        <div class="section-head">
          <span class="section-emoji">📝</span>
          <h2 class="section-title">{{ t('textGroup') }}</h2>
          <span class="section-count">{{ t('available', { n: textTools.filter(tool => tool.url).length }) }}</span>
        </div>
        <div class="tool-grid">
          <ToolCard
            v-for="tool in textTools"
            :key="tool.id"
            :icon="tool.icon"
            :title="tool.title"
            :description="tool.description"
            :url="tool.url"
          />
        </div>
      </section>

      <!-- 计算 & 换算 -->
      <section class="tool-section">
        <div class="section-head">
          <span class="section-emoji">🧮</span>
          <h2 class="section-title">{{ t('calcGroup') }}</h2>
          <span class="section-count">{{ t('available', { n: calcTools.filter(tool => tool.url).length }) }}</span>
        </div>
        <div class="tool-grid">
          <ToolCard
            v-for="tool in calcTools"
            :key="tool.id"
            :icon="tool.icon"
            :title="tool.title"
            :description="tool.description"
            :url="tool.url"
          />
        </div>
      </section>

      <!-- 小游戏 & 趣味 -->
      <section class="tool-section games-section" id="games">
        <div class="section-head">
          <span class="section-emoji">🎮</span>
          <h2 class="section-title">{{ t('gamesHeading') }}</h2>
          <span class="section-badge">{{ t('soon') }}</span>
        </div>
        <div class="games-grid">
          <div v-for="n in 5" :key="n" class="game-card">
            <span class="game-icon">🎲</span>
            <span class="game-label">{{ t('soon') }}</span>
          </div>
        </div>
      </section>

    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { ToolId } from '../i18n/routes'
import { useSiteLanguage } from '../i18n/useSiteLanguage'

const site = useSiteConfig()
const { t, link } = useSiteLanguage()
function card(id: ToolId, icon: string) {
  return { id, icon, title: t(`${id}.title`), description: t(`${id}.summary`), url: link(id) }
}
function placeholder(id: string, icon: string) {
  return { id, icon, title: t('building'), description: '', url: '' }
}
const textTools = computed(() => [
  card('comma', '✂️'), card('markdown', '📊'), card('table', '🗂️'),
  placeholder('ph2', '📋'), placeholder('ph3', '🔗'), placeholder('ph4', '📄'),
])
const calcTools = computed(() => [
  card('budget', '🧾'), card('currency', '💱'), card('plot', '📈'), placeholder('ph5', '📐'),
])
</script>

<style scoped>
/* ── Hero ─────────────────────────────────────────────── */
.hero {
  background: linear-gradient(160deg, #eef2ff 0%, #f3f6fb 55%, #f3f6fb 100%);
  border-bottom: 1px solid var(--c-border);
  padding: 4rem var(--page-pad) 3.5rem;
}

.hero-inner {
  max-width: 680px;
  margin: 0 auto;
  text-align: center;
}

.hero-title {
  font-size: clamp(1.75rem, 5vw, 2.75rem);
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: -0.03em;
  color: var(--c-text-1);
  margin-bottom: 1rem;
}

.hero-sub {
  font-size: 1.05rem;
  color: var(--c-text-2);
  line-height: 1.7;
  margin-bottom: 1.75rem;
}

.hero-cta {
  display: inline-block;
  padding: 0.6rem 1.4rem;
  background: var(--c-accent);
  color: #fff;
  border-radius: 99px;
  font-size: 0.9rem;
  font-weight: 600;
  transition: background 0.15s, transform 0.15s;
}
.hero-cta:hover { background: var(--c-accent-dark); transform: translateY(-1px); }

/* ── Page body ────────────────────────────────────────── */
.page-body {
  max-width: var(--page-max);
  margin: 0 auto;
  padding: 2.5rem var(--page-pad) 4rem;
  display: flex;
  flex-direction: column;
  gap: 3rem;
}

/* ── Section ──────────────────────────────────────────── */
.section-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
  margin-bottom: 1.1rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--c-border);
}

.section-emoji { font-size: 1.25rem; line-height: 1; }

.section-title {
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--c-text-1);
  letter-spacing: -0.01em;
}

.section-count {
  margin-left: auto;
  font-size: 0.78rem;
  color: var(--c-text-3);
  background: var(--c-surface-2);
  border: 1px solid var(--c-border);
  padding: 0.15rem 0.55rem;
  border-radius: 99px;
}

.section-badge {
  margin-left: auto;
  font-size: 0.75rem;
  font-weight: 600;
  color: #d97706;
  background: #fffbeb;
  border: 1px solid #fde68a;
  padding: 0.15rem 0.55rem;
  border-radius: 99px;
}

/* ── Tool grid ────────────────────────────────────────── */
.tool-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
  gap: 0.85rem;
}

/* ── Games section ────────────────────────────────────── */
.games-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 0.85rem;
}

.game-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  padding: 2rem 1rem;
  background: var(--c-surface-2);
  border: 2px dashed var(--c-border);
  border-radius: var(--r-lg);
  min-height: 130px;
  opacity: 0.65;
}

.game-icon  { font-size: 2rem; line-height: 1; }
.game-label { font-size: 0.8125rem; color: var(--c-text-3); font-weight: 500; }

/* ── Responsive ───────────────────────────────────────── */
@media (max-width: 640px) {
  .hero { padding: 2.5rem var(--page-pad) 2rem; }
  .page-body { padding: 1.75rem var(--page-pad) 3rem; gap: 2rem; }
  .tool-grid  { grid-template-columns: repeat(2, 1fr); }
  .games-grid { grid-template-columns: repeat(2, 1fr); }
}
</style>
