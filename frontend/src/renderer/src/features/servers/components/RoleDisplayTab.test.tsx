import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Perm, type Role } from '../lib/permissions'
import { AUTO_ASSIGN_COPY } from '../lib/roleAutoAssign'
import { roleDraft } from '../lib/roleEdits'
import RoleDisplayTab from './RoleDisplayTab'

vi.mock('./RoleIconField', () => ({ default: () => null }))

const role: Role = {
  id: 'r1',
  server_id: 's1',
  name: 'Novato',
  color: null,
  position: 1,
  permissions: 0,
  hoist: false,
  is_default: false,
  mentionable: false,
  auto_assign: false
}

describe('RoleDisplayTab (atribuição automática)', () => {
  it('renderiza o toggle liberado para administrador em cargo comum', () => {
    const html = renderToStaticMarkup(
      <RoleDisplayTab
        serverId="s1"
        role={role}
        draft={roleDraft(role, {})}
        onChange={vi.fn()}
        canAdmin
        manageable
      />
    )
    expect(html).toContain(AUTO_ASSIGN_COPY.label)
    expect(html).toContain(AUTO_ASSIGN_COPY.description)
    expect(html).not.toContain(AUTO_ASSIGN_COPY.adminOnlyReason)
    expect(html).not.toContain(AUTO_ASSIGN_COPY.adminRoleReason)
  })

  it('oculta o toggle em cargo Bots e cargo próprio de bot', () => {
    for (const special of [
      { ...role, is_system: true },
      { ...role, bot_id: 'bot-1' }
    ]) {
      const html = renderToStaticMarkup(
        <RoleDisplayTab
          serverId="s1"
          role={special}
          draft={roleDraft(special, {})}
          onChange={vi.fn()}
          canAdmin
          manageable
        />
      )
      expect(html).not.toContain(AUTO_ASSIGN_COPY.label)
    }
  })

  it('desabilita e exibe o motivo quando editor não é administrador', () => {
    const html = renderToStaticMarkup(
      <RoleDisplayTab
        serverId="s1"
        role={role}
        draft={roleDraft(role, {})}
        onChange={vi.fn()}
        canAdmin={false}
        manageable
      />
    )
    expect(html).toContain(AUTO_ASSIGN_COPY.adminOnlyReason)
    expect(html).toMatch(/aria-label="Atribuir automaticamente a novos membros"[^>]*disabled=""/)
  })

  it('desabilita e exibe o motivo quando cargo tem Administrador no rascunho', () => {
    const html = renderToStaticMarkup(
      <RoleDisplayTab
        serverId="s1"
        role={role}
        draft={roleDraft(role, { permissions: Perm.ADMINISTRATOR })}
        onChange={vi.fn()}
        canAdmin
        manageable
      />
    )
    expect(html).toContain(AUTO_ASSIGN_COPY.adminRoleReason)
    expect(html).toMatch(/aria-label="Atribuir automaticamente a novos membros"[^>]*disabled=""/)
  })
})
