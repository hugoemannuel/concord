import { draggedToOlder } from './keyboardDrag'

describe('draggedToOlder', () => {
  it('só descendo a conversa com o dedo, e não por um tremido', () => {
    expect(draggedToOlder(0, 40)).toBe(true)
    expect(draggedToOlder(0, 10)).toBe(false)
  })

  it('subindo para as novas, ou com a lista andando sozinha, não', () => {
    expect(draggedToOlder(400, 300)).toBe(false)
    expect(draggedToOlder(null, 900)).toBe(false)
  })
})
