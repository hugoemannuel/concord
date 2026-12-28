// Markdown → HTML, só com o que as páginas de docs/dev usam: títulos, parágrafos, listas, tabelas,
// blocos de código, avisos (>) e cartões (:::). O que não conhece vira texto, nunca HTML.

export const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** O id de um título: "Botões e listas" → "botoes-e-listas". */
export const slugify = (text) =>
  plainText(text).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** O texto sem marcação (busca, índice, título da aba). */
export const plainText = (md) => md.replace(/!\[[^\]]*\]\([^)]+\)/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*]/g, '')

/** Marcação dentro de uma linha. O código sai primeiro, para nada mexer dentro dele. */
export function inline(md) {
  const codes = []
  const held = md.replace(/`([^`]+)`/g, (_, code) => `\u0000${codes.push(code) - 1}\u0000`)
  return escapeHtml(held)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, href) => `<a href="${href}">${text}</a>`)
    .replace(/\u0000(\d+)\u0000/g, (_, n) => `<code>${escapeHtml(codes[n])}</code>`)
}

/** Lê as linhas de `at` enquanto `keep` disser que sim. */
function take(lines, at, keep) {
  let end = at
  while (end < lines.length && keep(lines[end], end)) end++
  return [lines.slice(at, end), end]
}

const FENCE = /^```(\S*)(?:\s+(.+))?$/
const ITEM = /^(\s*)(?:[-*]|(\d+)\.)\s+(.*)$/
const IMAGE = /^!\[([^\]]*)\]\(([^)\s]+)\)$/

function figure(line) {
  const [, rawAlt, rawSrc] = IMAGE.exec(line)
  const alt = escapeHtml(rawAlt)
  const src = escapeHtml(rawSrc)
  const caption = alt ? `<figcaption>${alt}</figcaption>` : ''
  return `<figure class="print"><img src="${src}" alt="${alt}" loading="lazy" decoding="async">${caption}</figure>`
}

const cells = (line) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replaceAll('\\|', '|'))

function table(rows) {
  const [head, , ...body] = rows
  const row = (line, tag) => `<tr>${cells(line).map((c) => `<${tag}>${inline(c)}</${tag}>`).join('')}</tr>`
  return `<div class="tabela" tabindex="0" role="region" aria-label="Tabela"><table><thead>${row(head, 'th')}</thead><tbody>${body.map((l) => row(l, 'td')).join('')}</tbody></table></div>`
}

function codeBlock([, lang, title], lines) {
  const name = title ? `<span class="arquivo">${escapeHtml(title)}</span>` : ''
  return `<div class="codigo">${name}<button type="button" class="copiar" data-copiar>Copiar</button><pre tabindex="0"><code class="lang-${escapeHtml(lang || 'texto')}">${escapeHtml(lines.join('\n'))}</code></pre></div>`
}

/** Lista, com um nível de lista ou de código dentro de cada item. */
function list(lines) {
  const first = ITEM.exec(lines[0])[2]
  const tag = first ? 'ol' : 'ul'
  // A lista que continua depois de um bloco de código segue a conta.
  const start = first > 1 ? ` start="${first}"` : ''
  const items = []
  for (const line of lines) {
    const item = ITEM.exec(line)
    if (item && item[1] === '') items.push([item[3], []])
    else items.at(-1)[1].push(line.replace(/^ {2,3}/, ''))
  }
  return `<${tag}${start}>${items.map(([text, inner]) => `<li>${inline(text)}${inner.length ? blocks(inner) : ''}</li>`).join('')}</${tag}>`
}

/** Um pedaço por vez: cada regra devolve o HTML e a linha seguinte. */
const RULES = [
  [/^```/, (lines, at) => {
    const [body, end] = take(lines, at + 1, (l) => !l.startsWith('```'))
    return [codeBlock(FENCE.exec(lines[at]) ?? [], body), end + 1]
  }],
  [/^:::/, (lines, at) => {
    const [body, end] = take(lines, at + 1, (l) => !l.startsWith(':::'))
    return [`<div class="${escapeHtml(lines[at].slice(3).trim())}">${cards(body)}</div>`, end + 1]
  }],
  [/^#{1,4} /, (lines, at) => {
    const [, marks, text] = /^(#+) (.*)$/.exec(lines[at])
    const level = marks.length
    if (level === 1) return [`<h1>${inline(text)}</h1>`, at + 1]
    const id = slugify(text)
    return [`<h${level} id="${id}"><a class="ancora" href="#${id}">${inline(text)}</a></h${level}>`, at + 1]
  }],
  [/^>/, (lines, at) => {
    const [body, end] = take(lines, at, (l) => l.startsWith('>'))
    return [`<div class="aviso">${blocks(body.map((l) => l.replace(/^> ?/, '')))}</div>`, end]
  }],
  [/^\|/, (lines, at) => {
    const [body, end] = take(lines, at, (l) => l.startsWith('|'))
    return [table(body), end]
  }],
  [IMAGE, (lines, at) => [figure(lines[at]), at + 1]],
  [ITEM, (lines, at) => {
    const [body, end] = take(lines, at, (l, i) => ITEM.test(l) || /^ {2,}\S/.test(l) || (l === '' && /^ {2,}\S/.test(lines[i + 1] ?? '')))
    return [list(body), end]
  }]
]

/** Os cartões da primeira tela: cada ### vira um. */
function cards(lines) {
  return lines.join('\n').split(/^(?=### )/m).filter((c) => c.trim()).map((card) => {
    const [title, ...rest] = card.split('\n')
    const [, text, href] = /^### \[([^\]]+)\]\(([^)]+)\)/.exec(title)
    return `<a class="cartao" href="${escapeHtml(href)}"><strong>${inline(text)}</strong>${blocks(rest)}</a>`
  }).join('')
}

function blocks(lines) {
  const out = []
  for (let at = 0; at < lines.length;) {
    if (!lines[at].trim()) {
      at++
      continue
    }
    const rule = RULES.find(([test]) => test.test(lines[at]))
    const [html, next] = rule ? rule[1](lines, at) : paragraph(lines, at)
    out.push(html)
    at = next
  }
  return out.join('\n')
}

function paragraph(lines, at) {
  const [body, end] = take(lines, at, (l, i) => l.trim() !== '' && (i === at || !RULES.some(([test]) => test.test(l))))
  return [`<p>${inline(body.join(' '))}</p>`, end]
}

export const toHtml = (md) => blocks(md.replaceAll('\r\n', '\n').split('\n'))

/** Os títulos de nível 2 e 3, fora de código e de cartões: [{ level, text, id }]. */
export function headings(md) {
  const text = md.replace(/^```[\s\S]*?^```/gm, '').replace(/^:::[\s\S]*?^:::/gm, '')
  return [...text.matchAll(/^(#{2,3}) (.+)$/gm)].map(([, marks, title]) => ({ level: marks.length, text: plainText(title), id: slugify(title) }))
}
