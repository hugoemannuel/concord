import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchRetro, fetchRetroWindow } from '../api/retrospectiva'
import { MUITO } from '../lib/fakeStories'
import { announcesRetro, useRetrospectivaStore } from './retrospectivaStore'

vi.mock('../api/retrospectiva', () => ({ fetchRetro: vi.fn(), fetchRetroWindow: vi.fn() }))
const toast = vi.hoisted(() => ({ error: vi.fn() }))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: toast }))

const store = (): ReturnType<typeof useRetrospectivaStore.getState> => useRetrospectivaStore.getState()
const OPEN = { open: true, year: 2026, preview: false }

beforeEach(() => {
  vi.clearAllMocks()
  store().reset()
})

describe('retrospectivaStore', () => {
  it('fechada: não há entrada nem anúncio', async () => {
    vi.mocked(fetchRetroWindow).mockResolvedValue({ ...OPEN, open: false })
    await store().check()
    expect(store().available).toBe(false)
    expect(announcesRetro(store())).toBe(false)
  })

  it('aberta: aparece e é anunciada; a prévia do time aparece sem anúncio', async () => {
    vi.mocked(fetchRetroWindow).mockResolvedValue(OPEN)
    await store().check()
    expect(store().available).toBe(true)
    expect(announcesRetro(store())).toBe(true)
    vi.mocked(fetchRetroWindow).mockResolvedValue({ ...OPEN, preview: true })
    await store().check()
    expect(store().available).toBe(true)
    expect(announcesRetro(store())).toBe(false)
  })

  it('sem rede, fica com o que sabia', async () => {
    vi.mocked(fetchRetroWindow).mockResolvedValueOnce(OPEN).mockRejectedValueOnce(new Error('sem rede'))
    await store().check()
    await store().check()
    expect(store().available).toBe(true)
  })

  it('abrir busca os números e mostra a história', async () => {
    vi.mocked(fetchRetro).mockResolvedValue({ ...OPEN, ...MUITO })
    await store().show()
    expect(store()).toMatchObject({ loading: false, year: 2026 })
    expect(store().story?.title.key).toBe('caracol')
    store().hide()
    expect(store().story).toBeNull()
  })

  it('dois cliques fazem um pedido só', async () => {
    vi.mocked(fetchRetro).mockResolvedValue({ ...OPEN, ...MUITO })
    await Promise.all([store().show(), store().show()])
    expect(fetchRetro).toHaveBeenCalledTimes(1)
  })

  it('falhou: avisa e não abre', async () => {
    vi.mocked(fetchRetro).mockRejectedValue(new Error('500'))
    await store().show()
    expect(toast.error).toHaveBeenCalledOnce()
    expect(store()).toMatchObject({ loading: false, story: null })
  })

  it('a janela fechou entre o anúncio e o clique: some a entrada', async () => {
    vi.mocked(fetchRetroWindow).mockResolvedValue(OPEN)
    await store().check()
    vi.mocked(fetchRetro).mockResolvedValue({ ...OPEN, open: false })
    await store().show()
    expect(store()).toMatchObject({ available: false, story: null })
    expect(toast.error).toHaveBeenCalledOnce()
  })

  it('saiu da conta no meio do pedido: a história não abre na conta seguinte', async () => {
    let answer: (r: Awaited<ReturnType<typeof fetchRetro>>) => void = () => undefined
    vi.mocked(fetchRetro).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const pending = store().show()
    store().reset()
    answer({ ...OPEN, ...MUITO })
    await pending
    expect(store().story).toBeNull()
  })
})
