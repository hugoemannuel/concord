import { describe, expect, it } from 'vitest'
import { devPageUrl, LLMS_URL, originOfApi, SDK_URL } from './devLinks'

describe('de onde o app fala com a Salinha', () => {
  it('desktop: a origem da API; web: a da própria página (a API é relativa)', () => {
    expect(originOfApi('https://app.x/api', undefined)).toBe('https://app.x')
    expect(originOfApi('https://app.x/api', 'file://')).toBe('https://app.x')
    expect(originOfApi('/api', 'https://eu.casa')).toBe('https://eu.casa')
  })
})

describe('endereços da documentação', () => {
  it('os que o app e o texto da IA usam', () => {
    expect(LLMS_URL).toBe('https://salinha.bhrx.com.br/dev/llms-full.txt')
    expect(SDK_URL).toBe('https://salinha.bhrx.com.br/dev/salinha.js')
    expect(devPageUrl('webhooks')).toBe('https://salinha.bhrx.com.br/dev/webhooks/')
  })
})
