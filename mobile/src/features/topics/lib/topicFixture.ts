import type { Topic } from '../api/topics'

/** Tópico de exemplo dos testes. */
export const topicFixture = (over: Partial<Topic> = {}): Topic => ({
  id: 't1',
  server_id: 's1',
  parent_id: 'c1',
  name: 'Raid de sábado',
  owner_id: 'ana',
  source_message_id: null,
  auto_archive_minutes: 1440,
  archived: false,
  locked: false,
  pinned: false,
  message_count: 3,
  member_count: 2,
  tag_ids: [],
  last_activity_at: '2026-12-21T12:00:00Z',
  created_at: '2026-12-21T10:00:00Z',
  ...over
})
