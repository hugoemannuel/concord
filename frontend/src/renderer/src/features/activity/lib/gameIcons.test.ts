import { describe, expect, it } from 'vitest'
import { GAMES } from '../../../../../shared/gameCatalog'
import { gameIconPath } from './gameIcons'

describe('gameIconPath', () => {
  it('jogos com logo devolvem o caminho do SVG', () => {
    expect(gameIconPath('VALORANT')).toMatch(/^M/)
    expect(gameIconPath('Grand Theft Auto V')).toMatch(/^M/)
    expect(gameIconPath('Fortnite')).toMatch(/^M/)
  })

  it('Minecraft, Rocket League e Overwatch 2 têm logo (não caem no controle)', () => {
    expect(gameIconPath('Minecraft')).toMatch(/^M/)
    expect(gameIconPath('Rocket League')).toMatch(/^M/)
    expect(gameIconPath('Overwatch 2')).toMatch(/^M/)
  })

  it('jogo desconhecido devolve undefined', () => {
    expect(gameIconPath('Jogo Inexistente')).toBeUndefined()
  })

  it('todo logo mapeado pertence a um jogo do catálogo', () => {
    const names = new Set(GAMES.map((g) => g.name))
    const withLogo = [...names].filter((n) => gameIconPath(n))
    expect(withLogo.length).toBe(12)
  })
})
