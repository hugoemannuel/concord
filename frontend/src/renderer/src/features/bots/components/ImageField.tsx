import { useEffect, useRef, useState } from 'react'
import { API_BASE_URL } from '../../../shared/lib/config'
import { showToast } from '../../../shared/store/toastStore'
import Button from '../../../shared/ui/Button'
import { ImageAddIcon } from '../../../shared/ui/icons'
import { profileMediaSrc } from '../../profile/lib/profileMedia'
import { imageFileError, PROFILE_IMAGE_TYPES, type MediaChange } from '../../profile/lib/profileValidation'
import ImageCropModal from '../../settings/components/ImageCropModal'

/** A imagem que a tela mostra: a escolhida agora, nenhuma ou a salva. */
export function shownImage(change: MediaChange, saved: string | null | undefined): string | null {
  if (change.kind === 'set') return change.previewUrl
  return change.kind === 'remove' ? null : (saved ?? null)
}

const BOX = { avatar: 'size-16 rounded-full', banner: 'h-16 w-44 rounded-lg' }

/** Foto ou banner: escolher, recortar, ver e tirar. Quem usa decide quando enviar. */
export default function ImageField({
  kind,
  label,
  saved,
  value,
  onChange
}: {
  kind: 'avatar' | 'banner'
  /** "Foto", "Banner": completa os rótulos dos botões. */
  label: string
  saved: string | null | undefined
  value: MediaChange
  onChange: (change: MediaChange) => void
}): React.JSX.Element {
  const [cropping, setCropping] = useState<{ file: File; src: string } | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const preview = value.kind === 'set' ? value.previewUrl : null
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview])

  const pick = (file: File | undefined): void => {
    if (!file) return
    const error = imageFileError(file)
    if (error) showToast.error(error)
    else setCropping({ file, src: URL.createObjectURL(file) })
  }
  const endCrop = (): void => {
    if (cropping) URL.revokeObjectURL(cropping.src)
    setCropping(null)
  }
  const src = profileMediaSrc(shownImage(value, saved), API_BASE_URL)

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span
        className={`flex shrink-0 items-center justify-center overflow-hidden border border-subtle bg-input text-faint ${BOX[kind]}`}
      >
        {src ? <img src={src} alt="" className="size-full object-cover" /> : <ImageAddIcon size={20} />}
      </span>
      <Button variant="secondary" onClick={() => input.current?.click()} aria-label={`Escolher ${label.toLowerCase()}`}>
        {src ? 'Trocar' : 'Escolher'}
      </Button>
      {src && (
        <Button variant="ghost" onClick={() => onChange({ kind: 'remove' })} aria-label={`Tirar ${label.toLowerCase()}`}>
          Tirar
        </Button>
      )}
      <input
        ref={input}
        type="file"
        accept={PROFILE_IMAGE_TYPES.join(',')}
        hidden
        aria-label={`Arquivo: ${label.toLowerCase()}`}
        onChange={(e) => {
          pick(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      {cropping && (
        <ImageCropModal
          file={cropping.file}
          src={cropping.src}
          kind={kind}
          onCancel={endCrop}
          onApply={(change) => {
            endCrop()
            onChange(change)
          }}
        />
      )}
    </div>
  )
}
