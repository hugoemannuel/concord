import { channelSlug, SLOWMODE_OPTIONS, slowmodeLabel } from './channelNames'

describe('channelNames', () => {
  it('channelSlug: voz mantém maiúsculas; texto e fórum ficam em minúsculas', () => {
    expect(channelSlug('  Off Topic  Geral ')).toBe('off-topic-geral')
    expect(channelSlug('  Off Topic  Geral ', 'text')).toBe('off-topic-geral')
    expect(channelSlug('  Dúvidas Gerais ', 'forum')).toBe('dúvidas-gerais')
    expect(channelSlug('  Sala de Jogos  VIP ', 'voice')).toBe('Sala-de-Jogos-VIP')
  })

  it('modo lento: desligado, segundos, minutos e horas', () => {
    expect(SLOWMODE_OPTIONS[0]).toEqual({ value: 0, label: 'Desligado' })
    expect([slowmodeLabel(30), slowmodeLabel(120), slowmodeLabel(21600)]).toEqual(['30 s', '2 min', '6 h'])
  })
})
