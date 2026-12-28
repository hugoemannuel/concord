import { useRef, useState } from 'react'
import { LONG_TOAST_MS, showToast } from '../../../shared/store/toastStore'
import Button from '../../../shared/ui/Button'
import EmotePickerPopover from '../../chat/components/EmotePickerPopover'
import { imageFileError } from '../../profile/lib/profileValidation'
import ImageCropModal from '../../settings/components/ImageCropModal'
import { useRoleIcon } from '../hooks/useRoleIcon'
import { hasRoleIcon } from '../lib/memberLook'
import type { Role } from '../lib/permissions'
import { ROLE_ICON_ACCEPT, roleIconFileError } from '../lib/roleIconFile'
import { serverIconSrc } from '../lib/serverIcon'

/** O ícone de agora, num quadro; sem ícone, o quadro tracejado. */
function IconPreview({ role }: { role: Role }): React.JSX.Element {
  const box = 'flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg'
  if (role.icon_url) {
    return (
      <span className={`${box} bg-fg/5`}>
        <img src={serverIconSrc(role.icon_url)} alt="Ícone atual" className="size-8 object-cover" />
      </span>
    )
  }
  return (
    <span
      className={`${box} ${role.icon_emoji ? 'bg-fg/5 text-ds-xxl leading-none' : 'border border-dashed border-normal'}`}
    >
      {role.icon_emoji}
    </span>
  )
}

/** Ícone do cargo no editor: enviar uma imagem, escolher um emoji ou tirar. Vale na hora. */
export default function RoleIconField({
  serverId,
  role
}: {
  serverId: string
  role: Role
}): React.JSX.Element {
  const icon = useRoleIcon(serverId, role.id)
  const fileRef = useRef<HTMLInputElement>(null)
  const [cropping, setCropping] = useState<{ file: File; src: string } | null>(null)
  /** O botão que abriu o seletor de emoji (null = fechado). */
  const [picker, setPicker] = useState<HTMLElement | null>(null)

  const pickFile = (file: File | undefined): void => {
    if (!file) return
    const error = roleIconFileError(file) ?? imageFileError(file)
    if (error) showToast.error(error, LONG_TOAST_MS)
    else setCropping({ file, src: URL.createObjectURL(file) })
  }
  const closeCrop = (): void => {
    if (cropping) URL.revokeObjectURL(cropping.src)
    setCropping(null)
  }

  return (
    <div>
      <p className="mb-2 text-ds-sm font-medium text-secondary">Ícone do cargo</p>
      <div className="flex flex-wrap items-center gap-2">
        <IconPreview role={role} />
        <Button
          variant="secondary"
          size="sm"
          loading={icon.busy}
          onClick={() => fileRef.current?.click()}
        >
          Enviar imagem
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={icon.busy}
          onClick={(e) => setPicker(picker ? null : e.currentTarget)}
        >
          Escolher emoji
        </Button>
        {hasRoleIcon(role) && (
          <Button variant="ghost" size="sm" disabled={icon.busy} onClick={() => void icon.remove()}>
            Tirar ícone
          </Button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept={ROLE_ICON_ACCEPT}
          hidden
          aria-label="Arquivo do ícone do cargo"
          onChange={(e) => {
            pickFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>
      <p className="mt-2 text-ds-xs text-muted">
        Aparece ao lado do nome no chat e na lista de membros (vale o do cargo mais alto que tem
        ícone). Imagem PNG, JPEG ou WebP. A troca vale na hora.
      </p>
      {picker && (
        <EmotePickerPopover
          anchor={picker}
          customs={false}
          onSelect={(emoji) => void icon.setEmoji(emoji)}
          onClose={() => setPicker(null)}
        />
      )}
      {cropping && (
        <ImageCropModal
          file={cropping.file}
          src={cropping.src}
          kind="roleIcon"
          onCancel={closeCrop}
          onApply={(next) => {
            closeCrop()
            URL.revokeObjectURL(next.previewUrl)
            void icon.setImage(next.file)
          }}
        />
      )}
    </div>
  )
}
