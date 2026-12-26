import { describe, expect, it } from 'vitest'
import { profileModalTabs, resolveProfileModalTab } from './profileModalTabs'

describe('profileModalTabs', () => {
  it('no próprio perfil retorna apenas a aba Sobre mim', () => {
    const tabs = profileModalTabs({
      isMe: true,
      mutualServersCount: 3,
      mutualFriendsCount: 5,
      mutualLoading: false
    })
    expect(tabs).toEqual([{ id: 'about', label: 'Sobre mim' }])
  })

  it('para outra pessoa mostra Sobre mim, Servidores em comum e Amigos em comum com contadores', () => {
    const tabs = profileModalTabs({
      isMe: false,
      mutualServersCount: 2,
      mutualFriendsCount: 9,
      mutualLoading: false
    })
    expect(tabs).toEqual([
      { id: 'about', label: 'Sobre mim' },
      { id: 'servers', label: 'Servidores em comum (2)' },
      { id: 'friends', label: 'Amigos em comum (9)' }
    ])
  })

  it('omite contadores enquanto carrega ou quando é zero', () => {
    expect(
      profileModalTabs({
        isMe: false,
        mutualServersCount: 0,
        mutualFriendsCount: 0,
        mutualLoading: false
      })
    ).toEqual([
      { id: 'about', label: 'Sobre mim' },
      { id: 'servers', label: 'Servidores em comum' },
      { id: 'friends', label: 'Amigos em comum' }
    ])

    expect(
      profileModalTabs({
        isMe: false,
        mutualServersCount: 4,
        mutualFriendsCount: 2,
        mutualLoading: true
      })
    ).toEqual([
      { id: 'about', label: 'Sobre mim' },
      { id: 'servers', label: 'Servidores em comum' },
      { id: 'friends', label: 'Amigos em comum' }
    ])
  })
})

describe('resolveProfileModalTab', () => {
  it('mantém a aba pedida quando ela existe', () => {
    const tabs = profileModalTabs({
      isMe: false,
      mutualServersCount: 1,
      mutualFriendsCount: 1,
      mutualLoading: false
    })
    expect(resolveProfileModalTab('servers', tabs)).toBe('servers')
    expect(resolveProfileModalTab('friends', tabs)).toBe('friends')
  })

  it('volta para about quando a aba pedida não existe no conjunto', () => {
    const tabs = profileModalTabs({
      isMe: true,
      mutualServersCount: 0,
      mutualFriendsCount: 0,
      mutualLoading: false
    })
    expect(resolveProfileModalTab('friends', tabs)).toBe('about')
  })
})
