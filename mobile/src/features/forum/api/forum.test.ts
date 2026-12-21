import { request } from '../../../shared/api/client'
import { createPost, getForumSettings, listPosts } from './forum'

jest.mock('../../../shared/api/client', () => ({ request: jest.fn().mockResolvedValue({}) }))

beforeEach(() => jest.clearAllMocks())

describe('api do fórum', () => {
  it('lista com ordem e, quando há, etiqueta, busca e cursor', async () => {
    await listPosts('f1', { sort: 'activity' })
    expect(request).toHaveBeenLastCalledWith('/forums/f1/posts?sort=activity')
    await listPosts('f1', { sort: 'created', tag: 'g1', q: 'bug no som' }, 'c2')
    expect(request).toHaveBeenLastCalledWith('/forums/f1/posts?sort=created&tag=g1&q=bug+no+som&cursor=c2')
  })

  it('ajustes e post novo', async () => {
    await getForumSettings('f1')
    expect(request).toHaveBeenLastCalledWith('/forums/f1')
    await createPost('f1', { title: 'Oi', content: 'texto', tag_ids: ['g1'] })
    expect(request).toHaveBeenLastCalledWith('/forums/f1/posts', { method: 'POST', body: '{"title":"Oi","content":"texto","tag_ids":["g1"]}' })
  })
})
