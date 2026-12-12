import { GAME_SERVERS, serverCountText } from './gameServers'

describe('GAME_SERVERS', () => {
  it('Minecraft e Terraria com versão, endereço e porta (só no Terraria)', () => {
    expect(GAME_SERVERS).toEqual([
      { id: 'minecraft', name: 'Minecraft', version: 'Java 26.3', address: 'mine-salinha.bhrx.com.br' },
      { id: 'terraria', name: 'Terraria', version: '1.4.6.2', address: 'terraria-salinha.bhrx.com.br', port: 7777 }
    ])
  })
})

describe('serverCountText', () => {
  it('singular com um servidor', () => {
    expect(serverCountText(1)).toBe('1 servidor')
  })
  it('plural com zero ou vários', () => {
    expect(serverCountText(0)).toBe('0 servidores')
    expect(serverCountText(2)).toBe('2 servidores')
  })
})
