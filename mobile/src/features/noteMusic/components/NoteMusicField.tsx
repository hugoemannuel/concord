import { useState } from 'react'
import type { NoteMusic } from '../lib/noteMusic'
import type { NoteMusicTarget } from '../lib/target'
import { NoteMusicRow } from './NoteMusicRow'
import { NoteMusicSheet } from './NoteMusicSheet'

/** A linha da música com a folha dela, onde nada desmonta no meio do envio (Configurações → Perfis → Nota). */
export function NoteMusicField({ music, disabled, target }: { music?: NoteMusic | null; disabled?: boolean; target: NoteMusicTarget }) {
  const [picking, setPicking] = useState<NoteMusicTarget | null>(null)
  return (
    <>
      <NoteMusicRow music={music} disabled={disabled} onPick={() => setPicking(target)} onRemove={target.remove} />
      {picking ? <NoteMusicSheet target={picking} onClose={() => setPicking(null)} /> : null}
    </>
  )
}
