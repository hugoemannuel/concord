import { profileTabs, resolveProfileTab } from './profileTabs'

describe('profileTabs', () => {
  it('no próprio perfil retorna apenas Sobre mim', () => {
    expect(profileTabs({ isMe: true, mutualServersCount: 2, mutualFriendsCount: 4, mutualLoading: false })).toEqual([
      { id: 'about', label: 'Sobre mim' }
    ])
  })

  it('para outra pessoa mostra Sobre mim, Servidores em comum e Amigos em comum com contadores', () => {
    expect(profileTabs({ isMe: false, mutualServersCount: 2, mutualFriendsCount: 5, mutualLoading: false })).toEqual([
      { id: 'about', label: 'Sobre mim' },
      { id: 'servers', label: 'Servidores em comum (2)' },
      { id: 'friends', label: 'Amigos em comum (5)' }
    ])
  })

  it('omite contadores enquanto carrega ou quando é zero', () => {
    expect(profileTabs({ isMe: false, mutualServersCount: 0, mutualFriendsCount: 3, mutualLoading: true })).toEqual([
      { id: 'about', label: 'Sobre mim' },
      { id: 'servers', label: 'Servidores em comum' },
      { id: 'friends', label: 'Amigos em comum' }
    ])
  })
})

describe('resolveProfileTab', () => {
  it('volta para about quando a aba pedida não existe', () => {
    const own = profileTabs({ isMe: true, mutualServersCount: 0, mutualFriendsCount: 0, mutualLoading: false })
    expect(resolveProfileTab('servers', own)).toBe('about')
  })
})
