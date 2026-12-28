import { splitChannels } from './channelLinks'

const channels = [
  { id: 'g', name: 'geral' },
  { id: 'gm', name: 'geral-musica' },
  { id: 'b', name: 'bate papo' }
]

describe('splitChannels', () => {
  it('acha o canal pelo nome mais comprido, sem diferenciar maiúsculas, e deixa a pontuação de fora', () => {
    expect(splitChannels('vai no #Geral-musica, ou no #bate papo.', channels)).toEqual([
      { text: 'vai no ' },
      { text: '#Geral-musica', channel: channels[1] },
      { text: ', ou no ' },
      { text: '#bate papo', channel: channels[2] },
      { text: '.' }
    ])
  })

  it('canal que não existe, palavra que continua e "#" colado ficam texto', () => {
    for (const text of ['#nada', '#geralzinho', 'a#geral', 'C# é bom']) expect(splitChannels(text, channels)).toEqual([{ text }])
  })

  it('sem canais (DM) não procura nada', () => {
    expect(splitChannels('#geral', undefined)).toEqual([{ text: '#geral' }])
  })
})
