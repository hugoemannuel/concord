import { describe, expect, it } from 'vitest'
import { COBBLEVERSE_INSTALLER_URL, GAME_SERVERS, gameServersStat } from './gameServers'

describe('GAME_SERVERS', () => {
  it('Minecraft, Terraria e Cobbleverse, com versão e endereço; só o Terraria tem porta', () => {
    expect(GAME_SERVERS).toEqual([
      {
        id: 'minecraft',
        name: 'Minecraft',
        version: 'Java 26.3 e Bedrock',
        address: 'mine-salinha.bhrx.com.br',
        note: 'No Bedrock (celular e Windows), use o mesmo endereço. A porta já vem preenchida.'
      },
      { id: 'terraria', name: 'Terraria', version: '1.4.6.2', address: 'terraria-salinha.bhrx.com.br', port: 7777 },
      {
        id: 'cobbleverse',
        name: 'Minecraft Cobbleverse',
        version: 'Java 1.21.1',
        address: 'cobbleverse-salinha.bhrx.com.br',
        installerUrl: 'https://salinha.bhrx.com.br/cobbleverse/instalar-cobbleverse.bat'
      }
    ])
  })

  it('só o Cobbleverse tem instalador de mods, o mesmo link do anúncio', () => {
    expect(COBBLEVERSE_INSTALLER_URL).toBe('https://salinha.bhrx.com.br/cobbleverse/instalar-cobbleverse.bat')
    expect(GAME_SERVERS.filter((s) => s.installerUrl).map((s) => [s.id, s.installerUrl])).toEqual([
      ['cobbleverse', COBBLEVERSE_INSTALLER_URL]
    ])
  })
})

describe('gameServersStat', () => {
  it('conta os servidores no singular e no plural', () => {
    expect(gameServersStat(1)).toBe('1 servidor')
    expect(gameServersStat(2)).toBe('2 servidores')
    expect(gameServersStat(GAME_SERVERS.length)).toBe('3 servidores')
  })
})
