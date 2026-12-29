import { apiOrigin, devPageUrl, LLMS_URL, SDK_URL } from './devLinks'

it('de onde o app fala com a Salinha: a origem da API', () => {
  expect(apiOrigin('https://app.x/api')).toBe('https://app.x')
})

describe('endereços da documentação', () => {
  it('os que o app e o texto da IA usam', () => {
    expect(LLMS_URL).toBe('https://salinha.bhrx.com.br/dev/llms-full.txt')
    expect(SDK_URL).toBe('https://salinha.bhrx.com.br/dev/salinha.js')
    expect(devPageUrl('webhooks')).toBe('https://salinha.bhrx.com.br/dev/webhooks/')
  })
})
