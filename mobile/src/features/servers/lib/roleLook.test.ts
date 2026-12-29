import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { HOLOGRAPHIC_COLORS, memberLook, roleColors, roleColorStyle } from './roleLook'

const role = (id: string, position: number, extra = {}) => ({ id, name: id, position, is_default: false, color: null, ...extra })

describe('roleColors', () => {
  it('lisa, degradê e holográfica', () => {
    expect(roleColors({ color: 0xff8800 })).toEqual(['#ff8800'])
    expect(roleColors({ color: 1, color_style: 'gradient', color_secondary: 2 })).toEqual(['#000001', '#000002'])
    expect(roleColors({ color: 1, color_style: 'holographic' })).toHaveLength(3)
  })

  it('sem cor, nenhuma; estilo desconhecido ou incompleto fica liso', () => {
    expect(roleColors({ color: null, color_style: 'gradient', color_secondary: 2 })).toEqual([])
    expect(roleColors({ color: 1, color_style: 'gradient' })).toEqual(['#000001'])
    expect(roleColorStyle('futuro')).toBe('solid')
  })

  it('o preset é o mesmo do servidor', () => {
    const go = readFileSync(join(__dirname, '../../../../../backend/internal/role/color.go'), 'utf8')
    const preset = /HolographicColors = \[3\]int\{([^}]*)\}/.exec(go)?.[1] ?? ''
    expect(preset.split(',').map((n) => Number(n.trim()))).toEqual([...HOLOGRAPHIC_COLORS])
  })
})

describe('memberLook', () => {
  const roles = [role('arte', 1, { icon_url: '/api/role-icons/x', color: 0xff }), role('vip', 2, { icon_emoji: '\u{1F48E}' }), role('mod', 3, { color: 0xff00 }), { ...role('everyone', 0, { color: 1 }), is_default: true }]

  it('a cor do mais alto com cor e o ícone do mais alto com ícone', () => {
    expect(memberLook(roles, ['arte', 'vip', 'mod'])).toEqual({ color: '#00ff00', colorRole: roles[2], iconRole: roles[1] })
    expect(memberLook(roles, ['arte'])).toEqual({ color: '#0000ff', colorRole: roles[0], iconRole: roles[0] })
  })

  it('sem cargo, nada', () => {
    expect(memberLook(roles, undefined)).toEqual({ color: undefined, colorRole: undefined, iconRole: undefined })
  })
})
