import { describe, expect, it } from 'vitest'
import { GAME_SERVERS, gameServersStat } from './gameServers'

describe('GAME_SERVERS', () => {
  it('Minecraft e Terraria, com versão e endereço; só o Terraria tem porta', () => {
    expect(GAME_SERVERS).toEqual([
      { id: 'minecraft', name: 'Minecraft', version: 'Java 26.3', address: 'mine-salinha.bhrx.com.br' },
      { id: 'terraria', name: 'Terraria', version: '1.4.6.2', address: 'terraria-salinha.bhrx.com.br', port: 7777 }
    ])
  })
})

describe('gameServersStat', () => {
  it('conta os servidores no singular e no plural', () => {
    expect(gameServersStat(1)).toBe('1 servidor')
    expect(gameServersStat(2)).toBe('2 servidores')
    expect(gameServersStat(GAME_SERVERS.length)).toBe('2 servidores')
  })
})
