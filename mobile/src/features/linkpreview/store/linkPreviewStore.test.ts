import { getLinkPreview } from '../api/linkPreviews'
import { useLinkPreviewStore } from './linkPreviewStore'

jest.mock('../api/linkPreviews', () => ({ getLinkPreview: jest.fn() }))

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0))

beforeEach(() => {
  useLinkPreviewStore.getState().reset()
  jest.mocked(getLinkPreview).mockReset()
})

describe('linkPreviewStore', () => {
  it('busca cada URL uma vez e guarda o cartão', async () => {
    jest.mocked(getLinkPreview).mockResolvedValue({ url: 'https://a.com', title: 'A' })
    const { ensure } = useLinkPreviewStore.getState()
    ensure('https://a.com')
    ensure('https://a.com')
    await flush()
    ensure('https://a.com')
    expect(getLinkPreview).toHaveBeenCalledTimes(1)
    expect(useLinkPreviewStore.getState().entries['https://a.com']).toEqual({ status: 'ready', preview: { url: 'https://a.com', title: 'A' } })
  })

  it('sem prévia (204) fica guardado e não busca de novo', async () => {
    jest.mocked(getLinkPreview).mockResolvedValue(null)
    useLinkPreviewStore.getState().ensure('https://b.com')
    await flush()
    useLinkPreviewStore.getState().ensure('https://b.com')
    expect(useLinkPreviewStore.getState().entries['https://b.com']).toEqual({ status: 'none' })
    expect(getLinkPreview).toHaveBeenCalledTimes(1)
  })

  it('falha passageira tenta de novo quando o cartão aparece outra vez', async () => {
    jest.mocked(getLinkPreview).mockRejectedValueOnce(new Error('429')).mockResolvedValueOnce({ url: 'https://c.com', title: 'C' })
    useLinkPreviewStore.getState().ensure('https://c.com')
    await flush()
    expect(useLinkPreviewStore.getState().entries['https://c.com']).toEqual({ status: 'error' })
    useLinkPreviewStore.getState().ensure('https://c.com')
    await flush()
    expect(useLinkPreviewStore.getState().entries['https://c.com']).toEqual({ status: 'ready', preview: { url: 'https://c.com', title: 'C' } })
  })
})
