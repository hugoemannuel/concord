import { dragCloses } from './sheetDrag'

describe('dragCloses', () => {
  it('fecha quando passou de um terço da altura ou foi empurrada com força', () => {
    expect(dragCloses(200, 0, 600)).toBe(true)
    expect(dragCloses(30, 1500, 600)).toBe(true)
  })

  it('volta para o lugar: arrastou pouco, mudou de ideia no caminho ou puxou para cima', () => {
    expect(dragCloses(100, 0, 600)).toBe(false)
    expect(dragCloses(300, -400, 600)).toBe(false)
    expect(dragCloses(-40, 1500, 600)).toBe(false)
  })
})
