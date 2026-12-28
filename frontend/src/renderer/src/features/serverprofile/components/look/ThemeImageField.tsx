import { useRef } from 'react'
import Button from '../../../../shared/ui/Button'
import { ImageIcon, TrashIcon } from '../../../../shared/ui/icons'
import { THEME_IMAGE_ACCEPT } from '../../../appearance/lib/themeImageFile'
import type { ServerTheme } from '../../api/serverProfile'
import { useProfileImageUpload } from '../../hooks/useProfileImageUpload'

/** A imagem de fundo: enviar, trocar, tirar e o escurecimento. */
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
  const upload = useProfileImageUpload(serverId, 'still', ({ url }) => onChange({ ...theme, image: url }))
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" icon={ImageIcon} loading={upload.busy} onClick={() => fileRef.current?.click()}>
          {theme.image ? 'Trocar imagem' : 'Enviar imagem'}
        </Button>
        {theme.image && (
          <Button variant="ghost" size="sm" icon={TrashIcon} onClick={() => onChange({ ...theme, image: '' })}>
            Remover imagem
          </Button>
        )}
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
      </div>
      {theme.image && (
        <label className="flex flex-col gap-1 text-ds-sm text-normal">
          Escurecer a imagem: {theme.dim}%
          <input
            type="range"
            min={0}
            max={100}
            value={theme.dim}
            onChange={(e) => onChange({ ...theme, dim: Number(e.target.value) })}
            className="focus-ring w-full cursor-pointer"
          />
        </label>
      )}
    </div>
  )
}
