import { create } from 'zustand'
import type { TalkHookStatus } from '../../../../../shared/pushToTalk'

// A tecla do apertar para falar agora (só desta sessão). Quem escreve é o
// pushToTalkStart; o portão do microfone e a tela leem.

interface TalkKeyState {
  held: boolean
  /** A tecla vale fora da janela? null = navegador, ou o main ainda não respondeu. */
  hook: TalkHookStatus | null
  /** Configurações → Voz aberta: escuta a tecla mesmo fora de chamada, para testar. */
  testing: boolean
}

export const useTalkKeyStore = create<TalkKeyState>()(() => ({
  held: false,
  hook: null,
  testing: false
}))
