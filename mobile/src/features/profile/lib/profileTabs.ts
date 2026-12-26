export type ProfileTab = 'about' | 'servers' | 'friends'

export interface ProfileTabItem {
  id: ProfileTab
  label: string
}

export interface ProfileTabsInput {
  isMe: boolean
  mutualServersCount: number
  mutualFriendsCount: number
  mutualLoading: boolean
}

function countLabel(base: string, count: number, loading: boolean): string {
  if (loading || count <= 0) return base
  return `${base} (${count})`
}

/** Abas da tela de perfil no mobile: no próprio perfil só "Sobre mim". */
export function profileTabs(input: ProfileTabsInput): ProfileTabItem[] {
  const tabs: ProfileTabItem[] = [{ id: 'about', label: 'Sobre mim' }]
  if (input.isMe) return tabs
  tabs.push(
    {
      id: 'servers',
      label: countLabel('Servidores em comum', input.mutualServersCount, input.mutualLoading)
    },
    {
      id: 'friends',
      label: countLabel('Amigos em comum', input.mutualFriendsCount, input.mutualLoading)
    }
  )
  return tabs
}

/** Garante que a aba ativa existe no conjunto atual. */
export function resolveProfileTab(requested: ProfileTab, tabs: readonly ProfileTabItem[]): ProfileTab {
  return tabs.some((t) => t.id === requested) ? requested : 'about'
}
