import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ServerRankingEntry } from '../../ranking/api/serverRanking'
import ServerIdentity from '../../ranking/components/ServerIdentity'
import { useServerCardStore } from './serverCardStore'

const card = (): { serverId: string | null; listed: unknown } => {
  const { serverId, listed } = useServerCardStore.getState()
  return { serverId, listed }
}

describe('serverCardStore', () => {
  beforeEach(() => useServerCardStore.getState().close())

  it('pelo rank, guarda o nome e a imagem que ele mostrou; fechar esquece', () => {
    const entry = { server_id: 's1', name: 'Clube', icon_url: '/i.png', hidden: false } as ServerRankingEntry
    const button = ServerIdentity({ entry, className: '', children: null }) as ReactElement<{ onClick: () => void }>
    button.props.onClick()
    expect(card()).toEqual({ serverId: 's1', listed: { name: 'Clube', iconUrl: '/i.png' } })
    useServerCardStore.getState().close()
    expect(card()).toEqual({ serverId: null, listed: null })
  })

  it('por outro caminho, não herda o que o rank mostrou do servidor anterior', () => {
    useServerCardStore.getState().open('s1', { name: 'Clube' })
    useServerCardStore.getState().open('s2')
    expect(card()).toEqual({ serverId: 's2', listed: null })
  })
})
