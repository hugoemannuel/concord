import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/webhooks', () => ({
  updateWebhook: vi.fn(),
  uploadWebhookAvatar: vi.fn(),
  deleteWebhookAvatar: vi.fn()
}))

import { deleteWebhookAvatar, updateWebhook, uploadWebhookAvatar } from '../api/webhooks'
import { saveWebhook, webhookDirty, webhookDraft } from './webhookDraft'
import { webhook } from './webhookFixture'

describe('editar webhook', () => {
  const w = webhook()
  beforeEach(() => vi.clearAllMocks())

  it('nada mudou: nenhum pedido', async () => {
    const draft = { ...webhookDraft(w), name: ' Avisos ' }
    expect(webhookDirty(w, draft)).toBe(false)
    expect(await saveWebhook(w, draft)).toBe(w)
    expect(updateWebhook).not.toHaveBeenCalled()
  })

  it('manda só o que mudou', async () => {
    vi.mocked(updateWebhook).mockResolvedValue(webhook({ channel_id: 'c2' }))
    const draft = { ...webhookDraft(w), channelId: 'c2' }
    expect(webhookDirty(w, draft)).toBe(true)
    expect((await saveWebhook(w, draft)).channel_id).toBe('c2')
    expect(updateWebhook).toHaveBeenCalledWith('w1', { channel_id: 'c2' })
  })

  it('troca e tira a foto', async () => {
    const file = new Blob(['x'])
    vi.mocked(uploadWebhookAvatar).mockResolvedValue(webhook({ avatar_url: '/nova' }))
    const avatar = { kind: 'set', file, previewUrl: 'blob:x', animated: false } as const
    expect((await saveWebhook(w, { ...webhookDraft(w), avatar })).avatar_url).toBe('/nova')
    await saveWebhook(w, { ...webhookDraft(w), avatar: { kind: 'remove' } })
    expect(deleteWebhookAvatar).toHaveBeenCalledWith('w1')
  })
})
