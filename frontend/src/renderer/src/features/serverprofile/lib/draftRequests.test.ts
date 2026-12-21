import { beforeEach, describe, expect, it, vi } from 'vitest'

const toastError = vi.hoisted(() => vi.fn())
const api = vi.hoisted(() => ({
  applyServerTag: vi.fn(),
  clearServerTag: vi.fn(),
  updateServerProfile: vi.fn(),
  uploadServerProfileImage: vi.fn()
}))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: { error: toastError } }))
vi.mock('../api/serverProfile', () => api)
const still = new Blob(['parado'])
vi.mock('./bannerImageFile', () => ({
  prepareArtImage: async (f: File, use: string) => {
    if (f.type === 'image/png') return { file: f }
    return use === 'banner' ? { file: f, still } : { problem: 'Tipo ruim' }
  }
}))

import { chooseMyTag, savePatch, uploadPicked } from './draftRequests'

beforeEach(() => {
  toastError.mockReset()
  Object.values(api).forEach((fn) => fn.mockReset())
})

describe('savePatch', () => {
  it('devolve o cartão; erro vira aviso', async () => {
    api.updateServerProfile.mockResolvedValueOnce({ locked: false })
    await expect(savePatch('s', {})).resolves.toEqual({ locked: false })
    api.updateServerProfile.mockRejectedValueOnce(new Error('fora'))
    await expect(savePatch('s', {})).resolves.toBeNull()
    expect(toastError).toHaveBeenCalled()
  })
})

describe('uploadPicked', () => {
  const png = new File(['x'], 'a.png', { type: 'image/png' })
  const gif = new File(['x'], 'a.gif', { type: 'image/gif' })
  it('envia e devolve a URL', async () => {
    api.uploadServerProfileImage.mockResolvedValue({ url: '/api/x', animated: false })
    await expect(uploadPicked('s', png, 'still')).resolves.toEqual({ url: '/api/x', animated: false })
  })
  it('banner animado leva o quadro parado junto', async () => {
    api.uploadServerProfileImage.mockResolvedValue({ url: '/api/x', animated: true })
    await expect(uploadPicked('s', gif, 'banner')).resolves.toEqual({ url: '/api/x', animated: true })
    expect(api.uploadServerProfileImage).toHaveBeenCalledWith('s', gif, still)
  })
  it('tipo ruim nem envia', async () => {
    await expect(uploadPicked('s', gif, 'still')).resolves.toBeNull()
    expect(api.uploadServerProfileImage).not.toHaveBeenCalled()
    expect(toastError).toHaveBeenCalledWith('Tipo ruim')
  })
  it('falhou: avisa', async () => {
    api.uploadServerProfileImage.mockRejectedValue(new Error('fora'))
    await expect(uploadPicked('s', png, 'still')).resolves.toBeNull()
    expect(toastError).toHaveBeenCalled()
  })
})

describe('chooseMyTag', () => {
  it('aplica ou tira', async () => {
    const tag = { server_id: 's', name: 'A', badge: 'raio', color: '#000000' }
    api.applyServerTag.mockResolvedValue({ tag })
    await expect(chooseMyTag('s')).resolves.toBe(tag)
    await expect(chooseMyTag(null)).resolves.toBeNull()
    expect(api.clearServerTag).toHaveBeenCalled()
  })
})
