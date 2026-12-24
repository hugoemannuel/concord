import type { MediaChange } from '../../profile/lib/profileValidation'
import {
  deleteWebhookAvatar,
  updateWebhook,
  uploadWebhookAvatar,
  type Webhook,
  type WebhookPatch
} from '../api/webhooks'

export interface WebhookDraft {
  name: string
  channelId: string
  avatar: MediaChange
}

export const webhookDraft = (w: Webhook): WebhookDraft => ({
  name: w.name,
  channelId: w.channel_id,
  avatar: { kind: 'keep' }
})

function patchOf(w: Webhook, draft: WebhookDraft): WebhookPatch {
  const patch: WebhookPatch = {}
  if (draft.name.trim() !== w.name) patch.name = draft.name.trim()
  if (draft.channelId !== w.channel_id) patch.channel_id = draft.channelId
  return patch
}

export const webhookDirty = (w: Webhook, draft: WebhookDraft): boolean =>
  Object.keys(patchOf(w, draft)).length > 0 || draft.avatar.kind !== 'keep'

/** Salva só o que mudou e devolve o webhook mais novo. */
export async function saveWebhook(w: Webhook, draft: WebhookDraft): Promise<Webhook> {
  const patch = patchOf(w, draft)
  const saved = Object.keys(patch).length > 0 ? await updateWebhook(w.id, patch) : w
  if (draft.avatar.kind === 'set') return uploadWebhookAvatar(w.id, draft.avatar.file, draft.avatar.staticFrame)
  return draft.avatar.kind === 'remove' ? deleteWebhookAvatar(w.id) : saved
}
