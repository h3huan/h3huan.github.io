<template>
  <div id="app-root" :class="{ 'tool-site': pageId !== 'home' }">
    <header class="site-header">
      <div class="header-inner">
        <NuxtLink :to="link('home')" class="site-logo">
          <span class="logo-mark">🧰</span>
          <span class="logo-name">{{ site.name }}</span>
        </NuxtLink>
        <nav class="site-nav">
          <NuxtLink :to="link('home')" class="nav-link" active-class="" exact-active-class="nav-link--active">{{ t('homeNav') }}</NuxtLink>
          <NuxtLink :to="link('home') + '#tools'" class="nav-link">{{ t('toolsNav') }}</NuxtLink>
          <NuxtLink :to="link('home') + '#games'" class="nav-link">{{ t('gamesNav') }}</NuxtLink>
          <LanguageMenu />
        </nav>
      </div>
    </header>

    <main class="site-main">
      <NuxtPage />
    </main>

    <footer class="site-footer">
      <div class="footer-inner">
        <span class="footer-brand"><span v-if="pageId === 'home'" aria-hidden="true">🧰 </span>{{ site.name }}</span>
        <span class="footer-copy">© 2025 · {{ t('footer') }}</span>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { alternates, languages } from './src/i18n/routes'
import { useSiteLanguage } from './src/i18n/useSiteLanguage'

const site = useSiteConfig()
const { pageId, language, t, link } = useSiteLanguage()
useHead(() => {
  const id = pageId.value
  const lang = language.value
  const canonical = new URL(link(id), site.url).href
  const title = t(`${id}.seo`) + ' | ' + site.name
  const description = t(`${id}.summary`)
  const variants = alternates(id)
  const rootUrl = new URL('/', site.url).href
  const websiteId = rootUrl + '#website'
  const page = {
    ...(id === 'home' ? { '@type': 'WebPage', name: title } : {
      '@type': 'WebApplication', name: t(`${id}.title`),
      applicationCategory: 'UtilitiesApplication', operatingSystem: 'Web', isAccessibleForFree: true,
    }),
    '@id': canonical + '#page', url: canonical, inLanguage: lang.tag, description,
    isPartOf: { '@id': websiteId },
  }
  return {
    title,
    htmlAttrs: { lang: lang.tag },
    link: [
      { key: 'canonical', rel: 'canonical', href: canonical },
      ...variants.map(item => ({ key: 'alt-' + item.hreflang, rel: 'alternate', hreflang: item.hreflang, href: new URL(item.href, site.url).href })),
    ],
    meta: [
      { name: 'description', content: description },
      { property: 'og:title', content: title }, { property: 'og:description', content: description },
      { property: 'og:url', content: canonical }, { property: 'og:locale', content: lang.og },
      ...languages.filter(other => other.code !== lang.code).map(other => ({
        key: 'og-locale-' + other.code, property: 'og:locale:alternate', content: other.og,
      })),
      { name: 'twitter:title', content: title }, { name: 'twitter:description', content: description },
    ],
    script: [{
      key: 'page-schema', type: 'application/ld+json',
      textContent: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': id === 'home' ? [{
          '@type': 'WebSite', '@id': websiteId, name: site.name, url: rootUrl,
          inLanguage: languages.map(other => other.tag),
        }, page] : [page],
      }),
    }],
  }
})
</script>

<style>
/* ── Global reset & base ────────────────────────────── */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
html { font-size: 16px; scroll-behavior: smooth; }
body {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI',
    'PingFang SC', 'Microsoft YaHei', sans-serif;
  background: var(--c-bg);
  color: var(--c-text-1);
  line-height: 1.65;
  -webkit-font-smoothing: antialiased;
  min-height: 100vh;
}
a { color: inherit; text-decoration: none; }
button { font-family: inherit; cursor: pointer; }
img { display: block; max-width: 100%; }

