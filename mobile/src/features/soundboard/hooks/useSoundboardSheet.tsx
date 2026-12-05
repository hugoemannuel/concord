import { useState, type ReactNode } from 'react'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { SoundboardSheet } from '../components/SoundboardSheet'

/** Abrir e desenhar a mesa de sons na tela da chamada. Só em chamada de canal (DM não tem mesa). */
export function useSoundboardSheet(): { open?: () => void; sheet: ReactNode } {
  const [isOpen, setOpen] = useState(false)
  const isChannel = useCallSessionStore((s) => s.kind === 'channel')
  return {
    open: isChannel ? () => setOpen(true) : undefined,
    sheet: isOpen ? <SoundboardSheet onClose={() => setOpen(false)} /> : null
  }
}
