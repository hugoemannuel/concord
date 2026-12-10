import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { User } from '../../../../auth/store/authStore'

const setDecoration = vi.fn()
const commitMe = vi.fn()
const showToastError = vi.fn()
let sessionUser: User | null = null

vi.mock('../../../../../shared/ui/Modal', () => ({
  default: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div role="dialog" data-title={title}>
      {children}
    </div>
  )
}))
vi.mock('../../../../../shared/ui/Avatar', () => ({
  default: (p: { decorationUrl?: string | null }) => (
    <u data-avatar data-decoration={p.decorationUrl ?? ''} />
  )
}))
vi.mock('../../../../../shared/lib/config', () => ({ API_BASE_URL: 'http://host/api' }))
vi.mock('../../../../../shared/store/toastStore', () => ({
  showToast: { error: showToastError }
}))
vi.mock('../../../../auth/store/accountActions', () => ({ commitMe }))
vi.mock('../../../../auth/store/authStore', () => ({
  useAuthStore: (sel: (s: { user: User | null }) => unknown) => sel({ user: sessionUser })
}))
vi.mock('../../../../profile/api/users', () => ({ setDecoration }))

const { default: DecorationEditor, applyDecorationChoice } = await import('./DecorationEditor')

const baseUser = {
  id: 'u1',
  username: 'ana',
  display_name: 'Ana',
  email: 'a@b.c',
  avatar_decoration_id: 'fumaca_neon',
  avatar_decoration_url: '/api/decorations/a_fumaca_neon?v=3'
} as User

describe('DecorationEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionUser = null
  })

  it('não renderiza quando não há usuário nem target', () => {
    const html = renderToStaticMarkup(<DecorationEditor onClose={vi.fn()} />)
    expect(html).toBe('')
  })

  it('renderiza modal no modo global com o preset do usuário da sessão', () => {
    sessionUser = baseUser
    const html = renderToStaticMarkup(<DecorationEditor onClose={vi.fn()} />)
    expect(html).toContain('Mudar moldura de avatar')
    expect(html).toContain('Fumaça Neon')
    expect(html).not.toContain('Usar padrão do perfil')
  })

  it('renderiza modal no modo servidor com opção de herdar e prévia global', () => {
    const html = renderToStaticMarkup(
      <DecorationEditor
        target={{
          user: { ...baseUser, avatar_decoration_id: null, avatar_decoration_url: null },
          currentId: null,
          globalId: 'fumaca_neon',
          serverMode: true,
          save: vi.fn()
        }}
        onClose={vi.fn()}
      />
    )
    expect(html).toContain('Usar padrão do perfil')
    expect(html).toContain('data-decoration="/api/decorations/a_fumaca_neon?v=3"')
  })

  it('applyDecorationChoice salva no global e no modo servidor e trata erro', async () => {
    const onClose = vi.fn()
    setDecoration.mockResolvedValueOnce(baseUser)
    await applyDecorationChoice(undefined, 'fumaca_neon', onClose)
    expect(setDecoration).toHaveBeenCalledWith('fumaca_neon')
    expect(commitMe).toHaveBeenCalledWith(baseUser)
    expect(onClose).toHaveBeenCalledTimes(1)

    const save = vi.fn().mockResolvedValueOnce(undefined)
    await applyDecorationChoice(
      { user: baseUser, currentId: null, serverMode: true, save },
      'none',
      onClose
    )
    expect(save).toHaveBeenCalledWith('none')
    expect(onClose).toHaveBeenCalledTimes(2)

    save.mockRejectedValueOnce(new Error('falhou'))
    await applyDecorationChoice(
      { user: baseUser, currentId: null, serverMode: true, save },
      'fogo_vivo',
      onClose
    )
    expect(showToastError).toHaveBeenCalledWith('falhou')
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})
