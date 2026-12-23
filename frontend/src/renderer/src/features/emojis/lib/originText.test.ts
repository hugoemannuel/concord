import { describe, expect, it } from 'vitest'
import { originText } from './originText'

describe('originText', () => {
  it('mostra o nome do servidor', () => {
    expect(originText({ server_name: 'Alfa' })).toBe('de Alfa')
  })

  it('servidor privado não tem nome', () => {
    expect(originText({ private: true, server_name: 'Segredo' })).toBe('de um servidor privado')
  })

  it('figurinha do app vem da Salinha, não de um servidor', () => {
    expect(originText({ server_name: 'Salinha', official: true })).toBe('da Salinha')
  })

  it('sem origem conhecida não inventa', () => {
    expect(originText(undefined)).toBe('de outro servidor')
  })
})