/* ── Design tokens ──────────────────────────────────── */
:root {
  --c-bg:          #f3f6fb;
  --c-surface:     #ffffff;
  --c-surface-2:   #f8fafc;
  --c-border:      #dde3ed;
  --c-border-hi:   #a5b4fc;

  --c-text-1:      #111827;
  --c-text-2:      #4b5563;
  --c-text-3:      #9ca3af;

  --c-accent:      #4361ee;
  --c-accent-dark: #3451d1;
  --c-accent-bg:   #eef2ff;
  --c-accent-muted:#c7d2fe;

  --c-success:     #059669;
  --c-success-bg:  #d1fae5;
  --c-danger:      #dc2626;
  --c-danger-bg:   #fee2e2;

  --r-sm:   6px;
  --r-md:   10px;
  --r-lg:   14px;
  --r-xl:   20px;

  --shadow-xs: 0 1px 3px rgba(0,0,0,0.06);
  --shadow-sm: 0 2px 8px rgba(0,0,0,0.07);
  --shadow-md: 0 6px 20px rgba(0,0,0,0.09);

  --page-max:  1260px;
  --page-pad:  1.5rem;
}

/* ── App shell ──────────────────────────────────────── */
#app-root {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}
.site-main { flex: 1; }
</style>

<style scoped>
/* ── Header ─────────────────────────────────────────── */
.site-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: rgba(255,255,255,0.88);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--c-border);
}

.header-inner {
  max-width: var(--page-max);
  margin: 0 auto;
  padding: 0 var(--page-pad);
  height: 54px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.site-logo {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-weight: 700;
  font-size: 1.05rem;
  color: var(--c-text-1);
  letter-spacing: -0.02em;
  flex-shrink: 0;
}
.logo-mark { font-size: 1.2rem; line-height: 1; }

.site-nav {
  display: flex;
  align-items: center;
  gap: 0.15rem;
}

.nav-link {
  padding: 0.3rem 0.7rem;
  border-radius: var(--r-md);
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--c-text-2);
  transition: color 0.15s, background 0.15s;
}
.nav-link:hover { color: var(--c-text-1); background: var(--c-surface-2); }
.nav-link--active { color: var(--c-accent); background: var(--c-accent-bg); }

.tool-site { background: #fff; }
.tool-site .site-header { background: #fff; border-color: #d9d9d3; }
.tool-site .header-inner { max-width: 1220px; padding-inline: clamp(16px, 4vw, 52px); height: 58px; }
.tool-site .site-logo { gap: 8px; font-size: 23px; font-weight: 700; letter-spacing: -.065em; color: #1b1b1b; }
.tool-site .logo-mark { display: none; }
.tool-site .logo-name { display: inline; }
.tool-site .nav-link { color: #252522; }
.tool-site .nav-link:hover { color: #111; background: #f1f1ed; }

/* ── Footer ─────────────────────────────────────────── */
.site-footer {
  border-top: 1px solid var(--c-border);
  background: var(--c-surface);
  padding: 1.1rem var(--page-pad);
}
.footer-inner {
  max-width: var(--page-max);
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}
.footer-brand { font-size: 0.875rem; font-weight: 600; color: var(--c-text-2); }
.footer-copy  { font-size: 0.8125rem; color: var(--c-text-3); }
.tool-site .site-footer { padding-inline: 0; border-color: #d9d9d3; }
.tool-site .footer-inner { max-width: 1220px; padding-inline: clamp(16px, 4vw, 52px); }
.tool-site .footer-brand { color: #252522; }
.tool-site .footer-copy { color: #62625c; }

.site-nav { min-width: 0; }
@media (max-width: 700px) {
  .header-inner, .tool-site .header-inner { height: auto; min-height: 54px; flex-wrap: wrap; gap: 4px 10px; padding-block: 6px; }
  .site-nav { flex-wrap: wrap; margin-left: auto; justify-content: flex-end; }
  .site-nav .nav-link { padding-inline: 5px; }
}

/* ── Responsive ─────────────────────────────────────── */
@media (max-width: 480px) {
  .logo-name { display: none; }
  .nav-link  { padding: 0.3rem 0.5rem; font-size: 0.8125rem; }
}
</style>
