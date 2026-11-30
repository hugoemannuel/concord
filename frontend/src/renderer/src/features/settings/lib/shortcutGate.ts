import { isTypingHotkey } from '../../../shared/lib/hotkeys/hotkey'
import type { ShortcutId } from './shortcuts'

/** Atalhos de navegação: valem com a tecla segurada (repetição) e somem com a busca por cima. */
export const NAVIGATION_IDS = new Set<ShortcutId>([
  'prevChannel',
  'nextChannel',
  'prevUnreadChannel',
  'nextUnreadChannel',
  'prevServer',
  'nextServer',
  'prevUnreadServer',
  'nextUnreadServer'
])

/** O estado do app que decide se um atalho da janela vale agora. */
export interface ShortcutGateState {
  /** Gravando um atalho nas configurações. */
  recording: boolean
  /** A ação está com o main (atalho global registrado). */
  ownedByMain: boolean
  /** Configurações do usuário ou do servidor abertas (tela cheia). */
  settingsOpen: boolean
  /** Busca rápida ou lista de atalhos por cima do app. */
  overlayOpen: boolean
}

/** Repetição (tecla segurada) só vale para navegar. */
function allowsRepeat(id: ShortcutId): boolean {
  return NAVIGATION_IDS.has(id)
}

/** Vale agora? Gravando, nas configurações ou com a busca/lista por cima, não. */
export function canRunShortcut(id: ShortcutId, repeat: boolean, state: ShortcutGateState): boolean {
  if (state.recording || state.ownedByMain || state.settingsOpen) return false
  if (NAVIGATION_IDS.has(id) && state.overlayOpen) return false
  return !repeat || allowsRepeat(id)
}

/**
 * Com o foco num campo editável, atalho "de digitar" (sem Ctrl/Alt/Super, numa
 * tecla que escreve ou edita texto) não dispara: a tecla faz o trabalho dela.
 */
export function yieldsToTextField(binding: string | null, inTextField: boolean): boolean {
  return inTextField && binding !== null && isTypingHotkey(binding)
}

/** O que a janela faz com a tecla de um atalho: nada, só segurar (o main dispara) ou rodar. */
export type WindowKeyOutcome = 'ignore' | 'hold' | 'run'

export function windowKeyOutcome(
  binding: string | null,
  inTextField: boolean,
  ownedByMain: boolean,
  runnable: boolean
): WindowKeyOutcome {
  if (yieldsToTextField(binding, inTextField)) return 'ignore'
  if (ownedByMain) return 'hold'
  return runnable ? 'run' : 'ignore'
}

/**
 * Atalho global que o main disparou: gravando um atalho (em qualquer tela) não vale;
 * com a janela na frente e o foco num campo, vale a mesma regra da tecla na janela.
 */
export function acceptsMainFire(binding: string | null, inTextField: boolean, recording: boolean): boolean {
  return !recording && !yieldsToTextField(binding, inTextField)
}
