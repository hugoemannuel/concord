import type { Topic } from '../api/topics'

/** Tópico de mentira para os testes. */
export const topicFixture = (extra: Partial<Topic> = {}): Topic => ({
  id: 't1',
  server_id: 's1',
  parent_id: 'c1',
  name: 'Churrasco',
  owner_id: 'ana',
  source_message_id: null,
  auto_archive_minutes: 1440,
  archived: false,
  locked: false,
  pinned: false,
  message_count: 3,
  member_count: 2,
  tag_ids: [],
  last_activity_at: '2026-12-21T11:50:00Z',
  created_at: '2026-12-21T02:00:00Z',
  ...extra
})
