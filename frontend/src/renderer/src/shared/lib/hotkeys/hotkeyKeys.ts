// Tabela das teclas que um atalho aceita. O nome (token) é o do accelerator do
// Electron quando ele existe ("PageUp", "num1", "/"), para o mesmo valor servir à
// janela, ao globalShortcut e ao hook global. Sem DOM: o main também usa.

export interface KeyInfo {
  /** Nome na tela, em pt-BR. */
  label: string
  /** O accelerator do Electron representa (dá para usar no globalShortcut). */
  electron: boolean
  /** Escreve ou mexe no texto: sem Ctrl/Alt/Super, não dispara num campo editável. */
  text: boolean
}

interface KeyOptions {
  label?: string
  electron?: boolean
  text?: boolean
  /** `KeyboardEvent.code` das teclas lidas pela posição. */
  codes?: string[]
  aliases?: string[]
}

const KEYS = new Map<string, KeyInfo>()
/** Nome em minúsculas (token ou apelido) → token. */
const ALIASES = new Map<string, string>()
/** `KeyboardEvent.code` → token, para as teclas lidas pela posição. */
const CODES = new Map<string, string>()

function add(token: string, options: KeyOptions = {}): void {
  const { label = token, electron = true, text = true, codes = [], aliases = [] } = options
  KEYS.set(token, { label, electron, text })
  for (const alias of [token, ...aliases]) ALIASES.set(alias.toLowerCase(), token)
  for (const code of codes) CODES.set(code, token)
}

for (let c = 65; c <= 90; c++) {
  const letter = String.fromCharCode(c)
  add(letter, { codes: [`Key${letter}`] })
}
for (let d = 0; d <= 9; d++) {
  add(String(d), { codes: [`Digit${d}`] })
  add(`num${d}`, { label: `Num ${d}`, codes: [`Numpad${d}`] })
}
for (let f = 1; f <= 24; f++) add(`F${f}`, { text: false, codes: [`F${f}`] })

// Pontuação: lida pelo caractere (segue o desenho da tecla no ABNT2 e no US).
for (const char of "`-=[]\\;',./~!@#$%^&*()_{}|:\"<>?") add(char)
add('Plus', { label: '+' })

add('Space', { label: 'Espaço', codes: ['Space'] })
add('Tab', { codes: ['Tab'] })
add('Enter', { codes: ['Enter', 'NumpadEnter'], aliases: ['Return'] })
add('Backspace', { codes: ['Backspace'] })
add('Delete', { codes: ['Delete'], aliases: ['Del'] })
add('Insert', { codes: ['Insert'], aliases: ['Ins'] })
add('Home', { codes: ['Home'] })
add('End', { codes: ['End'] })
add('PageUp', { label: 'Page Up', codes: ['PageUp'], aliases: ['PgUp'] })
add('PageDown', { label: 'Page Down', codes: ['PageDown'], aliases: ['PgDn'] })
// design-allow: notação de tecla (setas do teclado)
add('Up', { label: '↑', codes: ['ArrowUp'], aliases: ['ArrowUp'] })
// design-allow: notação de tecla (setas do teclado)
add('Down', { label: '↓', codes: ['ArrowDown'], aliases: ['ArrowDown'] })
// design-allow: notação de tecla (setas do teclado)
add('Left', { label: '←', codes: ['ArrowLeft'], aliases: ['ArrowLeft'] })
// design-allow: notação de tecla (setas do teclado)
add('Right', { label: '→', codes: ['ArrowRight'], aliases: ['ArrowRight'] })

add('numdec', { label: 'Num ,', codes: ['NumpadDecimal', 'NumpadComma'] })
add('numadd', { label: 'Num +', codes: ['NumpadAdd'] })
add('numsub', { label: 'Num -', codes: ['NumpadSubtract'] })
add('nummult', { label: 'Num *', codes: ['NumpadMultiply'] })
add('numdiv', { label: 'Num /', codes: ['NumpadDivide'] })

const NO_TEXT = { text: false }
add('Capslock', { ...NO_TEXT, label: 'Caps Lock', codes: ['CapsLock'] })
add('Numlock', { ...NO_TEXT, label: 'Num Lock', codes: ['NumLock'] })
add('Scrolllock', { ...NO_TEXT, label: 'Scroll Lock', codes: ['ScrollLock'] })
add('PrintScreen', { ...NO_TEXT, label: 'Print Screen', codes: ['PrintScreen'] })
add('Pause', { ...NO_TEXT, electron: false, codes: ['Pause'] })
add('ContextMenu', { ...NO_TEXT, electron: false, label: 'Menu', codes: ['ContextMenu'] })
// Os apelidos são os nomes do `KeyboardEvent.key` (a mesa antiga salvava por eles).
const media = (label: string, code: string): KeyOptions => ({ ...NO_TEXT, label, codes: [code], aliases: [code] })
add('VolumeUp', media('Volume +', 'AudioVolumeUp'))
add('VolumeDown', media('Volume -', 'AudioVolumeDown'))
add('VolumeMute', media('Volume mudo', 'AudioVolumeMute'))
add('MediaPlayPause', media('Tocar/pausar', 'MediaPlayPause'))
add('MediaStop', media('Parar mídia', 'MediaStop'))
add('MediaNextTrack', media('Próxima faixa', 'MediaTrackNext'))
add('MediaPreviousTrack', media('Faixa anterior', 'MediaTrackPrevious'))

/** Letra fora do ASCII (ex.: Ç do ABNT2): vale como tecla, mas o accelerator não representa. */
function isOtherLetter(token: string): boolean {
  return /^\p{L}$/u.test(token) && token.toUpperCase() === token
}

/** Nome digitado ou salvo → token canônico, ou null se não é tecla de atalho. */
export function keyToken(name: string): string | null {
  const known = ALIASES.get(name.toLowerCase())
  if (known) return known
  const upper = name.toUpperCase()
  return isOtherLetter(upper) ? upper : null
}

/** Informações de um token canônico (null se não for um). */
export function keyInfo(token: string): KeyInfo | null {
  const known = KEYS.get(token)
  if (known) return known
  return isOtherLetter(token) ? { label: token, electron: false, text: true } : null
}

/** Token da tecla lida pela posição (`KeyboardEvent.code`), ou null. */
export function tokenFromCode(code: string): string | null {
  return CODES.get(code) ?? null
}
