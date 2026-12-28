// Busca, tema e cópia de blocos de código na Central de Ajuda. Sem JS a página continua legível.

const plain = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

/** Singular e plural acham o mesmo: permissão/permissões, canal/canais. */
const stem = (text) => plain(text).replace(/oes\b/g, 'ao').replace(/ais\b/g, 'al').replace(/([a-z]{3})s\b/g, '$1')

/** Artigos e seções que contêm todas as palavras; título vale mais que corpo. */
export function search(index, query, max = 8) {
  const words = stem(query).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const score = (item) => {
    const title = stem(item.title)
    const category = stem(item.category)
    const body = stem(item.text)
    let total = title === words.join(' ') ? 20 : 0
    for (const word of words) {
      const points = (title.includes(word) ? 10 : 0) + (category.includes(word) ? 4 : 0) + (body.includes(word) ? 1 : 0)
      if (!points) return 0
      total += points
    }
    return total
  }
  return index.map((item) => [score(item), item]).filter(([s]) => s).sort(([a], [b]) => b - a).slice(0, max).map(([, item]) => item)
}

/** Trecho em volta da primeira palavra encontrada. */
export function snippet(text, query) {
  const word = plain(query).split(/\s+/).find(Boolean) ?? ''
  const at = plain(text).length === text.length ? plain(text).indexOf(word) : -1
  const from = Math.max(0, at - 30)
  return (from ? '…' : '') + text.slice(from, from + 110)
}

function start() {
  const $ = (selector) => document.querySelector(selector)

  let hide
  const say = (text) => {
    const box = $('#recado')
    if (!box) return
    box.textContent = text
    box.hidden = false
    clearTimeout(hide)
    hide = setTimeout(() => { box.hidden = true }, 4000)
  }

  document.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-copiar]')
    if (!btn) return
    const text = btn.parentElement.querySelector('code')?.textContent ?? ''
    try {
      await navigator.clipboard.writeText(text)
      say('Copiado.')
    } catch {
      say('Não deu para copiar. Selecione o texto e copie.')
    }
  })

  const root = document.documentElement
  $('[data-tema-botao]')?.addEventListener('click', () => {
    const dark = root.dataset.tema ? root.dataset.tema === 'escuro' : matchMedia('(prefers-color-scheme: dark)').matches
    root.dataset.tema = dark ? 'claro' : 'escuro'
    try {
      localStorage.setItem('salinha-ajuda-tema', root.dataset.tema)
    } catch {
      // Sem armazenamento, vale só nesta página.
    }
  })

  const input = $('#busca')
  const list = $('#achados')
  if (input && list) startSearch(input, list)
}

function startSearch(input, list) {
  let index
  let chosen = -1
  const load = () => (index ??= fetch('/ajuda/busca.json').then((r) => r.json()).catch(() => { index = undefined; return [] }))
  const close = () => {
    list.hidden = true
    input.setAttribute('aria-expanded', 'false')
    input.removeAttribute('aria-activedescendant')
  }
  const choose = (n) => {
    const items = [...list.querySelectorAll('[role=option]')]
    if (!items.length) return
    chosen = (n + items.length) % items.length
    items.forEach((item, at) => item.setAttribute('aria-selected', String(at === chosen)))
    items[chosen].scrollIntoView({ block: 'nearest' })
    input.setAttribute('aria-activedescendant', items[chosen].id)
  }
  const show = async () => {
    const query = input.value
    if (!query.trim()) return close()
    const found = search(await load(), query)
    if (query !== input.value) return
    list.replaceChildren(...(found.length ? found.map(option(query)) : [emptyItem(query)]))
    list.hidden = false
    input.setAttribute('aria-expanded', 'true')
    if (found.length) choose(0)
  }
  input.addEventListener('focus', () => { load(); show() })
  input.addEventListener('input', show)
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      choose(chosen + (event.key === 'ArrowDown' ? 1 : -1))
    }
    if (event.key === 'Enter') list.querySelectorAll('[role=option] a')[chosen]?.click()
    if (event.key === 'Escape') close()
  })
  document.addEventListener('click', (event) => { if (!event.target.closest('.busca')) close() })
  list.addEventListener('click', close)
  document.addEventListener('keydown', (event) => {
    if (event.key !== '/' || /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) return
    event.preventDefault()
    input.focus()
  })
}

const option = (query) => (item, n) => {
  const li = document.createElement('li')
  li.id = `achado-${n}`
  li.role = 'option'
  const link = document.createElement('a')
  link.href = item.url
  link.tabIndex = -1
  const cat = document.createElement('span')
  cat.className = 'cat-tag'
  cat.textContent = item.category
  const title = document.createElement('strong')
  title.textContent = item.title
  const text = document.createElement('small')
  text.textContent = snippet(item.text, query)
  link.append(cat, title, text)
  li.append(link)
  return li
}

function emptyItem(query) {
  const li = document.createElement('li')
  li.className = 'vazio'
  li.textContent = `Nada encontrado para "${query}".`
  return li
}

if (typeof document !== 'undefined') start()
