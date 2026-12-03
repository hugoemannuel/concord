// Peças puras da landing: avatares de exemplo, pílula da call e títulos palavra por palavra.

export const ICONS = 'landing/icons.svg'

/** Gente de exemplo que aparece nas telas desenhadas da página. */
export const PEOPLE = {
  lucas: ['L', 'linear-gradient(135deg,#ff9a3d,#e0457b)'],
  bia: ['B', 'linear-gradient(135deg,#7c86ff,#4b22c9)'],
  rafa: ['R', 'linear-gradient(135deg,#ff7ac8,#9b3dd6)'],
  nico: ['N', 'linear-gradient(135deg,#5fd38a,#1f8a6a)'],
  duda: ['D', 'linear-gradient(135deg,#ffd36b,#e67e22)'],
  gui: ['G', 'linear-gradient(135deg,#6be3ff,#2a6fd6)'],
  maestro: ['M', 'linear-gradient(135deg,#3a3a42,#1a1a1e)']
}

export const avatar = (name, dot = false) =>
  `<span class="av" style="background:${PEOPLE[name][1]}">${PEOPLE[name][0]}${dot ? '<i class="dot"></i>' : ''}</span>`

export const styledName = (name) => `<b class="nm-${name}">${name}</b>`

export const icon = (id) => `<svg aria-hidden="true"><use href="${ICONS}#${id}"/></svg>`

/** "4 · 12:41": quantas pessoas estão no canal de voz e há quanto tempo. */
export function callPill(count, seconds) {
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0')
  const ss = String(seconds % 60).padStart(2, '0')
  return `${count} · ${mm}:${ss}`
}

/**
 * Embrulha cada palavra num <span class="w"> com o índice da animação, preservando os espaços.
 * Devolve o HTML e o próximo índice (o título continua a contagem dentro do <mark>).
 */
export function wrapWords(text, start) {
  let i = start
  const html = text
    .split(/(\s+)/)
    .map((part) => (part.trim() ? `<span class="w" style="--i:${i++}"><span>${part}</span></span>` : part))
    .join('')
  return { html, next: i }
}
