import { fetchRetro, fetchRetroWindow } from '../api/retrospectiva'
import { MUITO } from '../lib/fakeStories'
import { announcesRetro, useRetrospectivaStore } from './retrospectivaStore'

jest.mock('../api/retrospectiva', () => ({ fetchRetro: jest.fn(), fetchRetroWindow: jest.fn() }))
const mockToast = jest.fn()
jest.mock('../../../shared/store/toastStore', () => ({ showToast: (...args: unknown[]) => mockToast(...args) }))

const store = (): ReturnType<typeof useRetrospectivaStore.getState> => useRetrospectivaStore.getState()
const OPEN = { open: true, year: 2026, preview: false }

beforeEach(() => {
  jest.clearAllMocks()
  store().reset()
})

describe('retrospectivaStore', () => {
  it('fechada: não há entrada nem anúncio', async () => {
    jest.mocked(fetchRetroWindow).mockResolvedValue({ ...OPEN, open: false })
    await store().check()
    expect(store().available).toBe(false)
    expect(announcesRetro(store())).toBe(false)
  })

  it('aberta: aparece e é anunciada; a prévia do time aparece sem anúncio', async () => {
    jest.mocked(fetchRetroWindow).mockResolvedValue(OPEN)
    await store().check()
    expect(store().available).toBe(true)
    expect(announcesRetro(store())).toBe(true)
    jest.mocked(fetchRetroWindow).mockResolvedValue({ ...OPEN, preview: true })
    await store().check()
    expect(store().available).toBe(true)
    expect(announcesRetro(store())).toBe(false)
  })

  it('sem rede, fica com o que sabia', async () => {
    jest.mocked(fetchRetroWindow).mockResolvedValueOnce(OPEN).mockRejectedValueOnce(new Error('sem rede'))
    await store().check()
    await store().check()
    expect(store().available).toBe(true)
  })

  it('abrir busca os números e mostra a história', async () => {
    jest.mocked(fetchRetro).mockResolvedValue({ ...OPEN, ...MUITO })
    await store().show()
    expect(store()).toMatchObject({ loading: false, year: 2026 })
    expect(store().story?.title.key).toBe('caracol')
    store().hide()
    expect(store().story).toBeNull()
  })

  it('dois cliques fazem um pedido só', async () => {
    jest.mocked(fetchRetro).mockResolvedValue({ ...OPEN, ...MUITO })
    await Promise.all([store().show(), store().show()])
    expect(fetchRetro).toHaveBeenCalledTimes(1)
  })

  it('falhou: avisa e não abre', async () => {
    jest.mocked(fetchRetro).mockRejectedValue(new Error('500'))
    await store().show()
    expect(mockToast).toHaveBeenCalledTimes(1)
    expect(store()).toMatchObject({ loading: false, story: null })
  })

  it('a janela fechou entre o anúncio e o clique: some a entrada', async () => {
    jest.mocked(fetchRetroWindow).mockResolvedValue(OPEN)
    await store().check()
    jest.mocked(fetchRetro).mockResolvedValue({ ...OPEN, open: false })
    await store().show()
    expect(store()).toMatchObject({ available: false, story: null })
    expect(mockToast).toHaveBeenCalledTimes(1)
  })

  it('saiu da conta no meio do pedido: a história não abre na conta seguinte', async () => {
    let answer: (r: Awaited<ReturnType<typeof fetchRetro>>) => void = () => undefined
    jest.mocked(fetchRetro).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const pending = store().show()
    store().reset()
    answer({ ...OPEN, ...MUITO })
    await pending
    expect(store().story).toBeNull()
  })
})
