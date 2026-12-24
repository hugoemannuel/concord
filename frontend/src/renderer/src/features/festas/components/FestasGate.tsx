import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useTyping } from '../../announcements/hooks/useTyping'
import { useIncomingCallStore } from '../../call/store/incomingCallStore'
import { hasAccount } from '../../guests/lib/guestSession'
import { useGuestSessionStore } from '../../guests/store/guestSessionStore'
import { useFestaSchedule, useFestasSync } from '../hooks/useFestas'
import { arteOf, loadArte } from '../lib/arte'
import { isTall } from '../lib/cena/enquadre'
import { useFestasStore, type Playing } from '../store/festasStore'

/** Com quanta antecedência baixar: quem abriu o app na véspera. */
const PRELOAD_MS = 24 * 3_600_000

// A cena, as ilustrações e a música só baixam perto do dia.
const loadCena = (): Promise<typeof import('./FestaCena')> => import('./FestaCena')
const FestaCena = lazy(loadCena)

/** Festa chegando: a cena e as ilustrações já ficam baixadas para a hora certa. */
function usePreload(): void {
  const pending = useFestasStore((s) => s.festas.find((f) => !f.seen))
  const kind = pending?.kind
  const startsAt = pending?.startsAt ?? 0
  useEffect(() => {
    if (!kind || startsAt - useFestasStore.getState().offset - Date.now() > PRELOAD_MS) return
    void loadCena().catch(() => {})
    void loadArte(arteOf(kind, isTall({ w: window.innerWidth, h: window.innerHeight })))
  }, [kind, startsAt])
}

/** Brasília (UTC-3): o ano em que a festa começa. */
const yearOf = (startsAt: number): string =>
  String(new Date(startsAt - 3 * 3_600_000).getUTCFullYear())

function Festa({ playing }: { playing: Playing }): React.JSX.Element {
  const name = useAuthStore((s) => s.user?.display_name || s.user?.username || '')
  const typing = useTyping()
  const [takeFocus] = useState(!typing)
  const close = useCallback(() => useFestasStore.getState().stop(), [])
  // Tocou uma chamada: atender vem antes da festa.
  useEffect(() => useIncomingCallStore.subscribe((s) => s.call && close()), [close])
  const { festa, countdown } = playing
  return (
    <Suspense fallback={null}>
      <FestaCena
        kind={festa.kind}
        countdown={countdown}
        year={yearOf(festa.startsAt)}
        name={name}
        takeFocus={takeFocus}
        onClose={close}
      />
    </Suspense>
  )
}

/** Só em dev: `__salinhaFesta('natal')`, `__salinhaFesta('ano_novo', 10)` no console. */
function useDevHook(): void {
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const hooks = window as unknown as Record<string, unknown>
    hooks.__salinhaFesta = (kind: 'natal' | 'ano_novo' = 'natal', countdown = 0) => {
      const startsAt = kind === 'natal' ? Date.UTC(2026, 11, 25, 3) : Date.UTC(2027, 0, 1, 3)
      useFestasStore
        .getState()
        .play({ festa: { id: 'dev', kind, startsAt, endsAt: startsAt, seen: true }, countdown })
    }
    return () => {
      delete hooks.__salinhaFesta
    }
  }, [])
}

/**
 * O dia de Natal e a virada do ano em tela cheia, uma vez por conta, com
 * qualquer tema (ADR 0123). Montado uma vez no App; o visitante de uma call não
 * tem conta para guardar o visto e fica de fora.
 */
function FestasGate(): React.JSX.Element | null {
  const accessToken = useAuthStore((s) => s.accessToken)
  const anonymous = useGuestSessionStore((s) => s.anonymous)
  const account = hasAccount(accessToken, anonymous)
  const playing = useFestasStore((s) => s.playing)
  useFestasSync(account)
  useFestaSchedule(account)
  usePreload()
  useDevHook()
  return playing ? <Festa key={playing.festa.id} playing={playing} /> : null
}

export default FestasGate
