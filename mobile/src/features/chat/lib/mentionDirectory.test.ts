import { mentionDirectory } from './mentionDirectory'

const role = (id: string, name: string, color: number | null, extra = {}) => ({ id, name, color, position: 1, permissions: 0, is_default: false, ...extra })

describe('mentionDirectory', () => {
  it('canal: membros com apelido viram nome do chip e sugestão; cargos com a cor', () => {
    const d = mentionDirectory({
      members: [
        { user_id: 'a', username: 'ana', display_name: 'Ana Paula', nickname: 'Aninha' },
        { user_id: 'b', username: 'bia', display_name: 'Bia' }
      ],
      roles: [role('r1', 'Mods', 0xff0000), role('e', '@everyone', null, { is_default: true })]
    })
    expect(d.labels).toEqual({ ana: 'Aninha', bia: 'Bia' })
    expect(d.people).toEqual([
      { username: 'ana', display_name: 'Ana Paula', nickname: 'Aninha' },
      { username: 'bia', display_name: 'Bia', nickname: undefined }
    ])
    expect(d.roles.map((r) => r.id)).toEqual(['r1', 'e'])
    expect(d.roleColors).toEqual({ r1: '#ff0000', e: undefined })
  })

  it('DM ou grupo: os participantes, sem cargos', () => {
    const d = mentionDirectory({ people: [{ id: 'a', username: 'ana', display_name: 'Ana' }] })
    expect(d.labels).toEqual({ ana: 'Ana' })
    expect(d.people).toEqual([{ username: 'ana', display_name: 'Ana', nickname: undefined }])
    expect(d.roles).toEqual([])
  })

  it('membro sem @ (dado incompleto) fica de fora', () => {
    const d = mentionDirectory({ members: [{ user_id: 'x' }], roles: [] })
    expect(d.people).toEqual([])
  })
})
