import type { Webhook } from '../api/webhooks'

export const webhook = (over: Partial<Webhook> = {}): Webhook => ({
  id: 'w1',
  server_id: 's1',
  channel_id: 'c1',
  name: 'Avisos',
  avatar_url: null,
  token: 'segredo',
  path: '/api/webhooks/w1/segredo',
  created_by: { id: 'bia', display_name: 'Bia' },
  created_at: '2026-12-20T12:00:00Z',
  last_used_at: null,
  ...over
})
