import { describe, expect, it, vi } from 'vitest'
import { removeMemberProfile, resetServerField, type ServerResetDeps } from './memberProfileResets'
import type { MemberProfileView } from './memberProfile'

const viewOf = (over: Partial<MemberProfileView> = {}): MemberProfileView => ({
  server_id: 's1',
  user_id: 'u1',
  profile: {},
  has_profile: false,
  nickname: null,
  can_change_nickname: true,
  ...over
})

function deps(view = viewOf()): ServerResetDeps {
  return {
    view: () => view,
    patch: vi.fn(() => Promise.resolve(viewOf())),
    resetImage: vi.fn(() => Promise.resolve(viewOf())),
    deleteProfile: vi.fn(() => Promise.resolve(viewOf())),
    setNickname: vi.fn(() => Promise.resolve())
  }
}

describe('resetServerField', () => {
  it('campo simples: null só nele', async () => {
    const d = deps()
    await resetServerField('bio', d)
    expect(d.patch).toHaveBeenCalledWith({ bio: null })
    expect(d.setNickname).not.toHaveBeenCalled()
  })

  it('nome: tira o apelido e o estilo', async () => {
    const d = deps(viewOf({ nickname: 'Aninha' }))
    await resetServerField('name', d)
    expect(d.setNickname).toHaveBeenCalledWith('')
    expect(d.patch).toHaveBeenCalledWith({ name_style: null })
  })

  it('nome sem CHANGE_NICKNAME: o apelido imposto fica, só o estilo sai', async () => {
    const d = deps(viewOf({ nickname: 'Imposto', can_change_nickname: false }))
    await resetServerField('name', d)
    expect(d.setNickname).not.toHaveBeenCalled()
    expect(d.patch).toHaveBeenCalledWith({ name_style: null })
  })

  it('faixa: limpa imagem própria e modo', async () => {
    const d = deps()
    await resetServerField('nameplate', d)
    expect(d.resetImage).toHaveBeenCalledWith('nameplate')
    expect(d.patch).toHaveBeenCalledWith({ nameplate_mode: null })
  })

  it('moldura: PATCH com null volta a herdar', async () => {
    const d = deps()
    await resetServerField('decoration', d)
    expect(d.patch).toHaveBeenCalledWith({ avatar_decoration_id: null })
  })
})

describe('removeMemberProfile', () => {
  it('apaga o perfil e o apelido', async () => {
    const d = deps(viewOf({ nickname: 'Aninha', has_profile: true }))
    await removeMemberProfile(d)
    expect(d.setNickname).toHaveBeenCalledWith('')
    expect(d.deleteProfile).toHaveBeenCalled()
  })

  it('sem CHANGE_NICKNAME apaga o perfil e o apelido imposto fica', async () => {
    const d = deps(viewOf({ nickname: 'Imposto', can_change_nickname: false, has_profile: true }))
    await removeMemberProfile(d)
    expect(d.setNickname).not.toHaveBeenCalled()
    expect(d.deleteProfile).toHaveBeenCalled()
  })
})
