import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { fetchTypingStyle, saveTypingStyle, type TypingStyleSettings } from '../api/typingStyle'
import { useTypingStyleStore } from './typingStyleStore'

vi.mock('../api/typingStyle', () => ({ fetchTypingStyle: vi.fn(), saveTypingStyle: vi.fn() }))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: toast }))

const settings: TypingStyleSettings = {
  animation: 'pontinhos',
  phrase_id: '',
  text: '',
  animations: ['pontinhos', 'cafe'],
  phrases: [{ id: 'textao', text: 'tá escrevendo um textão' }],
  max_text: 40
}
const store = () => useTypingStyleStore.getState()

describe('typingStyleStore', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    vi.mocked(fetchTypingStyle).mockResolvedValue(settings)
    await store().load()
  })

  it('carrega o que está salvo; servidor sem a rota deixa a tela escondida', async () => {
    expect(store().draft).toEqual({ animation: 'pontinhos', choice: '', text: '' })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(fetchTypingStyle).mockRejectedValue(new ApiError(404, 'not found'))
    await store().load()
    expect(store().saved).toBeNull()
    expect(store().draft).toBeNull()
  })

  it('salva o rascunho e passa a valer o que o servidor devolveu', async () => {
    vi.mocked(saveTypingStyle).mockResolvedValue({ ...settings, animation: 'cafe', text: 'já vai' })
    store().change({ animation: 'cafe' })
    store().change({ choice: 'propria', text: ' já   vai ' })
    await store().save()
    expect(saveTypingStyle).toHaveBeenCalledWith({ animation: 'cafe', phrase_id: '', text: 'já   vai' })
    expect(store().draft).toEqual({ animation: 'cafe', choice: 'propria', text: 'já vai' })
    expect(store().saving).toBe(false)
    expect(toast.success).toHaveBeenCalled()
  })

  it('o que a pessoa mudou enquanto salvava continua na tela', async () => {
    let answer = (_: TypingStyleSettings): void => {}
    vi.mocked(saveTypingStyle).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    store().change({ animation: 'cafe' })
    const saving = store().save()
    store().change({ animation: 'onda' })
    answer({ ...settings, animation: 'cafe' })
    await saving
    expect(store().saved?.animation).toBe('cafe')
    expect(store().draft?.animation).toBe('onda')
  })

  it('recusa mostra o motivo, mantém o rascunho e some ao editar', async () => {
    vi.mocked(saveTypingStyle).mockRejectedValue(new ApiError(400, 'a frase não pode ter link'))
    store().change({ choice: 'propria', text: 'golpe.com' })
    await store().save()
    expect(store().error).toBe('a frase não pode ter link')
    expect(store().draft?.text).toBe('golpe.com')
    store().change({ text: 'golpe' })
    expect(store().error).toBeNull()
  })

  it('falha de rede não mostra texto técnico', async () => {
    vi.mocked(saveTypingStyle).mockRejectedValue(new TypeError('Failed to fetch'))
    await store().save()
    expect(store().error).toBe('tente de novo daqui a pouco')
  })
})
