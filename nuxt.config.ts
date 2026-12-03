import { alternates, languages, pageIds, pagePath, pagePaths } from './src/i18n/routes'

const siteName = 'petitool'

export default defineNuxtConfig({
  app: {
    head: {
      charset: 'utf-8',
      viewport: 'width=device-width, initial-scale=1',
      titleTemplate: '%s',
      title: siteName,
      htmlAttrs: { lang: 'zh-CN' },
      meta: [
        { name: 'google-site-verification', content: '2BaYC3W4-flE5M8oCdM-y0E9UP8sPGXuAceqx7rvfFc' },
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
    url: 'https://petitool.com',
    name: siteName,
    description: `${siteName} 提供免费的在线工具，支持文本分隔、Markdown 与 Excel 表格转换、预算记账、汇率换算和函数绘图。`,
    trailingSlash: true,
    defaultLocale: 'zh-CN',
  },

  // 强制 Nitro 在 nuxi generate 时预渲染这两个动态服务路由
  // 缺少这一步会导致 GitHub Pages 找不到文件、回退到 HTML 404 页面，
  // 进而使 Content-Type 变为 text/html 而非 application/xml
  nitro: {
    prerender: {
      routes: ['/sitemap.xml', '/robots.txt', ...pageIds.flatMap(id => [pagePaths[id], ...languages.map(l => pagePath(id, l.code))])],
      crawlLinks: true,
    },
  },

  sitemap: {
    autoLastmod: true,
    xsl: false,
    excludeAppSources: true,
    urls: pageIds.flatMap(id => languages.map(language => ({
      loc: pagePath(id, language.code),
      alternatives: alternates(id),
    }))),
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
