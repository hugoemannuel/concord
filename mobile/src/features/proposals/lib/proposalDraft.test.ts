import { formChanged } from './proposalDraft'
import { proposalFixture } from './proposalFixture'

const image = { id: 'i1', url: '/i1', content_type: 'image/png' }
const saved = proposalFixture({ title: 'Modo claro', description: 'No sol', images: [image] })
const same = { title: 'Modo claro', description: 'No sol', images: ['i1'] }

describe('formChanged', () => {
  it('nova: qualquer coisa escrita ou anexada conta', () => {
    expect(formChanged(undefined, { title: '', description: '', images: [] })).toBe(false)
    expect(formChanged(undefined, { title: 'O', description: '', images: [] })).toBe(true)
    expect(formChanged(undefined, { title: '', description: '', images: ['x'] })).toBe(true)
  })

  it('editando: só o que ficou diferente do salvo', () => {
    expect(formChanged(saved, same)).toBe(false)
    expect(formChanged(saved, { ...same, description: 'Na praia' })).toBe(true)
    expect(formChanged(saved, { ...same, images: [] })).toBe(true)
  })
})
