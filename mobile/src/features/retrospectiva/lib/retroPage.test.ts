import { ensureMediaToken } from '../../chat/store/mediaToken'
import { MUITO, ONTEM } from './fakeStories'
import { badgeImage, emojiImage, parsePageMessage, retroHtml } from './retroPage'

jest.mock('../../chat/store/mediaToken', () => ({ ensureMediaToken: jest.fn() }))

const request = { story: MUITO, year: 2026, insets: { top: 1, bottom: 2 }, badge: null, emoji: null }

describe('retroPage', () => {
  it('escreve o pedido antes do script da página, sem deixar o nome da pessoa fechar a tag', () => {
    const story = { ...MUITO, person: { name: "</script>$& Bia", avatar_url: null } }
    const html = retroHtml('<html><head><script>tela()</script></head></html>', { ...request, story })
    expect(html.indexOf('__RETRO__')).toBeLessThan(html.indexOf('tela()'))
    expect(html).toContain('\\u003c/script>$& Bia')
    expect(html.match(/<\/script>/g)).toHaveLength(2)
  })

  it('entende fechar e os pedidos com imagem; o resto é ignorado', () => {
    expect(parsePageMessage('{"type":"close"}')).toEqual({ type: 'close' })
    expect(parsePageMessage('{"type":"share","id":3,"png":"AAA"}')).toEqual({ type: 'share', id: 3, png: 'AAA' })
    expect(parsePageMessage('{"type":"share","id":3}')).toBeNull()
    expect(parsePageMessage('{"type":"apagar","id":3,"png":"A"}')).toBeNull()
    expect(parsePageMessage('oi')).toBeNull()
  })

  it('a arte do badge mais raro; sem badge (ou sem arte), nada', () => {
    expect(badgeImage(MUITO, { 'coruja-3': 'QQ' })).toBe('data:image/webp;base64,QQ')
    expect(badgeImage(MUITO, {})).toBeNull()
    expect(badgeImage(ONTEM, { 'coruja-3': 'QQ' })).toBeNull()
  })

  it('emoji de servidor vira imagem; emoji comum e falha do token, não', async () => {
    const custom = { ...MUITO, reactions: { given: 1, received: 0, favorite: { emoji: '<:11111111-1111-1111-1111-111111111111>', count: 1 } } }
    jest.mocked(ensureMediaToken).mockResolvedValueOnce('tk').mockRejectedValueOnce(new Error('rede'))
    expect(await emojiImage(custom)).toMatch(/emojis\/11111111-1111-1111-1111-111111111111\/file\?token=tk$/)
    expect(await emojiImage(custom)).toBeNull()
    expect(await emojiImage(MUITO)).toBeNull()
  })
})
