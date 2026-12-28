// Tudo que scripts/ajuda-docs.mjs grava em site/ajuda, como { arquivo: conteúdo }.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { headings, plainText, toHtml } from '../devDocs/markdown.mjs'
import { ROOT } from '../run.mjs'
import { articleKey, articleUrl, CATEGORIES } from './catalog.mjs'
import { renderArticle, renderCategory, renderHome } from './template.mjs'

const readArticleMd = (catId, slug) =>
  readFileSync(path.join(ROOT, 'docs/ajuda', catId, `${slug}.md`), 'utf8').replaceAll('\r\n', '\n')

const cleanText = (md) =>
  plainText(md).replace(/^#+ .*$/gm, '').replace(/[|#>\-:]+/g, ' ').replace(/\s+/g, ' ').trim()

/** Primeiro parágrafo após `# Título`, usado em cartões e meta description. */
export function extractSummary(md) {
  const afterTitle = md.replace(/^# .+\n?/, '').trim()
  const blocks = afterTitle.split(/\n{2,}/)
  for (const block of blocks) {
    const trimmed = block.trim()
    if (!trimmed || /^(?:#|```|>|\||[-*] |\d+\. |:::|!\[)/.test(trimmed)) continue
    const text = plainText(trimmed).replace(/\s+/g, ' ').trim()
    if (text) return text.length > 220 ? `${text.slice(0, 217).trimEnd()}…` : text
  }
  return ''
}

/** Entradas de busca: o artigo principal e cada seção h2. */
function searchIndex(category, article, md) {
  const text = md.replace(/^```[\s\S]*?^```/gm, '')
  const [intro, ...sections] = text.split(/^(?=## )/m)
  const baseUrl = articleUrl(category.id, article.slug)
  const entry = (body, title, hash) => ({
    title,
    category: category.title,
    url: hash ? `${baseUrl}#${hash}` : baseUrl,
    text: cleanText(body).slice(0, 1500)
  })
  return [
    entry(intro, article.title, ''),
    ...sections.flatMap((section) => {
      const [head] = headings(section)
      return head ? [entry(section, `${article.title} — ${head.text}`, head.id)] : []
    })
  ]
}

function loadCategory(category) {
  const articles = category.articles.map((meta) => {
    const md = readArticleMd(category.id, meta.slug)
    const body = toHtml(md)
    const summary = extractSummary(md)
    const article = { ...meta, categoryId: category.id, categoryTitle: category.title, summary }
    return { article, md, body, index: searchIndex(category, article, md) }
  })
  return { category, articles }
}

export function outputs() {
  const loaded = CATEGORIES.map(loadCategory)
  const articlesByKey = Object.fromEntries(
    loaded.flatMap(({ category, articles }) =>
      articles.map(({ article }) => [articleKey(category.id, article.slug), article])
    )
  )
  const files = {
    'index.html': renderHome(CATEGORIES, articlesByKey)
  }
  for (const { category, articles } of loaded) {
    const allInCategory = articles.map((item) => item.article)
    files[`${category.id}/index.html`] = renderCategory(category, allInCategory)
    for (const { article, md, body } of articles) {
      files[`${category.id}/${article.slug}/index.html`] = renderArticle(category, article, allInCategory, md, body)
    }
  }
  const index = loaded.flatMap(({ articles }) => articles.flatMap((item) => item.index))
  files['busca.json'] = `${JSON.stringify(index)}\n`
  return files
}
