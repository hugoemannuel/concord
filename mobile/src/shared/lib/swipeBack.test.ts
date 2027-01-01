import { existsSync } from 'node:fs'
import path from 'node:path'
import { backTargetOf, NO_SWIPE_BACK, swipesBack } from './swipeBack'

const GROUPS = ['(app)', '(auth)', '(link)']
const app = path.join(__dirname, '../../../app')

describe('swipesBack', () => {
  it.each(['configuracoes/index', 'configuracoes/[secao]', 'perfil/[id]', 'propostas/[proposalId]', 'novidades', 'ranking', 'forum/[channelId]/index'])('%s volta com o dedo', (route) => {
    expect(swipesBack(route)).toBe(true)
  })

  it('o chat, a chamada e o início ficam de fora', () => {
    for (const route of ['index', 'canal/[channelId]', 'chamada', 'tela-cheia']) expect(swipesBack(route)).toBe(false)
  })

  // Rota renomeada deixaria a exceção sem efeito: o gesto passaria a brigar com os da tela.
  it.each([...NO_SWIPE_BACK])('a exceção %s é uma rota do app', (route) => {
    expect(GROUPS.some((group) => existsSync(path.join(app, group, `${route}.tsx`)))).toBe(true)
  })
})

describe('backTargetOf', () => {
  it('sem tela atrás, vai para o mesmo lugar da seta', () => {
    expect(backTargetOf('propostas/[proposalId]')).toBe('/propostas')
    expect(backTargetOf('propostas/nova')).toBe('/propostas')
    expect(backTargetOf('propostas/index')).toBe('/')
    expect(backTargetOf('bots/[botId]/regras')).toBe('/configuracoes/bots')
    expect(backTargetOf('ranking')).toBe('/')
  })
})
