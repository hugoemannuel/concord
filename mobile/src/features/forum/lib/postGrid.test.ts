import { gridColumns, postRows } from './postGrid'
import { postFixture } from './postFixture'

describe('galeria de posts', () => {
  it('um cartão por linha no celular em pé, mais no tablet; a lista é sempre uma coluna', () => {
    expect([360, 412, 600, 1280].map((w) => gridColumns('gallery', w))).toEqual([1, 1, 2, 2])
    expect(gridColumns('list', 1280)).toBe(1)
  })

  it('divide em linhas e a última fica com o que sobrou', () => {
    const rows = postRows(['a', 'b', 'c'].map((id) => postFixture({ id })), 2)
    expect(rows.map((row) => row.map((p) => p.id))).toEqual([['a', 'b'], ['c']])
  })
})
