import { draftSession, forgetDrafts, isSettled, submitDraft, unsavedDraft, type SubmitResult } from './draftQueue'

/** Um servidor que responde quando o teste manda, com o que ficou gravado. */
function server(saved = ''): {
  state: { saved: string }
  calls: string[]
  save: (text: string) => Promise<void>
  answer: (ok?: boolean) => Promise<void>
} {
  const state = { saved }
  const calls: string[] = []
  const waiting: ((ok: boolean) => void)[] = []
  return {
    state,
    calls,
    save: (text) => {
      calls.push(text)
      return new Promise((resolve, reject) =>
        waiting.push((ok) => {
          if (!ok) return reject(new Error('offline'))
          state.saved = text
          resolve()
        })
      )
    },
    answer: async (ok = true) => {
      for (let i = 0; i < 20 && waiting.length === 0; i++) await Promise.resolve()
      waiting.shift()!(ok)
      await Promise.resolve()
    }
  }
}

const onError = jest.fn()
const submit = (s: ReturnType<typeof server>, draft: string, key = 'note:ana'): Promise<SubmitResult> =>
  submitDraft({ key, session: draftSession(), draft, saved: s.state.saved, save: s.save, onError })

beforeEach(() => {
  forgetDrafts()
  onError.mockClear()
})

describe('submitDraft', () => {
  it('sem mudança (a não ser espaço nas pontas) não chama o servidor; apagar tudo é mudança', async () => {
    const s = server('x')
    expect(await submit(s, ' x ')).toBe('unchanged')
    expect(s.calls).toEqual([])
    const clearing = submit(s, '')
    await s.answer()
    expect(await clearing).toBe('saved')
    expect(s.state.saved).toBe('')
  })

  it('campo em que nada foi digitado não grava; só salvo ou igual libera o campo', async () => {
    const s = server('x')
    const untouched = { key: 'note:ana', session: draftSession(), draft: null, saved: 'x', save: s.save, onError }
    expect(await submitDraft(untouched)).toBe('unchanged')
    expect(s.calls).toEqual([])
    const results: SubmitResult[] = ['unchanged', 'sending', 'saved', 'failed', 'discarded']
    expect(results.filter(isSettled)).toEqual(['unchanged', 'saved'])
  })

  it('voltar ao texto antigo com a gravação no ar grava de novo, em ordem', async () => {
    const s = server('A')
    const toB = submit(s, 'B')
    const backToA = submit(s, 'A')
    await s.answer()
    await toB
    expect(s.calls).toEqual(['B', 'A'])
    await s.answer()
    expect(await backToA).toBe('saved')
    expect(s.state.saved).toBe('A')
  })

  it('sair do campo e fechar o cartão logo depois grava uma vez só', async () => {
    const s = server()
    const blur = submit(s, 'novo')
    expect(await submit(s, 'novo')).toBe('sending')
    await s.answer()
    await blur
    expect(s.calls).toEqual(['novo'])
  })

  it('a falha avisa e guarda o texto para o campo reabrir; salvar depois limpa', async () => {
    const s = server()
    const first = submit(s, 'texto longo')
    await s.answer(false)
    expect(await first).toBe('failed')
    expect(onError).toHaveBeenCalledTimes(1)
    expect(unsavedDraft('note:ana')).toBe('texto longo')
    expect(unsavedDraft('note:bia')).toBeNull()
    const again = submit(s, 'texto longo')
    await s.answer()
    expect(await again).toBe('saved')
    expect(unsavedDraft('note:ana')).toBeNull()
  })

  it('falha seguida de um texto mais novo: vale o novo', async () => {
    const s = server()
    const old = submit(s, 'velho')
    const next = submit(s, 'novo')
    await s.answer(false)
    expect(await old).toBe('failed')
    expect(unsavedDraft('note:ana')).toBeNull()
    await s.answer()
    expect(await next).toBe('saved')
    expect(s.state.saved).toBe('novo')
  })

  it('trocou de conta: o texto da outra não é gravado, nem o que esperava a vez', async () => {
    const s = server()
    const typedBy = draftSession()
    const sending = submit(s, 'um')
    const queued = submit(s, 'dois')
    for (let i = 0; i < 20 && s.calls.length === 0; i++) await Promise.resolve()
    expect(s.calls).toEqual(['um'])
    forgetDrafts()
    await s.answer(false)
    expect(await sending).toBe('discarded')
    expect(await queued).toBe('discarded')
    expect(s.calls).toEqual(['um'])
    expect(unsavedDraft('note:ana')).toBeNull()
    expect(onError).not.toHaveBeenCalled()
    const late = { key: 'note:ana', session: typedBy, draft: 'três', saved: '', save: s.save, onError }
    expect(await submitDraft(late)).toBe('discarded')
  })
})
