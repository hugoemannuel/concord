import { mouseButtonOf, toElectronAccelerator } from '../../renderer/src/features/settings/lib/keybinds'
import { hasCommandModifier, parseHotkey } from '../../renderer/src/shared/lib/hotkeys/hotkey'

// Quem cuida de cada atalho global (ADR 0076, híbrido):
// - com Ctrl/Alt/Super e tecla que o accelerator representa: globalShortcut do
//   sistema (como sempre: vale com janela elevada e no Mac sem Acessibilidade);
// - tecla sozinha ou só com Shift (e tecla que o accelerator não representa):
//   hook de teclado, que vê a tecla sem tirá-la dos outros programas e jogos;
// - botão do mouse: hook de mouse.

export interface Wanted {
  id: string
  binding: string
}

export interface GlobalPlan {
  accelerators: { id: string; accelerator: string }[]
  keys: Wanted[]
  /** MouseEvent.button → ação. */
  mouse: Map<number, string>
}

/** Accelerator para o globalShortcut, ou null se o atalho vai para o hook. */
function systemAccelerator(binding: string): string | null {
  const hotkey = parseHotkey(binding)
  if (!hotkey || !hasCommandModifier(hotkey)) return null
  return toElectronAccelerator(binding)
}

export function planGlobal(wanted: Wanted[]): GlobalPlan {
  const plan: GlobalPlan = { accelerators: [], keys: [], mouse: new Map() }
  for (const { id, binding } of wanted) {
    const button = mouseButtonOf(binding)
    const accelerator = systemAccelerator(binding)
    if (button !== null) plan.mouse.set(button, id)
    else if (accelerator) plan.accelerators.push({ id, accelerator })
    else plan.keys.push({ id, binding })
  }
  return plan
}
