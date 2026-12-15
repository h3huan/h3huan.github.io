import { mkdir, readFile, writeFile } from 'node:fs/promises'

const locales = JSON.parse(
  await readFile(
    new URL('../src/petitbi-locales.json', import.meta.url),
    'utf8',
  ),
)
const template = await readFile(
  new URL('./petitbi.html', import.meta.url),
  'utf8',
)
const site = 'https://petitool.com'
const alternatives = Object.entries(locales)
  .map(
    ([code, { tag }]) =>
      `  <link rel="alternate" hreflang="${tag}" href="${site}/${code}/bi/">`,
  )
  .concat(`  <link rel="alternate" hreflang="x-default" href="${site}/bi/">`)
  .join('\n')

async function publish(path, body) {
  const directory = new URL(`../public/${path}/`, import.meta.url)
  await mkdir(directory, { recursive: true })
  await writeFile(new URL('index.html', directory), body)
}

function escape(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
}

for (const [code, { tag, title, description }] of Object.entries(locales)) {
  const values = {
    lang: tag,
    code,
    title: escape(title),
    description: escape(description),
    canonical: `${site}/${code}/bi/`,
    alternates: alternatives,
    catalog:
      code === 'zh'
        ? ''
        : `  <script defer src="/zh/bi/lang/${code}.js?v=8"></script>\n`,
  }
  await publish(
    `${code}/bi`,
    template.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key]),
  )
}

await publish(
  'bi',
  `<!doctype html>
<html lang="en"><head><meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>petitBI · Online BI Dashboard</title>
  <link rel="canonical" href="${site}/en/bi/">
${alternatives}
  <script>
    const supported = ${JSON.stringify(Object.keys(locales))}
    let preference
    try { preference = localStorage.getItem('petitool-language') } catch {}
    const lang = [preference, ...(navigator.languages || []), navigator.language]
      .map(value => value?.toLowerCase().split(/[-_]/)[0])
      .find(value => supported.includes(value)) || 'en'
    location.replace('/' + lang + '/bi/' + location.search + location.hash)
  </script>
</head><body><a href="/en/bi/">Open petitBI</a></body></html>
`,
)
