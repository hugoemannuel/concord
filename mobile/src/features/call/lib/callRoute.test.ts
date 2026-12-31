import { AUTHORIZE_PATH } from '../../oauth/lib/authorizeRequest'
import { hasCallRoute, showsCallDock } from './callRoute'

describe('hasCallRoute', () => {
  it('acha a tela da chamada embaixo das outras, na pilha de dentro', () => {
    const stack = (...names: string[]) => ({ routes: [{ name: '(app)', state: { routes: names.map((name) => ({ name })) } }] })
    expect(hasCallRoute(stack('index', 'chamada', 'canal/[channelId]'))).toBe(true)
    expect(hasCallRoute(stack('index', 'canal/[channelId]'))).toBe(false)
    expect(hasCallRoute(undefined)).toBe(false)
  })
})

describe('showsCallDock', () => {
  it('nas conversas e nas outras telas, sim', () => {
    for (const path of ['/canal/c1', '/dm/d1', '/amigos', '/configuracoes']) expect(showsCallDock(path)).toBe(true)
  })

  it('no início, nas telas da chamada, ao atender e ao autorizar um programa, não', () => {
    for (const path of ['/', '/chamada', '/tela-cheia', '/chamada-recebida', '/visitas/s1', AUTHORIZE_PATH]) expect(showsCallDock(path)).toBe(false)
  })
})
