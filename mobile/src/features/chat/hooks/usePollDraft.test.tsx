import { act, renderHook } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { usePollDraft } from './usePollDraft'

async function setup(create = jest.fn().mockResolvedValue(undefined), done = jest.fn()) {
  const hook = await renderHook(() => usePollDraft(create, done))
  return { hook, create, done }
}

describe('usePollDraft', () => {
  it('sem pergunta ou com menos de duas respostas não publica', async () => {
    const { hook, create } = await setup()
    expect(hook.result.current.error).toBe('Escreva a pergunta.')
    await act(async () => hook.result.current.setQuestion('Jantar?'))
    expect(hook.result.current.error).toBe('Preencha pelo menos duas respostas.')
    await act(async () => hook.result.current.publish())
    expect(create).not.toHaveBeenCalled()
  })

  it('publica o rascunho (sem respostas vazias) e fecha', async () => {
    const { hook, create, done } = await setup()
    await act(async () => {
      hook.result.current.setQuestion('Jantar?')
      hook.result.current.setAnswer(0, { text: 'Pizza', emoji: '🍕' })
      hook.result.current.setAnswer(1, { text: 'Sushi' })
      hook.result.current.addAnswer()
      hook.result.current.setDuration(72)
      hook.result.current.setMultiselect(true)
    })
    await act(async () => hook.result.current.publish())
    expect(create).toHaveBeenCalledWith({ question: 'Jantar?', answers: [{ text: 'Pizza', emoji: '🍕' }, { text: 'Sushi' }], duration_hours: 72, allow_multiselect: true })
    expect(done).toHaveBeenCalled()
  })

  it('nunca menos de duas respostas no rascunho', async () => {
    const { hook } = await setup()
    await act(async () => hook.result.current.removeAnswer(0))
    expect(hook.result.current.draft.answers).toHaveLength(2)
  })

  it('modo lento ou falha: avisa e não fecha', async () => {
    const create = jest.fn().mockRejectedValueOnce(new ApiError(429, 'modo lento', 'slowmode', { retry_after: 7 })).mockRejectedValueOnce(new Error('x'))
    const { hook, done } = await setup(create)
    await act(async () => {
      hook.result.current.setQuestion('Jantar?')
      hook.result.current.setAnswer(0, { text: 'A' })
      hook.result.current.setAnswer(1, { text: 'B' })
    })
    await act(async () => hook.result.current.publish())
    expect(hook.result.current.failure).toBe('Modo lento: aguarde 7 s para mandar outra mensagem.')
    await act(async () => hook.result.current.publish())
    expect(hook.result.current.failure).toBe('Falha ao criar a enquete.')
    expect(done).not.toHaveBeenCalled()
  })
})
