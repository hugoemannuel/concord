import { curlExample, webhookChannels, webhookLine, webhookNameError, webhookUrl, webhookUrlHidden } from './webhookView'
import { webhook } from './webhookFixture'

const NOW = Date.parse('2026-12-23T12:00:00Z')

describe('endereço do webhook', () => {
  it('é a origem da API mais o caminho; na tela o segredo aparece escondido', () => {
    expect(webhookUrl(webhook(), 'https://app.x')).toBe('https://app.x/api/webhooks/w1/segredo')
    expect(webhookUrlHidden(webhook(), 'https://app.x')).toBe('https://app.x/api/webhooks/w1/••••••••')
  })

  it('o exemplo do terminal sai pronto para colar', () => {
    expect(curlExample('https://x/w')).toBe('curl -H "Content-Type: application/json" -d "{\\"content\\": \\"Oi, turma!\\"}" "https://x/w"')
  })
})

describe('a lista', () => {
  it('canal, quem criou e o último uso', () => {
    const channels = [{ id: 'c1', name: 'geral' }]
    expect(webhookLine(webhook(), channels, NOW)).toBe('#geral · Criado por Bia · Nunca usado')
    const used = webhook({ created_by: null, last_used_at: '2026-12-23T11:00:00Z' })
    expect(webhookLine(used, [], NOW)).toBe('canal apagado · Usado há 1 hora')
    const older = webhook({ created_by: null, last_used_at: '2026-12-20T11:00:00Z' })
    expect(webhookLine(older, channels, NOW)).toBe('#geral · Usado há 3 dias')
    expect(webhookLine(webhook({ created_by: null, last_used_at: '2026-12-23T11:59:50Z' }), channels, NOW)).toContain('agora há pouco')
  })

  it('só canal de texto comum recebe webhook', () => {
    const list = [
      { id: 'a', type: 'text' },
      { id: 'b', type: 'voice' },
      { id: 'c', type: 'forum' },
      { id: 'd', type: 'text', is_system: true },
      { id: 'e', type: 'text', managed: true }
    ]
    expect(webhookChannels(list as never).map((c) => c.id)).toEqual(['a'])
  })

  it('confere o nome', () => {
    expect(webhookNameError('Avisos')).toBeNull()
    expect(webhookNameError('  ')).toBeTruthy()
    expect(webhookNameError('x'.repeat(65))).toBeTruthy()
  })
})
