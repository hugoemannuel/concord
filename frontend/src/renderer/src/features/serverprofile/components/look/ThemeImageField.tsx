import { useEffect, useRef } from 'react'
import { ImageIcon } from '../../../../shared/ui/icons'
import { THEME_IMAGE_ACCEPT } from '../../../appearance/lib/themeImageFile'
import { ChipGroup, RangeField } from '../../../settings/components/profile/controls'
import type { ServerTheme } from '../../api/serverProfile'
import { useProfileImageUpload } from '../../hooks/useProfileImageUpload'
import { LOOK_GRID } from './lookGrid'

function uploadLabel(busy: boolean, image: string): string {
  if (busy) return 'Enviando…'
  return image ? 'Trocar imagem' : 'Enviar imagem'
}

/** A imagem de fundo: nenhuma ou a enviada, e o escurecimento dela. */
export default function ThemeImageField({
  serverId,
  theme,
  onChange
}: {
  serverId: string
  theme: ServerTheme
  onChange: (next: ServerTheme) => void
}): React.JSX.Element {
  const fileRef = useRef<HTMLInputElement>(null)
  // O envio demora: a imagem entra no fundo como ele estiver quando ela chegar.
  const latest = useRef(theme)
  useEffect(() => {
    latest.current = theme
  }, [theme])
  const upload = useProfileImageUpload(serverId, 'still', ({ url }) => onChange({ ...latest.current, image: url }))
  const options = [
    { id: 'none', label: 'Sem imagem' },
    { id: 'image', label: uploadLabel(upload.busy, theme.image), icon: ImageIcon }
  ]
  const pick = (id: string): void => {
    if (id === 'none') onChange({ ...theme, image: '' })
    else if (!upload.busy) fileRef.current?.click()
  }
  return (
    <div className="flex flex-col gap-3">
      <ChipGroup label="Imagem de fundo" options={options} value={theme.image ? 'image' : 'none'} onPick={pick} className={LOOK_GRID} />
      <input
        ref={fileRef}
        type="file"
        accept={THEME_IMAGE_ACCEPT}
        hidden
        aria-label="Arquivo da imagem de fundo"
        onChange={(e) => {
          void upload.pick(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      {theme.image && (
        <RangeField
          label="Escurecer a imagem"
          value={theme.dim}
          min={0}
          max={100}
          display={`${theme.dim}%`}
          onChange={(dim) => onChange({ ...theme, dim })}
        />
      )}
    </div>
  )
}
