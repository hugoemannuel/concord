import { formatHotkey, MODIFIER_ORDER, type Modifier } from './hotkey'
import { keyToken, tokenFromCode } from './hotkeyKeys'

// Um keydown → atalho. A regra de `key` × `code` (ver ADR 0076):
// 1. Letras, a fileira de números, teclas F, de navegação, de edição, o
//    teclado numérico, travas e mídia: pela POSIÇÃO (`code`). Assim Shift+1
//    grava "Shift+1" (não "!"), o Option do Mac não troca a letra e o
//    teclado numérico não se confunde com a fileira de números.
// 2. Pontuação e o resto: pelo CARACTERE (`key`), para seguir o desenho da
//    tecla: Ctrl+/ e Ctrl+, funcionam no ABNT2 e no US, e o ç do ABNT2 vira "Ç".
//    Tecla morta (acento) não vira atalho; caractere que não é de atalho (ex.:
//    o Option do Mac) cai no caractere da tecla americana na mesma posição.
// 3. AltGr (fora do Mac) que escreve um caractere diferente do da tecla (AltGr+Q
//    no ABNT2 = "/") vale esse caractere, sem Ctrl/Alt. AltGr que não escreve nada
//    diferente (setas, F, letra sem símbolo) é lido como Ctrl+Alt, como o Windows faz.
// Para comparar com os salvos, o teclado numérico também vale pelo caractere
// (hotkeyCandidates): é o significado que os atalhos antigos tinham.

export interface KeyEventLike {
  key: string
  code: string
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  metaKey: boolean
  getModifierState?: (key: 'AltGraph') => boolean
}

export type HotkeyCapture =
  | { kind: 'ok'; binding: string }
  | { kind: 'pending' }
  | { kind: 'cancel' }
  | { kind: 'invalid'; reason: 'escape' | 'key' }

const MODIFIER_KEYS = new Set(['Control', 'Shift', 'Alt', 'Meta', 'AltGraph', 'OS', 'Super', 'Hyper'])
const MODIFIER_CODE = /^(Shift|Control|Alt|Meta|OS)(Left|Right)?$/

/** Caractere da tecla americana em cada posição de pontuação. */
const US_PUNCTUATION: Record<string, string> = {
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backquote: '`'
}

/**
 * Nem todo `keydown` é uma tecla: ao preencher um campo sozinho (senha salva,
 * sugestão), o Chrome e o Edge disparam um `Event` simples, sem `key` nem `code`.
 */
function isKeyPress(e: KeyEventLike): boolean {
  return typeof e.key === 'string'
}

function isModifierPress(e: KeyEventLike): boolean {
  return MODIFIER_KEYS.has(e.key) || MODIFIER_CODE.test(e.code)
}

/** Como o AltGr entra: não está apertado, escreveu um caractere, ou vale como Ctrl+Alt. */
type AltGraphUse = 'none' | 'char' | 'combo'

function modifiersOf(e: KeyEventLike, isMac: boolean, altGraph: AltGraphUse): Modifier[] {
  const plain = altGraph === 'none'
  const combo = altGraph === 'combo'
  const on: Record<Modifier, boolean> = {
    Ctrl: combo || (plain && (e.ctrlKey || (isMac && e.metaKey))),
    Alt: combo || (plain && e.altKey),
    Shift: e.shiftKey,
    Super: !isMac && e.metaKey
  }
  return MODIFIER_ORDER.filter((m) => on[m])
}

/** O caractere que a tecla escreveu, como token (um só caractere; '+' é "Plus"). */
function charToken(key: string): string | null {
  if ([...key].length !== 1) return null
  return key === '+' ? 'Plus' : keyToken(key)
}

/** Caractere que o AltGr escreveu, se é diferente do da tecla; senão null. */
function altGraphChar(e: KeyEventLike): string | null {
  const char = charToken(e.key)
  return char !== tokenFromCode(e.code) ? char : null
}

function keyOf(e: KeyEventLike): string | null {
  const byCode = tokenFromCode(e.code)
  if (byCode) return byCode
  if (e.key === 'Dead') return null
  return charToken(e.key) ?? US_PUNCTUATION[e.code] ?? null
}

/**
 * Um keydown durante a gravação → atalho, esperar (só modificador, ou evento sem
 * tecla), cancelar (Esc) ou inválido.
 */
export function captureHotkey(e: KeyEventLike, isMac: boolean): HotkeyCapture {
  if (!isKeyPress(e) || isModifierPress(e)) return { kind: 'pending' }
  const altGraph = !isMac && e.getModifierState?.('AltGraph') === true
  const altChar = altGraph ? altGraphChar(e) : null
  const mods = modifiersOf(e, isMac, altGraph ? (altChar ? 'char' : 'combo') : 'none')
  if (e.code === 'Escape' || e.key === 'Escape') {
    return mods.length > 0 ? { kind: 'invalid', reason: 'escape' } : { kind: 'cancel' }
  }
  const key = altChar ?? keyOf(e)
  return key ? { kind: 'ok', binding: formatHotkey({ mods, key }) } : { kind: 'invalid', reason: 'key' }
}

/** O caractere de uma tecla do numérico com Num Lock ("1", "/", "Plus"), senão null. */
function numpadChar(e: KeyEventLike): string | null {
  return tokenFromCode(e.code)?.startsWith('num') ? charToken(e.key) : null
}

/**
 * Os atalhos com que este keydown combina, na ordem de preferência: o dele e,
 * no numérico, o mesmo com o caractere (Ctrl+numdiv → Ctrl+/), que é o que os
 * atalhos salvos antes valiam. Vazio se a tecla não é atalho.
 */
export function hotkeyCandidates(e: KeyEventLike, isMac: boolean): string[] {
  const capture = captureHotkey(e, isMac)
  if (capture.kind !== 'ok') return []
  const char = numpadChar(e)
  if (!char) return [capture.binding]
  const parts = capture.binding.split('+')
  return [capture.binding, [...parts.slice(0, -1), char].join('+')]
}

/** O atalho deste keydown (para comparar com os salvos), ou null. */
export function hotkeyFromKeyEvent(e: KeyEventLike, isMac: boolean): string | null {
  const capture = captureHotkey(e, isMac)
  return capture.kind === 'ok' ? capture.binding : null
}
