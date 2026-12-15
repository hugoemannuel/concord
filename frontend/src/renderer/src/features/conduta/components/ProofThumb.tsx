import { useState } from 'react'
import MediaLightbox from '../../chat/components/MediaLightbox'
import { ImageIcon } from '../../../shared/ui/icons'
import { useProofUrl } from '../hooks/useProofUrl'

/** Miniatura de uma prova guardada; o clique abre a imagem ampliada. */
function ProofThumb({ serverId, proofId, index }: { serverId: string; proofId: string; index: number }): React.JSX.Element {
  const proof = useProofUrl(serverId, proofId)
  const [open, setOpen] = useState(false)
  const label = `Prova ${index + 1}`

  if (proof.status !== 'ready') {
    return (
      <span
        className={`flex size-16 items-center justify-center rounded-md bg-fg/5 text-faint sm:size-20 ${proof.status === 'loading' ? 'animate-pulse' : ''}`}
        title={proof.status === 'failed' ? 'Não foi possível abrir a prova' : undefined}
        aria-label={proof.status === 'failed' ? `${label}: não foi possível abrir` : `${label}: carregando`}
        role="img"
      >
        <ImageIcon size={20} />
      </span>
    )
  }
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Ampliar ${label.toLowerCase()}`}
        className="focus-ring size-16 shrink-0 cursor-zoom-in overflow-hidden rounded-md bg-fg/5 sm:size-20"
      >
        <img src={proof.url} alt="" className="size-full object-cover" />
      </button>
      {open && <MediaLightbox src={proof.url} alt={label} onClose={() => setOpen(false)} />}
    </>
  )
}

export default ProofThumb
