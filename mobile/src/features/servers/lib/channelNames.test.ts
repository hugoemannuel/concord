import { channelSlug, SLOWMODE_OPTIONS, slowmodeLabel } from './channelNames'

describe('channelNames', () => {
  it('channelSlug: minúsculas e hífens', () => {
    expect(channelSlug('  Off Topic  Geral ')).toBe('off-topic-geral')
  })

  it('modo lento: desligado, segundos, minutos e horas', () => {
    expect(SLOWMODE_OPTIONS[0]).toEqual({ value: 0, label: 'Desligado' })
    expect([slowmodeLabel(30), slowmodeLabel(120), slowmodeLabel(21600)]).toEqual(['30 s', '2 min', '6 h'])
  })
})
