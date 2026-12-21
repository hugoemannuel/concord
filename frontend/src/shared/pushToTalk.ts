/**
 * A tecla do apertar para falar fora da janela (main/keybinds/pushToTalkHook):
 * ok = vale; key = o hook não conhece esta tecla; system = o computador não
 * deixa (permissão no Mac, Wayland); off = desligada.
 */
export type TalkHookStatus = 'ok' | 'key' | 'system' | 'off'
