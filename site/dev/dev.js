// Copiar, busca, tema e as sanfonas da referência. Sem JavaScript a página continua legível.

const plain = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

/** Singular e plural acham o mesmo: botão, botões; lista, listas. */
const stem = (text) => plain(text).replace(/oes\b/g, 'ao').replace(/([a-z]{3})s\b/g, '$1')

/** As seções que têm todas as palavras; título vale mais que texto. */
export function search(index, query, max = 8) {
  const words = stem(query).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const score = (item) => {
    const title = stem(item.t)
    const page = stem(item.p)
    const body = stem(item.x)
    let total = title === words.join(' ') ? 20 : 0
    for (const word of words) {
      const points = (title.includes(word) ? 10 : 0) + (page.includes(word) ? 4 : 0) + (body.includes(word) ? 1 : 0)
      if (!points) return 0
      total += points
    }
    return total
  }
  return index.map((item) => [score(item), item]).filter(([s]) => s).sort(([a], [b]) => b - a).slice(0, max).map(([, item]) => item)
}

/** O trecho em volta da primeira palavra achada. */
export function snippet(text, query) {
  const word = plain(query).split(/\s+/).find(Boolean) ?? ''
  // Sem o NFD a posição seria outra: procura letra a letra no texto original.
  const at = plain(text).length === text.length ? plain(text).indexOf(word) : -1
  const from = Math.max(0, at - 30)
  return (from ? '…' : '') + text.slice(from, from + 110)
}

/** O que vai para a IA: de onde veio, onde está o resto e a página. */
export function forAi(markdown, address) {
  return `Este texto é a documentação oficial da Salinha, um app de conversa parecido com o Discord (${address}). Responda com base nele. A documentação inteira está em ${new URL('/dev/llms-full.txt', address)}.\n\n${markdown}`
}

function start() {
  const $ = (selector) => document.querySelector(selector)

  let hide
  const say = (text) => {
    const box = $('#recado')
    box.textContent = text
    box.hidden = false
    clearTimeout(hide)
    hide = setTimeout(() => { box.hidden = true }, 4000)
  }

  /** Copia um texto que ainda vai chegar: o Safari só deixa se o clique ainda valer. */
  const copy = async (promise) => {
    if (window.ClipboardItem) {
      const blob = promise.then((text) => new Blob([text], { type: 'text/plain' }))
      try {
        return await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })])
      } catch {
        // Navegador que não aceita a promessa: tenta do jeito simples.
      }
    }
    await navigator.clipboard.writeText(await promise)
  }

  document.addEventListener('click', async (event) => {
    const code = event.target.closest('[data-copiar]')
    const ai = event.target.closest('[data-copiar-ia]')
    if (code) {
      const text = code.parentElement.querySelector('code').textContent
      await copy(Promise.resolve(text)).then(() => say('Copiado.'), () => say('Não deu para copiar. Selecione o texto e copie.'))
    }
    if (ai) {
      const page = fetch(ai.dataset.copiarIa).then((r) => (r.ok ? r.text() : Promise.reject(new Error(r.status))))
      await copy(page.then((text) => forAi(text, location.href.split('#')[0]))).then(() => say('Copiado. Cole na sua IA e faça o pedido.'), () => say('Não deu para copiar. Abra "Ver em texto".'))
    }
  })

  const root = document.documentElement
  $('[data-tema-botao]').addEventListener('click', () => {
    const dark = root.dataset.tema ? root.dataset.tema === 'escuro' : matchMedia('(prefers-color-scheme: dark)').matches
    root.dataset.tema = dark ? 'claro' : 'escuro'
    try {
      localStorage.setItem('salinha-dev-tema', root.dataset.tema)
    } catch {
      // Sem armazenamento, vale só nesta página.
    }
  })

  // Link direto para uma rota ou um formato: abre a sanfona dele.
  const reveal = () => {
    const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)))
    if (target?.tagName === 'DETAILS') target.open = true
  }
  addEventListener('hashchange', reveal)
  reveal()

  startSearch($('#busca'), $('#achados'))
}

function startSearch(input, list) {
  let index
  let chosen = -1
  const load = () => (index ??= fetch('/dev/busca.json').then((r) => r.json()).catch(() => { index = undefined; return [] }))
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
  link.href = item.u
  link.tabIndex = -1
  link.textContent = item.t === item.p ? item.t : `${item.p}: ${item.t}`
  const text = document.createElement('small')
  text.textContent = snippet(item.x, query)
  link.append(text)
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
