import { topicFixture } from '../../topics/lib/topicFixture'
import type { Post } from '../api/forum'

/** Post de exemplo dos testes. */
export const postFixture = (over: Partial<Post> = {}): Post => ({
  ...topicFixture({ id: 'p1', parent_id: 'f1', name: 'Áudio falhando' }),
  author: { id: 'ana', username: 'ana', display_name: 'Ana' },
  preview: 'começou hoje cedo',
  image: null,
  ...over
})
