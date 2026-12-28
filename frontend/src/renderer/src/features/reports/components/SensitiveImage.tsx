import { useState } from 'react'
import { API_BASE_URL } from '../../../shared/lib/config'
import Button from '../../../shared/ui/Button'
import { profileMediaSrc } from '../../profile/lib/profileMedia'

/** Imagem da evidência; a sensível nasce coberta e só aparece quando a pessoa pede. */
function SensitiveImage({
  url,
  label,
  sensitive
}: {
  url?: string | null
  label: string
  sensitive: boolean
}): React.JSX.Element | null {
  const [revealed, setRevealed] = useState(!sensitive)
  const src = profileMediaSrc(url, API_BASE_URL)
  if (!src) return null

  return (
    <div className="flex flex-col gap-2 rounded-md border border-subtle bg-tertiary p-2">
      <div className="relative overflow-hidden rounded bg-input">
        <img
          src={src}
          alt={label}
          className={`max-h-40 w-full object-contain transition ${revealed ? '' : 'scale-105 blur-md'}`}
        />
        {!revealed && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/50 p-2 text-center">
            <span className="text-ds-xs font-medium text-white">Conteúdo sensível ocultado</span>
            <Button size="sm" variant="secondary" onClick={() => setRevealed(true)}>
              Mostrar imagem
            </Button>
          </div>
        )}
      </div>
      {sensitive && revealed && (
        <div className="flex justify-end">
          <Button size="sm" variant="ghost" onClick={() => setRevealed(false)}>
            Ocultar imagem
          </Button>
        </div>
      )}
    </div>
  )
}

export default SensitiveImage
