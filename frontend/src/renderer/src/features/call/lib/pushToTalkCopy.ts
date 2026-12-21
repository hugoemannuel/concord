import type { TalkHookStatus } from '../../../../../shared/pushToTalk'
import { isTypingHotkey } from '../../../shared/lib/hotkeys/hotkey'
import type { Binding } from '../../settings/lib/keybinds'
import { pushToTalkOn, type PushToTalkPrefs } from './pushToTalk'

// Textos e estados do apertar para falar na tela (ADR 0110).

/** O aviso da tela da chamada. */
export type PushToTalkHintState = 'hidden' | 'no-key' | 'muted' | 'open' | 'idle'

export function pushToTalkHint(view: {
  prefs: PushToTalkPrefs
  open: boolean
  /** Mudo, ensurdecido ou sem permissão de falar: apertar não abre. */
  muted: boolean
}): PushToTalkHintState {
  if (view.prefs.mode !== 'push') return 'hidden'
  if (!pushToTalkOn(view.prefs)) return 'no-key'
  if (view.muted) return 'muted'
  return view.open ? 'open' : 'idle'
}

export interface TalkKeyNote {
  text: string
  warning: boolean
}

const MSG_NO_KEY = 'Escolha uma tecla. Até lá, vale a detecção de voz.'
const MSG_WEB =
  'No navegador, a tecla só vale com esta aba na frente. No app para computador, vale também durante o jogo.'
const MSG_TYPING =
  'Enquanto você escreve num campo de texto, essa tecla só escreve. Para falar também nessa hora, use uma tecla como F8 ou um botão lateral do mouse.'
const MSG_MAC =
  'A tecla só vale com a Salinha na frente. Para valer durante o jogo, permita a Salinha em Ajustes do Sistema, Privacidade e Segurança, Acessibilidade, e abra o app de novo.'

const HOOK_NOTES: Record<TalkHookStatus, TalkKeyNote | null> = {
  ok: {
    text: 'Vale também durante o jogo, com a Salinha em segundo plano. O jogo continua recebendo a tecla.',
    warning: false
  },
  key: {
    text: 'Essa tecla só vale com a Salinha na frente. Para valer durante o jogo, escolha uma letra, um número, F1 a F24 ou um botão do mouse.',
    warning: true
  },
  system: {
    text: 'Neste computador, a tecla só vale com a Salinha na frente.',
    warning: true
  },
  off: null
}

interface TalkKeyView {
  binding: Binding | null
  hook: TalkHookStatus | null
  /** App para computador (tem o hook global). */
  desktop: boolean
  mac: boolean
}

/** Onde a tecla vale. */
function reachNote({ hook, desktop, mac }: TalkKeyView): TalkKeyNote | null {
  if (!desktop) return { text: MSG_WEB, warning: false }
  if (hook === 'system' && mac) return { text: MSG_MAC, warning: true }
  return hook && HOOK_NOTES[hook]
}

/** As linhas embaixo do campo da tecla. */
export function talkKeyNotes(view: TalkKeyView): TalkKeyNote[] {
  if (view.binding === null) return [{ text: MSG_NO_KEY, warning: true }]
  const reach = reachNote(view)
  const typing = isTypingHotkey(view.binding) ? { text: MSG_TYPING, warning: false } : null
  return [reach, typing].filter((note) => note !== null)
}
