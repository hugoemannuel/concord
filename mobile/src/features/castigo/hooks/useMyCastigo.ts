import { useEffect, useState } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { activeEffects, castigoEndsAt, hasAnyEffect, type CastigoEffects } from '../lib/castigo'
import { useCastigoStore } from '../store/castigoStore'

/** O meu castigo no servidor: o que vale e quando acaba (null sem castigo); relê o relógio a cada 5 s. */
export function useMyCastigo(serverId: string | null): { effects: CastigoEffects; endsAt: number } | null {
  const meId = useAuthStore((s) => s.user?.id)
  const castigo = useCastigoStore((s) => (serverId && meId ? s.byServer[serverId]?.[meId] : undefined))
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!castigo) return
    const t = setInterval(() => setNow(Date.now()), 5_000)
    return () => clearInterval(t)
  }, [castigo])
  const effects = activeEffects(castigo, now)
  const endsAt = castigoEndsAt(castigo, now)
  return hasAnyEffect(effects) && endsAt ? { effects, endsAt } : null
}
