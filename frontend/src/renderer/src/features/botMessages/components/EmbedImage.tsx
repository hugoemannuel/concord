import { useState } from 'react'
import MediaLightbox from '../../chat/components/MediaLightbox'
import type { EmbedImageView } from '../lib/embedView'

/** Imagem do embed; clicar abre no visualizador do chat. Se não carregar, some. */
export default function EmbedImage({
  image,
  label,
  className
}: {
  image: EmbedImageView
  /** Nome da imagem para o leitor de tela. */
  label: string
  className: string
}): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  if (failed) return null
  return (
    <>
      <button
        type="button"
        data-message-media
        aria-label={`Abrir ${label}`}
        onClick={() => setOpen(true)}
        className="focus-ring block max-w-full shrink-0 cursor-zoom-in self-start rounded"
      >
        <img
          src={image.src}
          // Com as medidas, o lugar já fica reservado e a conversa não pula.
          width={image.width}
          height={image.height}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
          className={className}
        />
      </button>
      {open && <MediaLightbox src={image.src} alt={label} onClose={() => setOpen(false)} />}
    </>
  )
}
