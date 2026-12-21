import type { TalkHookStatus } from '../../../../../shared/pushToTalk'
import type { Binding } from '../../settings/lib/keybinds'
import { isMacPlatform } from '../../settings/lib/shortcuts'
import { useKeybindStore } from '../../settings/store/keybindStore'
import { useCallStore } from '../store/callStore'
import { usePushToTalkStore } from '../store/pushToTalkStore'
import { useTalkKeyStore } from '../store/talkKeyStore'
import { wantedTalkKey } from './pushToTalk'
import { listenTalkKey, onlyTypes } from './talkKeyWindow'

// Liga a tecla do apertar para falar (ADR 0110). Ela chega por dois caminhos: a
// janela em foco e, no desktop, o hook global. Apertada em qualquer um vale;
// soltar em qualquer um fecha (um deles pode perder o keyup); perder o foco só
// desfaz o caminho da janela.

/** A tecla que escreve, com o foco num campo da janela da frente, só escreve. */
function typingHere(binding: Binding): boolean {
  return document.hasFocus() && onlyTypes(binding, document.activeElement)
}

/** Pede a tecla ao main; sem resposta (ou com erro) vale como "o computador não deixa". */
async function askHook(binding: Binding | null): Promise<TalkHookStatus | null> {
  const bridge = window.api?.pushToTalk
  if (!bridge) return null
  return bridge.set(binding).catch(() => 'system' as const)
}

/** Chamado uma vez na entrada do app; devolve o "desligar". */
export function startPushToTalk(): () => void {
  /** undefined = ainda não pediu nada ao main (depois de recarregar, o hook pode estar ligado). */
  let armed: Binding | null | undefined
  let stopWindow = (): void => {}
  const pressed = { window: false, hook: false }
  let closing: ReturnType<typeof setTimeout> | undefined

  const press = (change: Partial<typeof pressed>): void => {
    Object.assign(pressed, change)
    const held = pressed.window || pressed.hook
    if (held === useTalkKeyStore.getState().held) return
    clearTimeout(closing)
    // O áudio fecha sozinho, no relógio dele (talkGate); este timer é só da tela.
    if (!held) closing = setTimeout(showClosed, usePushToTalkStore.getState().releaseMs)
    useTalkKeyStore.setState({ held, open: true })
  }
  const showClosed = (): void => {
    clearTimeout(closing)
    if (useTalkKeyStore.getState().open) useTalkKeyStore.setState({ open: false })
  }
  const releaseAll = (): void => press({ window: false, hook: false })

  const arm = (binding: Binding | null): void => {
    if (binding === armed) return
    armed = binding
    stopWindow()
    releaseAll()
    showClosed()
    stopWindow = binding
      ? listenTalkKey(window, binding, isMacPlatform(), {
          down: () => press({ window: true }),
          up: releaseAll,
          blur: () => press({ window: false })
        })
      : () => {}
    void askHook(binding).then((hook) => {
      if (armed === binding) useTalkKeyStore.setState({ hook })
    })
  }

  const sync = (): void =>
    arm(
      wantedTalkKey({
        prefs: usePushToTalkStore.getState(),
        status: useCallStore.getState().status,
        testing: useTalkKeyStore.getState().testing,
        recording: useKeybindStore.getState().recording
      })
    )

  const offs = [
    window.api?.pushToTalk?.onKey((down) => {
      if (!armed) return
      if (!down) releaseAll()
      else if (!typingHere(armed)) press({ hook: true })
    }),
    useCallStore.subscribe(sync),
    usePushToTalkStore.subscribe(sync),
    useTalkKeyStore.subscribe(sync),
    useKeybindStore.subscribe(sync)
  ]
  sync()
  return () => {
    offs.forEach((off) => off?.())
    arm(null)
  }
}
