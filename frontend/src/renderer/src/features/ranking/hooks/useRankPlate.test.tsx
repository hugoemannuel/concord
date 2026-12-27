import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { LookFallback, ProfileLookSource } from '../../profile/store/profileStore'

// Sem navegador, o zustand só entrega o estado inicial: os perfis vêm daqui.
const known = vi.hoisted(() => ({ profiles: {} as Record<string, unknown> }))
vi.mock('../../profile/store/profileStore', async (original) => {
  const real = await original<typeof import('../../profile/store/profileStore')>()
  return {
    ...real,
    useProfileStore: <T,>(sel: (s: { profiles: Record<string, unknown> }) => T) =>
      sel({ profiles: known.profiles }),
    useUserLook: (id: string | undefined, fallback: LookFallback) =>
      real.lookOf((id ? known.profiles[id] : undefined) as ProfileLookSource, fallback)
  }
})

import type { RankingEntry } from '../api/ranking'
import { usePodiumProfile, useRankArt, useRankPlate } from './useRankPlate'

const entry = { user_id: 'u1', display_name: 'Ana', nameplate_url: 'antiga' } as RankingEntry
const Plate = ({ of }: { of: RankingEntry }): React.JSX.Element => (
  <>{useRankPlate(of) ?? 'sem faixa'}</>
)
const plate = (of: RankingEntry): string => renderToStaticMarkup(<Plate of={of} />)

describe('useRankPlate', () => {
  beforeEach(() => {
    known.profiles = {}
  })

  it('sem novidade, a que veio com o rank', () => {
    expect(plate(entry)).toBe('antiga')
  })

  it('a pessoa trocou ou tirou a faixa: vale a de agora', () => {
    known.profiles.u1 = { nameplate_url: 'nova' }
    expect(plate(entry)).toBe('nova')
    known.profiles.u1 = {}
    expect(plate(entry)).toBe('sem faixa')
  })

  it('Pessoa oculta: nada, mesmo com o perfil conhecido', () => {
    known.profiles.u1 = { nameplate_url: 'nova' }
    expect(plate({ ...entry, hidden: true })).toBe('sem faixa')
  })

  it('useRankArt e usePodiumProfile refletem banner_url atualizado no profileStore', () => {
    const Probe = ({ of }: { of: RankingEntry }): React.JSX.Element => {
      const art = useRankArt(of)
      const pod = usePodiumProfile(of, false)
      return (
        <>
          {art?.kind === 'image' ? art.url : 'sem-arte'}|{pod.note}|{pod.status ?? 'sem-status'}
        </>
      )
    }
    known.profiles.u1 = {
      banner_url: '/api/profile-media/novo-banner',
      status_text: 'Getsuga',
      status: 'idle'
    }
    expect(
      renderToStaticMarkup(
        <Probe of={{ ...entry, relationship: 'friend', level: 43, xp: 100 }} />
      )
    ).toBe('/api/profile-media/novo-banner|Getsuga|idle')
    expect(renderToStaticMarkup(<Probe of={{ ...entry, hidden: true }} />)).toBe(
      'sem-arte||sem-status'
    )
  })
})
