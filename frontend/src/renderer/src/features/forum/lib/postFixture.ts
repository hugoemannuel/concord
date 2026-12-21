import { topicFixture } from '../../topics/lib/topicFixture'
import type { Post } from '../api/forum'

/** Post de mentira para os testes. */
export const postFixture = (extra: Partial<Post> = {}): Post => ({
  ...topicFixture({ id: 'p1', parent_id: 'f1', name: 'Como instalo?' }),
  author: { id: 'ana', username: 'ana', display_name: 'Ana' },
  preview: 'Alguém ajuda?',
  image: null,
  ...extra
})
