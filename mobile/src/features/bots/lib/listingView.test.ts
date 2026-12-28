import { fullBot } from './botFixture'
import { botByline, botStatus, listingBlock, serverCountText } from './listingView'

describe('estado do bot', () => {
  it.each([
    [fullBot({ visibility: 'private' }), 'Privado'],
    [fullBot({ visibility: 'public' }), 'Público'],
    [fullBot({ listing: 'pending' }), 'Em análise'],
    [fullBot({ listing: 'approved' }), 'Na vitrine'],
    [fullBot({ listing: 'rejected' }), 'Recusado'],
    [fullBot({ listing: 'approved', suspended: true }), 'Parado']
  ])('%#: %s', (bot, label) => expect(botStatus(bot).label).toBe(label))

  it('o que falta para pedir a vitrine', () => {
    expect(listingBlock(fullBot({ visibility: 'private' }))).toContain('público')
    expect(listingBlock(fullBot({ description: '' }))).toContain('descrição')
    expect(listingBlock(fullBot())).toBeNull()
  })

  it('em quantos servidores está', () => {
    expect([0, 1, 2].map(serverCountText)).toEqual(['Em nenhum servidor ainda', 'Em 1 servidor', 'Em 2 servidores'])
  })

  it('uma linha com o dono e os servidores', () => {
    const bot = fullBot({ owner: { id: 'u', display_name: 'Bia' }, server_count: 3 })
    expect(botByline(bot)).toBe('Criado por Bia · Em 3 servidores')
    expect(botByline({ ...bot, owner: null })).toBe('Sem dono · Em 3 servidores')
  })
})
