import { asCallQuality, formatDuration, isPoorQuality, qualityBars, qualityLabel } from './connectionQuality'

describe('connectionQuality', () => {
  it('normaliza e conta as barrinhas', () => {
    expect(asCallQuality('good')).toBe('good')
    expect(asCallQuality(3)).toBe('unknown')
    expect(['excellent', 'good', 'poor', 'lost', 'unknown'].map((q) => qualityBars(asCallQuality(q)))).toEqual([3, 2, 1, 0, 0])
    expect(isPoorQuality('lost')).toBe(true)
    expect(isPoorQuality('good')).toBe(false)
  })
  it('texto para mim e para os outros', () => {
    expect(qualityLabel('excellent', null)).toBe('Sua conexão está excelente.')
    expect(qualityLabel('good', 'Bia')).toBe('Conexão de Bia: boa.')
    expect(qualityLabel('poor', 'Bia')).toBe('A conexão de Bia está ruim: a voz pode falhar ou chegar atrasada.')
    expect(qualityLabel('lost', null)).toBe('Sua conexão caiu — tentando recuperar.')
    expect(qualityLabel('unknown', null)).toBe('Medindo a conexão…')
  })
  it('duração', () => {
    expect(formatDuration(5)).toBe('00:05')
    expect(formatDuration(754)).toBe('12:34')
    expect(formatDuration(3725)).toBe('1:02:05')
  })
})
