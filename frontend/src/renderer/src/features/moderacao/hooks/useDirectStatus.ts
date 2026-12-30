import { useEffect, useState } from 'react'
import { fetchDirectStatus, type DirectStatus } from '../api/direct'

/** A situação da conta na janela "Moderar" (monte com key={userId}). */
export function useDirectStatus(userId: string): { status: DirectStatus | null; failed: boolean } {
  const [status, setStatus] = useState<DirectStatus | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    fetchDirectStatus(userId)
      .then((s) => alive && setStatus(s))
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [userId])
  return { status, failed }
}
