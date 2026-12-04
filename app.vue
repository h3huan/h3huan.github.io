<template>
  <div id="app-root">
    <header class="site-header">
      <div class="header-inner">
        <NuxtLink :to="link('home')" class="site-logo" :aria-label="site.name">
          <img class="compact-mark" src="/petitool-icon.svg" alt="" width="34" height="34" />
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
        <span class="footer-brand">{{ site.name }}</span>
        <span class="footer-copy">© 2025 · {{ t('footer') }}</span>
        <address class="footer-contact">
          {{ t('footerContact') }}
          <a href="mailto:qeaxue@gmail.com">qeaxue@gmail.com</a>
        </address>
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
      applicationCategory: id === 'snake' ? 'GameApplication' : 'UtilitiesApplication',
      operatingSystem: 'Web', isAccessibleForFree: true,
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
      ...(id === 'home' && lang.code === 'en' ? [{
        name: 'keywords',
        content: 'free online tools, image compressor, ICO generator, JSON tree viewer, CSV converter, unit converter, currency converter, function grapher',
      }] : []),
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
  background: #fff;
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
.site-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: #fff;
  border-bottom: 1px solid #d9d9d3;
}
.header-inner, .footer-inner {
  max-width: 1220px;
  margin: 0 auto;
  padding-inline: clamp(16px, 4vw, 52px);
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.header-inner { min-height: 58px; gap: 1rem; }
.site-logo { flex: none; display: flex; align-items: center; color: #1b1b1b; font-size: 23px; font-weight: 700; letter-spacing: -.065em; }
.compact-mark { display: none; }
.site-nav { display: flex; min-width: 0; align-items: center; gap: .15rem; }
.nav-link {
  padding: .3rem .7rem;
  border-radius: var(--r-md);
  color: #252522;
  font-size: .875rem;
  font-weight: 500;
}
.nav-link:hover, .nav-link--active { background: #f1f1ed; color: #111; }
.site-logo:focus-visible, .nav-link:focus-visible { outline: 2px solid #252522; outline-offset: 2px; }
.site-footer { padding-block: 1.1rem; background: #fff; border-top: 1px solid #d9d9d3; }
.footer-inner { flex-wrap: wrap; gap: .5rem 1rem; }
.footer-brand { color: #252522; font-size: .875rem; font-weight: 650; }
.footer-copy, .footer-contact { color: #62625c; font-size: .8125rem; }
.footer-contact { display: flex; flex-wrap: wrap; gap: .35rem; font-style: normal; }
.footer-contact a { color: #252522; text-decoration: underline; text-underline-offset: .16em; }
@media (max-width: 700px) {
  .header-inner { min-height: 54px; flex-wrap: wrap; gap: 4px 10px; padding-block: 6px; }
  .site-nav { flex-wrap: wrap; margin-left: auto; justify-content: flex-end; }
  .nav-link { padding-inline: 5px; }
}
@media (max-width: 480px) {
  .logo-name { display: none; }
  .compact-mark { display: block; }
  .nav-link { font-size: .8125rem; }
}
</style>
