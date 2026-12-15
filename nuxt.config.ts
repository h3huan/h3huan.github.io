import { alternates, biAlternates, biPath, defaultLanguage, languages, pageIds, pagePath, pagePaths } from './src/i18n/routes'
import englishMessages from './src/i18n/messages/en.json'
import cgPages from './src/cg-pages.json'

const siteName = 'petitool'
const siteUrl = 'https://petitool.com'
const calculatorRedirects = new Map(
  ['', ...languages.map(language => '/' + language.code)].map(prefix => [
    prefix + '/caculate/', prefix + pagePaths.budget,
  ] as const),
)

export default defineNuxtConfig({
  app: {
    head: {
      charset: 'utf-8',
      viewport: 'width=device-width, initial-scale=1',
      titleTemplate: '%s',
      title: siteName,
      htmlAttrs: { lang: defaultLanguage.tag },
      link: [
        { key: 'favicon-ico', rel: 'icon', type: 'image/x-icon', sizes: '16x16 32x32 48x48', href: '/favicon.ico' },
        { key: 'favicon-svg', rel: 'icon', type: 'image/svg+xml', sizes: 'any', href: '/petitool-icon.svg' },
        { key: 'touch-icon', rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
      ],
      meta: [
        { name: 'google-site-verification', content: '2BaYC3W4-flE5M8oCdM-y0E9UP8sPGXuAceqx7rvfFc' },
        { name: 'baidu-site-verification', content: 'codeva-B0fkxOUqXF' },
        { property: 'og:type',      content: 'website' },
        { property: 'og:site_name', content: siteName },
        { name: 'twitter:card',     content: 'summary' },
      ],
    },
    baseURL: '/',
    buildAssetsDir: '/assets/',
  },

  dir: {
    pages: 'src/pages',
    plugins: 'src/plugins',
    assets: 'src/assets',
  },

  hooks: {
    'pages:extend'(pages) {
      for (const page of [...pages]) {
        const id = pageIds.find(id => pagePaths[id].replace(/\/$/, '') === page.path.replace(/\/$/, ''))
        if (!id) continue
        for (const language of languages) {
          pages.push({ ...page, name: page.name + '-' + language.code, path: pagePath(id, language.code) })
        }
      }
    },
  },

  components: [
    { path: '~/src/components', pathPrefix: false }
  ],

  devtools: { enabled: true },

  // nuxt-site-config — 被 sitemap / robots 模块共同读取
  site: {
    url: siteUrl,
    name: siteName,
    description: englishMessages['home.summary'],
    trailingSlash: true,
    defaultLocale: defaultLanguage.tag,
  },

  routeRules: Object.fromEntries(Array.from(calculatorRedirects, ([from, to]) => [
    from, { redirect: { to, statusCode: 301 } },
  ])),
  nitro: {
    hooks: {
      'prerender:generate'(route) {
        const to = calculatorRedirects.get(route.route)
        if (!to) return
        // GitHub Pages serves static files. Keep the query and fragment when following an old bookmark.
        const canonical = new URL(to === pagePaths.budget ? pagePath('budget', defaultLanguage.code) : to, siteUrl).href
        route.contents = `<!doctype html><html><head><meta charset="utf-8"><title>petitool</title>
<link rel="canonical" href="${canonical}">
<script>location.replace(${JSON.stringify(to)} + location.search + location.hash)</script>
<noscript><meta http-equiv="refresh" content="0;url=${to}"></noscript></head><body><a href="${to}">petitool</a></body></html>`
      },
    },
    prerender: {
      // These workspaces publish their own static HTML from public/zh.
      ignore: [/^\/zh\/cg(?:\/|$)/, /^\/(?:[a-z]{2}\/)?bi(?:\/|$)/],
      routes: ['/sitemap.xml', '/robots.txt', ...calculatorRedirects.keys(), ...pageIds.flatMap(id => [pagePaths[id], ...languages.map(l => pagePath(id, l.code))])],
      crawlLinks: true,
    },
  },

  sitemap: {
    autoLastmod: true,
    xsl: false,
    excludeAppSources: true,
    urls: [
      ...languages.map(language => ({ loc: biPath(language.code), alternatives: biAlternates })),
      ...cgPages,
      ...pageIds.flatMap(id => languages.map(language => ({
        loc: pagePath(id, language.code),
        alternatives: alternates(id),
      }))),
    ],
  },

  modules: [
    '@nuxtjs/sitemap',
    'nuxt-simple-robots',
    'nuxt-gtag',
  ],

  gtag: {
    id: 'G-FDSWGE6LGS',
  },
})
