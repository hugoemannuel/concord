// Templates HTML da Central de Ajuda (/ajuda): início, categoria e artigo.
import { escapeHtml, headings, plainText } from '../devDocs/markdown.mjs'
import { articleKey, articleUrl, CATEGORIES, categoryUrl, FEATURED, SITE } from './catalog.mjs'

const LOGO = '<img src="/favicon.svg?v=3" width="30" height="30" alt="">'
const ICONS = {
  down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  theme: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>',
  basico: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  conta: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/></svg>',
  servidores: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/><path d="M7 7h.01M7 17h.01"/></svg>'
}

const categoryIcon = (catId) => ICONS[catId] ?? ICONS.basico

function searchBox(placeholder, label, extraClass = '') {
  const cls = extraClass ? `busca ${extraClass}` : 'busca'
  return `<div class="${cls}" role="search">${ICONS.search}<input type="search" id="busca" placeholder="${escapeHtml(placeholder)}" aria-label="${escapeHtml(label)}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="achados" aria-autocomplete="list"><ul id="achados" role="listbox" aria-label="Resultados" hidden></ul></div>`
}

function shell({ title, description, canonical, source, headerSearch, content }) {
  const search = headerSearch ? searchBox('Buscar na ajuda', 'Buscar na Central de Ajuda') : ''
  return `<!doctype html>
<html lang="pt-BR">
<head>
<!-- Gerado por scripts/ajuda-docs.mjs a partir de ${escapeHtml(source)}. Mude lá. -->
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="color-scheme" content="light dark">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:type" content="website">
<meta property="og:image" content="${SITE}/icon-512.png">
<link rel="canonical" href="${SITE}${canonical}">
<link rel="icon" href="/favicon.svg?v=3" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=3">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&display=swap">
<link rel="stylesheet" href="/ajuda/ajuda.css">
<script>try{var t=localStorage.getItem('salinha-ajuda-tema');if(t)document.documentElement.dataset.tema=t}catch(e){}</script>
<script type="module" src="/ajuda/ajuda.js"></script>
</head>
<body>
<a class="pular" href="#conteudo">Ir para o conteúdo</a>
<header class="topo">
<a class="logo" href="/" aria-label="Salinha, página inicial">${LOGO}<span>salinha</span></a>
<a class="secao" href="/ajuda/">Central de Ajuda</a>
${search}<button type="button" class="tema" data-tema-botao aria-label="Trocar entre claro e escuro">${ICONS.theme}</button>
</header>
${content}
<footer class="pe"><p><a href="/">Salinha</a> <a href="/dev/">Desenvolvedores</a></p><p><a href="/privacidade.html">Privacidade</a> <a href="/termos.html">Termos de uso</a></p></footer>
<div id="recado" role="status" class="recado" hidden></div>
</body>
</html>
`
}

function renderFeatured(articlesByKey) {
  const items = FEATURED.map((key) => articlesByKey[key]).filter(Boolean)
  if (!items.length) return ''
  const cards = items.map((a) => `<a class="destaque-card" href="${articleUrl(a.categoryId, a.slug)}"><small>${escapeHtml(a.categoryTitle)}</small><strong>${escapeHtml(a.title)}</strong><p>${escapeHtml(a.summary)}</p></a>`).join('')
  return `<section class="bloco" aria-labelledby="titulo-destaques"><h2 id="titulo-destaques">Artigos em destaque</h2><div class="destaques">${cards}</div></section>`
}

export function renderHome(categories, articlesByKey) {
  const cards = categories.map((cat) => {
    const count = cat.articles.length === 1 ? '1 artigo' : `${cat.articles.length} artigos`
    return `<a class="cat-card" href="${categoryUrl(cat.id)}"><span class="cat-ico">${categoryIcon(cat.id)}</span><h3>${escapeHtml(cat.title)}</h3><p>${escapeHtml(cat.description)}</p><span class="contagem">${count}</span></a>`
  }).join('')
  const content = `<section class="hero"><div class="hero-inner"><h1>Como podemos ajudar?</h1><p class="hero-sub">Encontre guias sobre chat, chamadas, perfil e administração de servidores na Salinha.</p>${searchBox('Buscar artigos, recursos ou dúvidas…', 'Buscar na Central de Ajuda', 'busca-hero')}</div></section>
<main id="conteudo" class="home-main" tabindex="-1">
<section class="bloco" aria-labelledby="titulo-categorias"><h2 id="titulo-categorias" class="sr-only">Categorias</h2><div class="categorias">${cards}</div></section>
${renderFeatured(articlesByKey)}
</main>`
  return shell({
    title: 'Central de Ajuda · Salinha',
    description: 'Central de Ajuda da Salinha: guias de primeiros passos, conta, áudio, vídeo e configurações de servidores.',
    canonical: '/ajuda/',
    source: 'docs/ajuda/',
    headerSearch: false,
    content
  })
}

