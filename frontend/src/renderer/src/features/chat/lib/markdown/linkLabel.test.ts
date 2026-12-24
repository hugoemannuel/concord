import { describe, expect, it } from 'vitest'
import { labelTrust } from './linkLabel'

const MAU = 'https://mau.com/x'

describe('labelTrust', () => {
  it('texto comum e o próprio endereço: link normal', () => {
    expect(labelTrust('Regras da mesa', MAU)).toBe('ok')
    expect(labelTrust('https://mau.com', MAU)).toBe('ok')
    expect(labelTrust('www.mau.com/outra', MAU)).toBe('ok')
    expect(labelTrust('mau.com', 'https://loja.mau.com')).toBe('ok')
    expect(labelTrust('Versão 1.2.3', MAU)).toBe('ok')
  })
  it('outro endereço escrito inteiro: não é link', () => {
    for (const text of ['https://banco.com', 'entre em www.banco.com', 'HTTPS://BANCO.COM', 'https://ban\u200bco.com']) {
      expect(labelTrust(text, MAU), text).toBe('fake')
    }
  })
  it('parece um site: o destino de verdade fica à vista', () => {
    for (const text of ['banco.com/login', 'README.md', 'banco\u2024com', 'ban\u202eco.com']) {
      expect(labelTrust(text, MAU), text).toBe('show-host')
    }
    // O fim do endereço é que manda: isto é do mau.com.
    expect(labelTrust('banco.com', 'https://banco.com.mau.com')).toBe('show-host')
  })
})
