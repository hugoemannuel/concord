import { ApiError } from '../../../shared/api/client'
import { activityLabel, messageCountLabel, suggestedTopicName, topicErrorMessage } from './topicTexts'

const NOW = Date.parse('2026-12-21T12:00:00Z')
const ago = (minutes: number): string => new Date(NOW - minutes * 60_000).toISOString()

describe('messageCountLabel', () => {
  it('singular e plural', () => {
    expect(messageCountLabel(1)).toBe('1 mensagem')
    expect(messageCountLabel(0)).toBe('0 mensagens')
    expect(messageCountLabel(12)).toBe('12 mensagens')
  })
})

describe('activityLabel', () => {
  it.each([
    [0, 'agora'],
    [5, 'há 5 min'],
    [180, 'há 3 h'],
    [60 * 24, 'há 1 dia'],
    [60 * 24 * 3, 'há 3 dias']
  ])('%i min atrás: %s', (minutes, label) => {
    expect(activityLabel(ago(minutes), NOW)).toBe(label)
  })

  it('mais de uma semana mostra a data; relógio adiantado conta como agora', () => {
    expect(activityLabel('2026-12-01T12:00:00Z', NOW)).toBe('01/12/2026')
    expect(activityLabel(ago(-10), NOW)).toBe('agora')
  })
})

describe('suggestedTopicName', () => {
  it('o começo da mensagem, numa linha só', () => {
    expect(suggestedTopicName({ content: '**vamos**\njogar?' })).toBe('vamos jogar?')
    expect(suggestedTopicName({ content: 'a'.repeat(80) })).toHaveLength(50)
    expect(suggestedTopicName(null)).toBe('')
  })
})

describe('topicErrorMessage', () => {
  const err = (status: number, code: string, body = {}) => new ApiError(status, 'x', code, body)
  it('traduz os códigos do servidor', () => {
    expect(topicErrorMessage(err(404, 'topic_not_found'), 'f')).toBe('Este tópico não existe mais ou você não tem acesso a ele.')
    expect(topicErrorMessage(err(403, 'missing_permission'), 'f')).toBe('Você não tem permissão para isso.')
    expect(topicErrorMessage(err(429, 'slowmode', { retry_after: 8 }), 'f')).toBe('Modo lento: aguarde 8 s para criar outro.')
    expect(topicErrorMessage(err(400, 'content_too_long'), 'f')).toBe('A mensagem passou do limite de caracteres.')
    expect(topicErrorMessage(err(500, 'internal'), 'Falhou.')).toBe('Falhou.')
    expect(topicErrorMessage(new Error('rede'), 'Falhou.')).toBe('Falhou.')
  })
})
