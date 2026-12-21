import { describe, expect, it } from 'vitest'
import type { WelcomeQuestion, WelcomeView } from '../api/boasVindas'
import { ApiError } from '../../../shared/api/client'
import { advance, applyAdvance, canGoBack, commitStep } from './flow'
import { stepsFor, type WelcomeMode } from './steps'

const q = (id: string): WelcomeQuestion => ({ id, text: id, multiple: false, required: false, options: [{ id: 'a', text: 'A' }] })
const base: WelcomeView = {
  enabled: true,
  show: true,
  rules_pending: true,
  completed: false,
  message: 'Oi',
  channel_ids: ['c'],
  rules: ['r'],
  rules_version: 4,
  questions: [q('q1'), q('q2')],
  answers: {}
}

/** O que cada passo manda ao servidor, na ordem. */
async function sent(view: WelcomeView, mode: WelcomeMode): Promise<string[]> {
  const steps = stepsFor(view, mode)
  const calls: string[] = []
  for (let index = 0; index < steps.length; index++) {
    await commitStep(
      { steps, index, mode, view, answers: { q1: ['a'] } },
      {
        accept: async (v) => void calls.push(`aceite ${v}`),
        answer: async (_a, done) => void calls.push(done ? 'terminou' : 'guardou')
      }
    )
  }
  return calls
}

describe('commitStep', () => {
  it('entrando: aceita, guarda a cada pergunta e termina na última', async () => {
    expect(await sent(base, 'entry')).toEqual(['aceite 4', 'guardou', 'terminou'])
  })
  it('só mensagem (e canais): termina na mensagem', async () => {
    expect(await sent({ ...base, rules: [], rules_pending: false, questions: [] }, 'entry')).toEqual(['terminou'])
  })
  it('só regras: o aceite já termina', async () => {
    expect(await sent({ ...base, questions: [] }, 'entry')).toEqual(['aceite 4'])
  })
  it('revendo: só grava no fim, e não aceita de novo', async () => {
    expect(await sent({ ...base, completed: true, rules_pending: false }, 'review')).toEqual(['terminou'])
  })
})

describe('advance', () => {
  const run = async (index: number, mode: WelcomeMode, error?: Error): Promise<{ result: unknown; said: string[] }> => {
    const view = mode === 'review' ? { ...base, completed: true, rules_pending: false } : base
    const said: string[] = []
    const act = async (): Promise<void> => {
      if (error) throw error
    }
    const deps = { accept: act, answer: act, fail: (m: string) => said.push(m), saved: (m: string) => said.push(m) }
    const result = await advance({ steps: stepsFor(view, mode), index, mode, view, answers: {} }, deps)
    return { result, said }
  }
  it('segue, termina e avisa que salvou ao rever', async () => {
    expect(await run(0, 'entry')).toEqual({ result: { to: 1 }, said: [] })
    expect(await run(4, 'entry')).toEqual({ result: 'end', said: [] })
    expect(await run(2, 'review')).toEqual({ result: 'end', said: ['Respostas salvas.'] })
  })
  it('com erro fica no passo; se as regras mudaram, relê', async () => {
    expect(await run(1, 'entry', new Error(''))).toEqual({ result: 'stay', said: ['Não foi possível salvar. Tente de novo.'] })
    expect((await run(1, 'entry', new ApiError(409, 'x', 'rules_changed'))).result).toBe('stale')
  })
})

it('applyAdvance leva a tela ao passo, ao fim ou à releitura', () => {
  const run = (result: Parameters<typeof applyAdvance>[0]): string[] => {
    const did: string[] = []
    applyAdvance(result, { goTo: (i) => did.push(`passo ${i}`), end: () => did.push('fim'), reread: () => did.push('relê') })
    return did
  }
  expect(run({ to: 2 })).toEqual(['passo 2'])
  expect(run('stay')).toEqual([])
  expect(run('end')).toEqual(['fim'])
  expect(run('stale')).toEqual(['fim', 'relê'])
})

it('canGoBack: não volta às regras aceitas nem sai dos canais', () => {
  const entry = stepsFor(base, 'entry')
  expect(entry.map((_, i) => canGoBack(entry, i, 'entry'))).toEqual([false, true, false, true, false])
  const review = stepsFor({ ...base, completed: true }, 'review')
  expect(review.map((_, i) => canGoBack(review, i, 'review'))).toEqual([false, true, true])
})
