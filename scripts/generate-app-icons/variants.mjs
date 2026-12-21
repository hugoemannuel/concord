// Variações do ícone da Salinha (docs/adr/0118): o desenho é sempre o do
// frontend/build/icon.svg; aqui só mudam as cores, o fundo e a textura.
// O id "padrao" é o ícone de hoje. Mudou a lista? Atualize frontend/src/shared/appIcons.ts.

/** As cores do icon.svg, pelo papel de cada uma no desenho. */
export const BASE = {
  bg1: '#4b22c9',
  bg2: '#2a0e85',
  beam1: '#c9b2ff',
  beam2: '#9a6bff',
  screen1: '#b996ff',
  screen2: '#9563fb',
  frame: '#9b6aff',
  ink: '#1d0a57',
  lamp: '#e6dbff'
}

const dots = (color, opacity, r, step) =>
  `<pattern id="tex" width="${step}" height="${step}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="${step / 2}" cy="${step / 2}" r="${r}" fill="${color}" fill-opacity="${opacity}"/></pattern>`

const lines = (color, opacity, step, width, angle) =>
  `<pattern id="tex" width="${step}" height="${step}" patternUnits="userSpaceOnUse" patternTransform="rotate(${angle})"><rect width="${step}" height="${width}" fill="${color}" fill-opacity="${opacity}"/></pattern>`

const TEXTURE = '<rect width="512" height="512" rx="116" fill="url(#tex)"/>'

const STARS = [
  [70, 78, 7], [150, 60, 4], [232, 88, 5], [300, 48, 4], [470, 220, 6], [456, 330, 4],
  [52, 250, 5], [60, 400, 6], [150, 462, 5], [260, 470, 4], [372, 456, 7], [462, 430, 4], [210, 170, 4]
]
  .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" fill-opacity=".85"/>`)
  .join('')

export const VARIANTS = {
  padrao: { colors: BASE },
  noite: {
    colors: { bg1: '#23262f', bg2: '#0b0c10', beam1: '#dfe6f5', beam2: '#7d8aa8', screen1: '#aebbd6', screen2: '#6f7e9f', frame: '#8b97b3', ink: '#4d5876', lamp: '#f2f5fb' }
  },
  'por-do-sol': {
    colors: { bg1: '#ff8a3d', bg2: '#d1245f', beam1: '#fff0b8', beam2: '#ffc35c', screen1: '#ffe08a', screen2: '#ffb347', frame: '#ffd18a', ink: '#5a0f35', lamp: '#fff6d6' }
  },
  oceano: {
    colors: { bg1: '#0fa3b8', bg2: '#0b3f7d', beam1: '#d2fbff', beam2: '#5fdcec', screen1: '#9ff3f5', screen2: '#3cc4dd', frame: '#7fe6f0', ink: '#06264d', lamp: '#e8feff' },
    defs: '<pattern id="tex" width="96" height="48" patternUnits="userSpaceOnUse"><path d="M0 30q24-20 48 0t48 0" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="7"/></pattern>',
    texture: TEXTURE
  },
  floresta: {
    colors: { bg1: '#3f9b57', bg2: '#0f4a35', beam1: '#f4ffc9', beam2: '#b4e36c', screen1: '#d3f08a', screen2: '#8ccf58', frame: '#a5dd7c', ink: '#082b20', lamp: '#fbffe6' }
  },
  'algodao-doce': {
    colors: { bg1: '#ffc4e1', bg2: '#a9c9ff', beam1: '#ffffff', beam2: '#ffe3f3', screen1: '#ffffff', screen2: '#ffd9ee', frame: '#ffffff', ink: '#6a4a9c', lamp: '#fff7c9' }
  },
  dourado: {
    colors: { bg1: '#3a2c12', bg2: '#120d05', beam1: '#fff0bf', beam2: '#e0aa3e', screen1: '#ffe39a', screen2: '#d79b2b', frame: '#e8b84a', ink: '#8a5a12', lamp: '#fff8de' },
    defs: lines('#e8b84a', 0.1, 22, 3, 45),
    texture: TEXTURE
  },
  neon: {
    colors: { bg1: '#1a0b2e', bg2: '#07040f', beam1: '#7dfcff', beam2: '#ff3df2', screen1: '#21f3ff', screen2: '#1aa7ff', frame: '#ff3df2', ink: '#4a1fb8', lamp: '#eaffff' },
    defs: '<pattern id="tex" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0v40" fill="none" stroke="#21f3ff" stroke-opacity=".16" stroke-width="3"/></pattern>',
    texture: TEXTURE
  },
  papel: {
    colors: { bg1: '#fbf3df', bg2: '#ecdcb9', beam1: '#ffd66b', beam2: '#ffe7a6', screen1: '#8fb7e8', screen2: '#6c98d3', frame: '#3b3a45', ink: '#26252e', lamp: '#fff3c4' },
    defs: lines('#6c98d3', 0.28, 44, 3, 0),
    texture: TEXTURE
  },
  gibi: {
    colors: { bg1: '#ffd92e', bg2: '#ffb800', beam1: '#ffffff', beam2: '#fff3b0', screen1: '#4fc3ff', screen2: '#1f8fe8', frame: '#e8262d', ink: '#141414', lamp: '#ffffff' },
    defs: dots('#e8262d', 0.3, 7, 28),
    texture: TEXTURE
  },
  estrelado: {
    colors: { bg1: '#2b2f86', bg2: '#0a0d33', beam1: '#fff6c2', beam2: '#ffd86b', screen1: '#ffeaa0', screen2: '#ffcb52', frame: '#9fb0ff', ink: '#05071f', lamp: '#fffbe3' },
    texture: STARS
  }
}

/** O SVG da variação: troca as cores do original e põe a textura logo acima do fundo. */
export function variantSvg(baseSvg, { colors, defs = '', texture = '' }) {
  const swap = new Map(Object.entries(BASE).map(([role, hex]) => [hex, colors[role]]))
  return baseSvg
    .replace(/#[0-9a-f]{6}/g, (hex) => {
      const color = swap.get(hex)
      if (!color) throw new Error(`cor ${hex} do icon.svg sem papel em BASE`)
      return color
    })
    .replace('</defs>', `${defs}</defs>`)
    .replace(/(<rect width="512" height="512" rx="116" fill="url\(#bg\)"\/>)/, `$1${texture}`)
}
