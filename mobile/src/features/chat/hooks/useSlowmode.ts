import { useEffect, useState } from 'react'
import { remainingSeconds, slowmodeView, type SlowmodeRule } from '../lib/slowmode'
import { slowmodeUntil } from '../store/slowmodeStore'

/** A faixa do modo lento e se o envio espera a vez; o relógio só anda enquanto falta tempo. */
export function useSlowmode(room: string, rule: SlowmodeRule): { text: string | null; blocked: boolean } {
  const until = slowmodeUntil.use(room)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (until <= Date.now()) return
    setNow(Date.now())
    const timer = setInterval(() => {
      const at = Date.now()
      setNow(at)
      if (at >= until) clearInterval(timer)
    }, 1000)
    return () => clearInterval(timer)
  }, [until])
  // O relógio do estado pode estar velho (sala trocada, trava recém-posta).
  return slowmodeView(rule, remainingSeconds(until, Math.max(now, Date.now())))
}
