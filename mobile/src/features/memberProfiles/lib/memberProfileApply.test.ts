import type { User } from '../../auth/store/authStore'
import { applyMemberFields, type ServerApplyDeps } from './memberProfileApply'
import type { MemberProfileView } from './memberProfile'

const user = {
  id: 'u1',
  username: 'ana',
  display_name: 'Ana',
  pronouns: 'ela',
  bio: 'global',
  status_text: '',
  links: [],
  banner_color: null
} as unknown as User

const viewOf = (over: Partial<MemberProfileView> = {}): MemberProfileView => ({
  server_id: 's1',
  user_id: 'u1',
  profile: {},
  has_profile: false,
  nickname: null,
  can_change_nickname: true,
  ...over
})

function setup(view = viewOf()) {
  let current = view
  const answer = (next: Partial<MemberProfileView> = {}) => Promise.resolve(viewOf({ ...current, ...next }))
  const deps: ServerApplyDeps = {
    user: () => user,
    view: () => current,
    patch: jest.fn(() => answer({ has_profile: true })),
    setNickname: jest.fn((nick: string) => Promise.resolve(nick || null)),
    commit: jest.fn((next: MemberProfileView) => {
      current = next
    })
  }
  return { deps, current: () => current }
}

describe('applyMemberFields', () => {
  it('aplicar sem mexer em nada não cria perfil', async () => {
    const { deps } = setup()
    await applyMemberFields({ bio: 'global', pronouns: 'ela', display_name: 'Ana' }, deps)
    expect(deps.patch).not.toHaveBeenCalled()
    expect(deps.setNickname).not.toHaveBeenCalled()
  })

  it('só o que mudou vai no PATCH', async () => {
    const { deps } = setup()
    await applyMemberFields({ bio: '  aqui  ', pronouns: 'ela' }, deps)
    expect(deps.patch).toHaveBeenCalledWith({ bio: 'aqui' })
  })

  it('voltar ao valor global é herdar (null)', async () => {
    const { deps } = setup(viewOf({ profile: { bio: 'aqui' }, has_profile: true }))
    await applyMemberFields({ bio: 'global' }, deps)
    expect(deps.patch).toHaveBeenCalledWith({ bio: null })
  })

  it('nota igual à global fica gravada se há música só do servidor', async () => {
    const note_music = { url: '/api/note-music/a', title: 'Uma', duration_ms: 9_000 }
    const { deps } = setup(viewOf({ profile: { status_text: 'aqui', note_music }, has_profile: true }))
    await applyMemberFields({ status_text: '' }, deps)
    expect(deps.patch).toHaveBeenCalledWith({ status_text: '' })
  })

  it('nome diferente vira apelido e não vai no PATCH', async () => {
    const { deps, current } = setup()
    await applyMemberFields({ display_name: 'Aninha' }, deps)
    expect(deps.setNickname).toHaveBeenCalledWith('Aninha')
    expect(deps.patch).not.toHaveBeenCalled()
    expect(current().nickname).toBe('Aninha')
  })

  it('nome igual ao global tira o apelido', async () => {
    const { deps } = setup(viewOf({ nickname: 'Aninha' }))
    await applyMemberFields({ display_name: 'Ana' }, deps)
    expect(deps.setNickname).toHaveBeenCalledWith('')
  })

  it('apelido novo mantém o estilo que estava na prévia', async () => {
    const style = { font: 'mono', effect: 'none', colors: [] }
    const styled = { ...user, name_style: style } as unknown as User
    const { deps } = setup()
    deps.user = () => styled
    await applyMemberFields({ display_name: 'Aninha', name_style: style as never }, deps)
    expect(deps.setNickname).toHaveBeenCalledWith('Aninha')
    expect(deps.patch).toHaveBeenCalledWith({ name_style: expect.objectContaining({ font: 'mono' }) })
  })

  it('tirar o apelido sem mexer no estilo não grava estilo', async () => {
    const styled = { ...user, name_style: { font: 'mono', effect: 'none', colors: [] } } as unknown as User
    const { deps } = setup(viewOf({ nickname: 'Aninha' }))
    deps.user = () => styled
    await applyMemberFields({ display_name: 'Ana', name_style: { font: 'default', effect: 'none', colors: [] } as never }, deps)
    expect(deps.setNickname).toHaveBeenCalledWith('')
    expect(deps.patch).not.toHaveBeenCalled()
  })

  it('sem CHANGE_NICKNAME o nome não muda, mas o resto salva', async () => {
    const { deps } = setup(viewOf({ can_change_nickname: false }))
    await applyMemberFields({ display_name: 'Outro', bio: 'aqui' }, deps)
    expect(deps.setNickname).not.toHaveBeenCalled()
    expect(deps.patch).toHaveBeenCalledWith({ bio: 'aqui' })
  })

  it('erro sobe para quem mostra e nada muda', async () => {
    const { deps } = setup()
    deps.patch = jest.fn(() => Promise.reject(new Error('banco fora')))
    await expect(applyMemberFields({ bio: 'aqui' }, deps)).rejects.toThrow('banco fora')
    expect(deps.commit).not.toHaveBeenCalled()
  })
})
