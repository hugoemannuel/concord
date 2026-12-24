// A página em volta do texto: cabeçalho, menu, busca e o índice do lado.
import { escapeHtml, headings, plainText } from './markdown.mjs'
import { markdownUrl, PAGES, pageUrl, SITE } from './pages.mjs'

const LOGO = '<img src="/favicon.svg?v=3" width="30" height="30" alt="">'
const ICONS = {
  down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></svg>',
  theme: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>'
}

const menu = (slug) =>
  PAGES.map((p) => `<li><a href="${pageUrl(p.slug)}"${p.slug === slug ? ' aria-current="page"' : ''}>${p.menu}</a></li>`).join('')

function contents(md) {
  const items = headings(md).filter((h) => h.level === 2)
  if (items.length < 2) return ''
  return `<nav class="indice" aria-label="Nesta página"><p>Nesta página</p><ul>${items.map((h) => `<li><a href="#${h.id}">${escapeHtml(h.text)}</a></li>`).join('')}</ul></nav>`
}

/** Página anterior e seguinte, no pé. */
function neighbors(slug) {
  const at = PAGES.findIndex((p) => p.slug === slug)
  const link = (page, label) => (page ? `<a href="${pageUrl(page.slug)}"><small>${label}</small>${page.menu}</a>` : '<span></span>')
  return `<nav class="vizinhas" aria-label="Outras páginas">${link(PAGES[at - 1], 'Anterior')}${link(PAGES[at + 1], 'Próxima')}</nav>`
}

export function renderPage(page, md, body) {
  const title = plainText(/^# (.+)$/m.exec(md)[1])
  const tab = page.slug ? `${title} · Salinha para desenvolvedores` : 'Salinha para desenvolvedores'
  return `<!doctype html>
<html lang="pt-BR">
<head>
<!-- Gerado por scripts/dev-docs.mjs a partir de docs/dev/${page.source}. Mude lá. -->
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(tab)}</title>
<meta name="description" content="${escapeHtml(page.about)}">
<meta name="color-scheme" content="light dark">
<meta property="og:title" content="${escapeHtml(tab)}">
<meta property="og:description" content="${escapeHtml(page.about)}">
<meta property="og:type" content="website">
<meta property="og:image" content="${SITE}/icon-512.png">
<link rel="canonical" href="${SITE}${pageUrl(page.slug)}">
<link rel="alternate" type="text/markdown" href="${markdownUrl(page.slug)}">
<link rel="icon" href="/favicon.svg?v=3" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=3">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&display=swap">
<link rel="stylesheet" href="/dev/dev.css">
<script>try{var t=localStorage.getItem('salinha-dev-tema');if(t)document.documentElement.dataset.tema=t}catch(e){}</script>
<script type="module" src="/dev/dev.js"></script>
</head>
<body>
<a class="pular" href="#conteudo">Ir para o conteúdo</a>
<header class="topo">
<a class="logo" href="/" aria-label="Salinha, página inicial">${LOGO}<span>salinha</span></a>
<a class="secao" href="/dev/">Desenvolvedores</a>
<div class="busca" role="search"><input type="search" id="busca" placeholder="Buscar" aria-label="Buscar na documentação" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="achados" aria-autocomplete="list"><ul id="achados" role="listbox" aria-label="Resultados" hidden></ul></div>
<button type="button" class="tema" data-tema-botao aria-label="Trocar entre claro e escuro">${ICONS.theme}</button>
</header>
<div class="corpo">
<nav class="menu" aria-label="Documentação"><details><summary><span>${page.menu}</span>${ICONS.down}</summary><ul>${menu(page.slug)}</ul></details></nav>
<main id="conteudo" tabindex="-1">
<div class="ferramentas"><button type="button" class="ia" data-copiar-ia="${markdownUrl(page.slug)}">${ICONS.copy}<span>Copiar para a IA</span></button><a href="${markdownUrl(page.slug)}">Ver em texto</a></div>
<article>
${body}
</article>
${neighbors(page.slug)}
</main>
${contents(md)}
</div>
<footer class="pe"><p>Para a sua IA: <a href="/dev/llms-full.txt">a documentação inteira em um arquivo</a>. Achou um erro? <a href="https://github.com/hugoemannuel/concord/issues">Conte no GitHub</a>.</p><p><a href="/privacidade.html">Privacidade</a> <a href="/termos.html">Termos de uso</a></p></footer>
<div id="recado" role="status" class="recado" hidden></div>
</body>
</html>
`
}
