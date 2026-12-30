import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DirectStatus } from '../api/direct'
import { useModerationAccessStore } from '../store/moderationAccessStore'
import { DirectBanForm, DirectReactivateForm, DirectSuspendForm } from './directForms'
import ModerateProfileButton from './ModerateProfileButton'
import { ModerateActions } from './ModerateUserModal'
import ModerateUserMenuItem from './ModerateUserMenuItem'
import ModeratorRoleForm from './ModeratorRoleForm'

const status: DirectStatus = { moderator: false, suspended: false, punishment: null, blocked: '' }
const actions = (over: Partial<DirectStatus> = {}, canGrant = false): string =>
  renderToStaticMarkup(<ModerateActions status={{ ...status, ...over }} canGrant={canGrant} onOpen={vi.fn()} />)

// O render estático lê o estado inicial do store.
const allow = (canPunish: boolean): void => void Object.assign(useModerationAccessStore.getInitialState(), { canPunish })

describe('Moderar conta', () => {
  afterEach(() => allow(false))

  it('só aparece no menu e no cartão para quem pode, e nunca em bot', () => {
    const entries = (isBot: boolean): string =>
      renderToStaticMarkup(
        <>
          <ModerateUserMenuItem userId="u1" name="Ana" isBot={isBot} itemClass="" close={vi.fn()} />
          <ModerateProfileButton userId="u1" name="Ana" isBot={isBot} onOpen={vi.fn()} />
        </>
      )
    expect(entries(false)).toBe('')
    allow(true)
    expect(entries(false).match(/Moderar conta/g)).toHaveLength(2)
    expect(entries(true)).toBe('')
  })

  it('conta ativa: suspender e banir; dar o papel é só do time', () => {
    const html = actions()
    expect(html).toContain('Suspender por um tempo')
    expect(html).toContain('Banir da Salinha')
    expect(html).not.toContain('Reativar')
    expect(html).not.toContain('moderador global')
    expect(actions({}, true)).toContain('Tornar moderador global')
    expect(actions({ moderator: true }, true)).toContain('Tirar moderador global')
  })

  it('banida: mostra o motivo e reativa, sem banir de novo', () => {
    const html = actions({ suspended: true, punishment: { kind: 'banimento', reason: 'golpe', ends_at: null, servers: [] } })
    expect(html).toContain('Motivo: golpe')
    expect(html).toContain('Reativar conta')
    expect(html).not.toContain('Banir da Salinha')
  })

  it('bloqueada: só o motivo, sem botão nenhum', () => {
    expect(actions({ blocked: 'protected_account' }, true)).not.toContain('<button')
  })

  it('suspender e banir pedem motivo; reativar e o papel, só confirmar', () => {
    const props = { userId: 'u1', busy: false, onCancel: vi.fn(), run: vi.fn() }
    const submit = (html: string): string => html.match(/<button[^>]*type="submit"[^>]*>/)![0]
    expect(submit(renderToStaticMarkup(<DirectSuspendForm {...props} />))).toContain('disabled')
    expect(submit(renderToStaticMarkup(<DirectBanForm {...props} />))).toContain('disabled')
    expect(submit(renderToStaticMarkup(<DirectReactivateForm {...props} />))).not.toContain('disabled=""')
    expect(renderToStaticMarkup(<ModeratorRoleForm {...props} moderator />)).toContain('Tirar moderador')
  })
})