export function renderCategory(category, articles) {
  const list = articles.map((a) => `<li><a class="artigo-card" href="${articleUrl(category.id, a.slug)}"><h2>${escapeHtml(a.title)}</h2><p>${escapeHtml(a.summary)}</p></a></li>`).join('')
  const content = `<main id="conteudo" class="cat-main" tabindex="-1">
<nav class="trilha" aria-label="Caminho"><a href="/ajuda/">Ajuda</a><span aria-hidden="true">›</span><span aria-current="page">${escapeHtml(category.title)}</span></nav>
<div class="cat-head"><span class="cat-ico">${categoryIcon(category.id)}</span><div><h1>${escapeHtml(category.title)}</h1><p class="lead">${escapeHtml(category.description)}</p></div></div>
<ul class="lista-artigos">${list}</ul>
</main>`
  return shell({
    title: `${category.title} · Central de Ajuda · Salinha`,
    description: category.description,
    canonical: categoryUrl(category.id),
    source: `docs/ajuda/${category.id}/`,
    headerSearch: true,
    content
  })
}

function sidebarMenu(currentKey) {
  return CATEGORIES.map((cat) => {
    const items = cat.articles.map((a) => {
      const current = articleKey(cat.id, a.slug) === currentKey ? ' aria-current="page"' : ''
      return `<li><a href="${articleUrl(cat.id, a.slug)}"${current}>${escapeHtml(a.title)}</a></li>`
    }).join('')
    return `<div class="menu-grupo"><a class="menu-cat" href="${categoryUrl(cat.id)}">${escapeHtml(cat.title)}</a><ul>${items}</ul></div>`
  }).join('')
}

function contents(md) {
  const items = headings(md).filter((h) => h.level === 2)
  if (items.length < 2) return ''
  return `<nav class="indice" aria-label="Nesta página"><p>Nesta página</p><ul>${items.map((h) => `<li><a href="#${h.id}">${escapeHtml(h.text)}</a></li>`).join('')}</ul></nav>`
}

function neighbors(category, article, allInCategory) {
  const at = allInCategory.findIndex((a) => a.slug === article.slug)
  const link = (item, label) => (item ? `<a href="${articleUrl(category.id, item.slug)}"><small>${label}</small>${escapeHtml(item.title)}</a>` : '<span></span>')
  return `<nav class="vizinhas" aria-label="Artigos da categoria">${link(allInCategory[at - 1], 'Anterior')}${link(allInCategory[at + 1], 'Próximo')}</nav>`
}

export function renderArticle(category, article, allInCategory, md, body) {
  const headingMatch = /^# (.+)$/m.exec(md)
  const title = headingMatch ? plainText(headingMatch[1]) : article.title
  const key = articleKey(category.id, article.slug)
  const content = `<div class="corpo">
<nav class="menu" aria-label="Central de Ajuda"><details><summary><span>${escapeHtml(article.title)}</span>${ICONS.down}</summary><div class="menu-lista">${sidebarMenu(key)}</div></details></nav>
<main id="conteudo" tabindex="-1">
<nav class="trilha" aria-label="Caminho"><a href="/ajuda/">Ajuda</a><span aria-hidden="true">›</span><a href="${categoryUrl(category.id)}">${escapeHtml(category.title)}</a><span aria-hidden="true">›</span><span aria-current="page">${escapeHtml(title)}</span></nav>
<article>
${body}
</article>
${neighbors(category, article, allInCategory)}
</main>
${contents(md)}
</div>`
  return shell({
    title: `${title} · Central de Ajuda · Salinha`,
    description: article.summary || category.description,
    canonical: articleUrl(category.id, article.slug),
    source: `docs/ajuda/${category.id}/${article.slug}.md`,
    headerSearch: true,
    content
  })
}
