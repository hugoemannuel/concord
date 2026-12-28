import { describe, expect, it } from 'vitest'
import { outermostGroup } from './useGroupHover'

interface Node {
  name: string
  parentElement: Node | null
  classList: { contains: (c: string) => boolean }
}

const node = (name: string, classes: string, parentElement: Node | null = null): Node => ({
  name,
  parentElement,
  classList: { contains: (c) => classes.split(' ').includes(c) }
})

describe('outermostGroup', () => {
  it('acha a linha inteira, não só o avatar', () => {
    const row = node('linha', 'group flex', node('lista', 'flex'))
    const avatar = node('avatar', 'group relative', node('meio', 'relative', row))
    expect(outermostGroup(avatar)?.name).toBe('linha')
  })

  it('sem linha em volta vale o próprio avatar; grupo com nome não conta', () => {
    expect(outermostGroup(node('avatar', 'group', node('caixa', 'group/avatar')))?.name).toBe('avatar')
    expect(outermostGroup(node('solto', ''))).toBeNull()
    expect(outermostGroup<Node>(null)).toBeNull()
  })
})
