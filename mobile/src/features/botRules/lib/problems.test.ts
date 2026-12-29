import { ApiError } from '../../../shared/api/client'
import { errorPart, errorsOfRule, errorsUnder, problemsOf, saveErrorText } from './problems'

const refused = new ApiError(400, 'x', 'invalid_rules', {
  errors: [
    { path: 'rules[1].actions[0].channel_id', message: 'precisa ser o id de um canal, como 3f' },
    { path: 'rules[1].actions[0].content', message: 'escreva um texto ou mande ao menos um embed' },
    { path: 'rules[1].trigger.name', message: 'já existe outra regra com este comando' },
    { path: 'rules[1].trigger.description', message: 'é obrigatório' },
    { path: 'rules[1].actions[0].embeds[0].title', message: 'tem 300 letras; o máximo é 256' },
    { path: 'rules[0].trigger', message: 'x' },
    'lixo'
  ]
})

describe('erros nos campos', () => {
  it('lê a recusa e fala como gente', () => {
    const errors = errorsOfRule(problemsOf(refused), 1)
    expect(errors).toEqual({
      'actions[0].channel_id': 'Escolha um canal.',
      'actions[0].content': 'Escreva uma mensagem ou monte um cartão.',
      'trigger.name': 'Outra regra já usa este.',
      'trigger.description': 'Preencha este campo.',
      'actions[0].embeds[0].title': 'Tem 300 letras; o máximo é 256'
    })
    expect(errorsUnder(errorsUnder(errors, 'actions[0]'), 'embeds')).toEqual({ '[0].title': 'Tem 300 letras; o máximo é 256' })
  })
  it('outra falha não tem campos', () => {
    expect(problemsOf(new ApiError(500, 'x'))).toEqual([])
    expect(problemsOf(new Error('x'))).toEqual([])
  })
  it.each([
    [new ApiError(403, 'x', 'not_in_server'), 'precisam estar neste servidor'],
    [new ApiError(403, 'x', 'bot_suspended'), 'parou este bot'],
    [new ApiError(413, 'x', 'too_large'), 'grandes demais'],
    [new ApiError(404, 'x', 'bot_not_found'), 'não existe mais'],
    [new ApiError(429, 'x'), 'muitas vezes'],
    [undefined, 'Tente de novo']
  ])('diz o que houve: %s', (err, text) => expect(saveErrorText(err)).toContain(text))
})

describe('a parte com o primeiro erro', () => {
  it('na ordem da tela: gatilho, ações, o resto', () => {
    expect(errorPart({})).toBeNull()
    expect(errorPart({ name: 'x', 'actions[1].content': 'x', 'actions[0].channel_id': 'x' })).toBe('actions[0]')
    expect(errorPart({ 'actions[0].type': 'x', 'trigger.options[0].name': 'x' })).toBe('trigger')
    expect(errorPart({ 'conditions.cooldown_seconds': 'x' })).toBe('conditions')
  })
})
