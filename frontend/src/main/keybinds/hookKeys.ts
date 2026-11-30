// Token de tecla (shared/lib/hotkeys) → keycodes do hook global (uiohook-napi).
// Os números são os VC_* de uiohook-napi/libuiohook/include/uiohook.h (a tecla na
// posição americana; no Windows o libuiohook chega a eles pelo VK do layout).
// Pontuação: só a que fica no mesmo lugar no US e no ABNT2 (- _ = + , < . >);
// a que muda de lugar (/ ; [ ] ' ` \ e os seus pares com Shift) dispararia na
// tecla errada, então fica sem keycode e a tela avisa que não ativou (ADR 0076).
// O Ç usa a posição do ABNT2.

const LETTERS: Record<string, number> = {
  A: 0x1e, B: 0x30, C: 0x2e, D: 0x20, E: 0x12, F: 0x21, G: 0x22, H: 0x23, I: 0x17,
  J: 0x24, K: 0x25, L: 0x26, M: 0x32, N: 0x31, O: 0x18, P: 0x19, Q: 0x10, R: 0x13,
  S: 0x1f, T: 0x14, U: 0x16, V: 0x2f, W: 0x11, X: 0x2d, Y: 0x15, Z: 0x2c
}
const DIGITS = [0x0b, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a]
/** num0–num9: com Num Lock (VC_KP_n) e sem (0xEE00 | VC_KP_n). */
const NUMPAD = [0x52, 0x4f, 0x50, 0x51, 0x4b, 0x4c, 0x4d, 0x47, 0x48, 0x49]
const F_KEYS = [
  0x3b, 0x3c, 0x3d, 0x3e, 0x3f, 0x40, 0x41, 0x42, 0x43, 0x44, 0x57, 0x58,
  0x5b, 0x5c, 0x5d, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x6b
]
const NUMPAD_UNLOCKED = 0xee00

/** Pontuação no mesmo lugar no US e no ABNT2 (o caractere com e sem Shift). */
const PUNCTUATION: [string, number][] = [
  ['-_', 0x0c],
  ['=', 0x0d],
  [',<', 0x33],
  ['.>', 0x34]
]
const SHIFTED_DIGITS = ')!@#$%^&*('

const NAMED: Record<string, number[]> = {
  Plus: [0x0d],
  // Ç fica na posição do ; americano no ABNT2 (e no português de Portugal).
  Ç: [0x27],
  Space: [0x39],
  Tab: [0x0f],
  Enter: [0x1c, 0x0e1c],
  Backspace: [0x0e],
  Delete: [0x0e53],
  Insert: [0x0e52],
  Home: [0x0e47],
  End: [0x0e4f],
  PageUp: [0x0e49],
  PageDown: [0x0e51],
  Up: [0xe048],
  Down: [0xe050],
  Left: [0xe04b],
  Right: [0xe04d],
  numdec: [0x53, NUMPAD_UNLOCKED | 0x53],
  numadd: [0x4e],
  numsub: [0x4a],
  nummult: [0x37],
  numdiv: [0x0e35],
  Capslock: [0x3a],
  Numlock: [0x45],
  Scrolllock: [0x46],
  PrintScreen: [0x0e37],
  Pause: [0x0e45],
  ContextMenu: [0x0e5d],
  VolumeMute: [0xe020],
  VolumeUp: [0xe030],
  VolumeDown: [0xe02e],
  MediaPlayPause: [0xe022],
  MediaStop: [0xe024],
  MediaPreviousTrack: [0xe010],
  MediaNextTrack: [0xe019]
}

const TABLE = new Map<string, number[]>(Object.entries(NAMED))
for (const [letter, code] of Object.entries(LETTERS)) TABLE.set(letter, [code])
DIGITS.forEach((code, d) => {
  TABLE.set(String(d), [code])
  TABLE.set(SHIFTED_DIGITS[d], [code])
})
NUMPAD.forEach((code, d) => TABLE.set(`num${d}`, [code, NUMPAD_UNLOCKED | code]))
// O 5 do numérico sem Num Lock chega como VC_CLEAR.
TABLE.get('num5')?.push(0xe04c)
F_KEYS.forEach((code, i) => TABLE.set(`F${i + 1}`, [code]))
for (const [chars, code] of PUNCTUATION) for (const char of chars) TABLE.set(char, [code])

/** Keycodes do hook para o token da tecla (vazio = o hook não reconhece). */
export function hookKeycodes(token: string): number[] {
  return TABLE.get(token) ?? []
}
