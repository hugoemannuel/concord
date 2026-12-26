import type { TabBarItem } from '../../../shared/ui/TabBar'

export type ProfileModalTab = 'about' | 'servers' | 'friends'

export interface ProfileModalTabsInput {
  isMe: boolean
  mutualServersCount: number
  mutualFriendsCount: number
  mutualLoading: boolean
}

function countLabel(base: string, count: number, loading: boolean): string {
  if (loading || count <= 0) return base
  return `${base} (${count})`
}

/** Abas da tela de perfil completo: no próprio perfil só "Sobre mim". */
export function profileModalTabs(input: ProfileModalTabsInput): TabBarItem[] {
  const tabs: TabBarItem[] = [{ id: 'about', label: 'Sobre mim' }]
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

/** Garante que a aba ativa existe no conjunto atual (ex.: ao trocar para o próprio perfil). */
export function resolveProfileModalTab(
  requested: ProfileModalTab,
  tabs: readonly TabBarItem[]
): ProfileModalTab {
  return tabs.some((t) => t.id === requested) ? requested : 'about'
}
