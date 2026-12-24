import { describe, expect, it } from 'vitest'
import { publicBot } from './botFixture'
import { installedLine } from './installedView'

const item = { bot: publicBot(), role_id: 'r', permissions: 0, reads_messages: false, installed_by: 'bia', installed_at: '2026-12-23T15:00:00Z' }
const members = [{ user_id: 'bia', display_name: 'Bia', nickname: 'Bibi' }]

describe('quem instalou e quando', () => {
  it('usa o apelido do servidor', () => {
    expect(installedLine(item, members)).toBe('Adicionado por Bibi em 23/12/2026')
  })
  it('quem saiu ou apagou a conta', () => {
    expect(installedLine(item, [])).toBe('Adicionado por alguém que já saiu em 23/12/2026')
    expect(installedLine({ ...item, installed_by: null }, members)).toContain('alguém que já saiu')
  })
})
