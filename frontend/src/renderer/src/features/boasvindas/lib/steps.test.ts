import { describe, expect, it } from 'vitest'
import type { WelcomeQuestion, WelcomeView } from '../api/boasVindas'
import { allSteps, canReview, finishesHere, startIndex, stepButton, stepsFor, toggleAnswer, type WelcomeStep } from './steps'

const question = (id: string, over: Partial<WelcomeQuestion> = {}): WelcomeQuestion => ({
  id,
  text: id,
  multiple: false,
  required: false,
  options: [
    { id: 'a', text: 'A' },
    { id: 'b', text: 'B' }
  ],
  ...over
})

const view = (over: Partial<WelcomeView> = {}): WelcomeView => ({
  enabled: true,
  show: true,
  rules_pending: true,
  completed: false,
  message: 'Oi',
  channel_ids: ['c1'],
  rules: ['Respeito'],
  rules_version: 1,
  questions: [question('q1'), question('q2')],
  answers: {},
  ...over
})

const kinds = (steps: WelcomeStep[]): string[] => steps.map((s) => (s.kind === 'question' ? s.question.id : s.kind))

describe('stepsFor', () => {
  it('quem entra vê tudo, e só as partes que existem', () => {
    expect(kinds(stepsFor(view(), 'entry'))).toEqual(['message', 'rules', 'q1', 'q2', 'channels'])
    expect(kinds(allSteps({ message: '', rules: [], questions: [question('q1')], channel_ids: [] }))).toEqual(['q1'])
  })

  it('quem fechou depois de aceitar continua nas perguntas', () => {
    expect(kinds(stepsFor(view({ rules_pending: false }), 'entry'))).toEqual(['q1', 'q2', 'channels'])
  })

  it('sem regras, a mensagem continua na frente', () => {
    expect(kinds(stepsFor(view({ rules: [], rules_pending: false }), 'entry'))).toEqual(['message', 'q1', 'q2', 'channels'])
  })

  it('novo aceite: só as regras', () => {
    expect(kinds(stepsFor(view({ completed: true }), 'entry'))).toEqual(['rules'])
  })

  it('rever: regras e perguntas', () => {
    expect(kinds(stepsFor(view({ completed: true, rules_pending: false }), 'review'))).toEqual(['rules', 'q1', 'q2'])
  })
})

describe('startIndex', () => {
  const steps = stepsFor(view({ rules_pending: false }), 'entry')
  it('sem respostas começa do começo', () => {
    expect(startIndex(steps, {}, 'entry')).toBe(0)
  })
  it('continua na pergunta seguinte à última respondida', () => {
    expect(startIndex(steps, { q1: ['a'] }, 'entry')).toBe(1)
  })
  it('novo aceite no meio das perguntas: volta às regras, não à pergunta', () => {
    const again = stepsFor(view(), 'entry')
    expect(startIndex(again, { q1: ['a'] }, 'entry')).toBe(0)
  })
  it('respondeu tudo mas não concluiu: volta à última pergunta', () => {
    expect(startIndex(steps, { q1: ['a'], q2: ['b'] }, 'entry')).toBe(1)
  })
  it('rever sempre começa do começo', () => {
    expect(startIndex(steps, { q1: ['a'] }, 'review')).toBe(0)
  })
})

describe('finishesHere', () => {
  it('termina na última regra ou pergunta, antes dos canais', () => {
    const steps = stepsFor(view(), 'entry')
    expect(steps.map((_, i) => finishesHere(steps, i))).toEqual([false, false, false, true, true])
  })
})

describe('toggleAnswer', () => {
  it('escolha única troca; a mesma desmarca', () => {
    const q = question('q1')
    expect(toggleAnswer({ q1: ['a'] }, q, 'b')).toEqual({ q1: ['b'] })
    expect(toggleAnswer({ q1: ['a'] }, q, 'a')).toEqual({ q1: [] })
  })
  it('várias: soma e tira', () => {
    const q = question('q1', { multiple: true })
    expect(toggleAnswer({}, q, 'b')).toEqual({ q1: ['b'] })
    expect(toggleAnswer({ q1: ['a'], q2: ['b'] }, q, 'b')).toEqual({ q1: ['a', 'b'], q2: ['b'] })
  })
})

describe('stepButton', () => {
  const button = (step: WelcomeStep, over: Partial<Parameters<typeof stepButton>[0]> = {}): string => {
    const b = stepButton({ step, mode: 'entry', last: false, answers: {}, agreed: false, ...over })
    return `${b.label}${b.disabled ? ' (travado)' : ''}`
  }
  const ask = (required: boolean): WelcomeStep => ({ kind: 'question', question: question('q1', { required }) })

  it('regras pedem a marca de aceite', () => {
    expect(button({ kind: 'rules' })).toBe('Aceitar as regras (travado)')
    expect(button({ kind: 'rules' }, { agreed: true })).toBe('Aceitar as regras')
    expect(button({ kind: 'rules' }, { mode: 'review' })).toBe('Continuar')
    expect(button({ kind: 'rules' }, { mode: 'review', last: true })).toBe('Fechar')
  })
  it('pergunta opcional pula; obrigatória trava', () => {
    expect(button(ask(false))).toBe('Pular')
    expect(button(ask(true))).toBe('Próxima (travado)')
    expect(button(ask(true), { answers: { q1: ['a'] }, last: true })).toBe('Concluir')
  })
  it('rever salva no fim', () => {
    expect(button(ask(false), { mode: 'review' })).toBe('Próxima')
    expect(button(ask(true), { mode: 'review', last: true })).toBe('Salvar respostas (travado)')
  })
  it('mensagem e canais', () => {
    expect(button({ kind: 'message' })).toBe('Continuar')
    expect(button({ kind: 'channels' })).toBe('Começar')
  })
})

describe('canReview', () => {
  it('só com algo para rever', () => {
    expect(canReview(undefined)).toBe(false)
    expect(canReview(view({ enabled: false }))).toBe(false)
    expect(canReview(view({ rules: [], questions: [] }))).toBe(false)
    expect(canReview(view({ rules: [] }))).toBe(true)
  })
})
