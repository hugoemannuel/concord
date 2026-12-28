import { EMOTE_CATEGORIES } from './emotes'
import { channelSuggestions, emojiSuggestions } from './tokenSuggestions'

const channel = (name: string, type = 'text') => ({ id: name, name, type })
const values = (list: { value: string }[]) => list.map((s) => s.value)

describe('sugestões de "#" e ":"', () => {
  it('canais: quem começa com o texto primeiro, sem acento; canal de voz não entra', () => {
    const channels = [channel('bate-gé'), channel('geral'), channel('Geral', 'voice')]
    expect(values(channelSuggestions('ge', channels))).toEqual(['#geral', '#bate-gé'])
    expect(channelSuggestions('', channels)).toHaveLength(2)
    expect(channelSuggestions('zzz', channels)).toEqual([])
  })

  it('emojis: os dos servidores vêm antes dos comuns, e nenhum se repete', () => {
    const mine = [{ id: 'e1', name: 'fogaréu', server_id: 's1' }]
    expect(values(emojiSuggestions('fog', mine, [EMOTE_CATEGORIES[0], EMOTE_CATEGORIES[0]]))).toEqual(['<:fogaréu:e1>', '🔥'])
    expect(values(emojiSuggestions('joinha', [], EMOTE_CATEGORIES))).toEqual(['👍'])
  })

  it('no máximo oito', () => {
    const mine = Array.from({ length: 30 }, (_, i) => ({ id: `e${i}`, name: `gato${i}`, server_id: 's1' }))
    expect(emojiSuggestions('gato', mine, EMOTE_CATEGORIES)).toHaveLength(8)
  })
})
