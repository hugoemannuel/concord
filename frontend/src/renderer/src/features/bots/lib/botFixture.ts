import type { Bot, PublicBot } from '../api/bots'

// Bots de mentira para os testes.

export const BOT_ID = '11111111-2222-4333-8444-555555555555'

export const publicBot = (over: Partial<PublicBot> = {}): PublicBot => ({
  id: BOT_ID,
  username: 'ajudante',
  name: 'Ajudante',
  avatar_url: null,
  banner_url: null,
  accent_color: null,
  bio: '',
  description: 'Dá boas-vindas e sorteia prêmios.',
  owner: { id: 'dona', display_name: 'Bia' },
  visibility: 'public',
  reads_messages: false,
  default_permissions: 0,
  verified: false,
  server_count: 3,
  created_at: '2026-12-23T12:00:00Z',
  ...over
})

export const fullBot = (over: Partial<Bot> = {}): Bot => ({
  ...publicBot(),
  owner_id: 'dona',
  listing: 'none',
  listing_note: null,
  interactions_url: null,
  public_key: 'ab12',
  suspended: false,
  updated_at: '2026-12-23T12:00:00Z',
  ...over
})
