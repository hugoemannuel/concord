import { useRef } from 'react'
import type { CosmeticImageKind } from '../../../../profile/api/users'
import { PROFILE_IMAGE_TYPES } from '../../../../profile/lib/profileValidation'
import { useCosmeticsEditor, type CosmeticsTarget } from '../../../hooks/useCosmeticsEditor'
import ImageCropModal from '../../ImageCropModal'
import CosmeticsModal from './CosmeticsModal'

const KINDS: CosmeticImageKind[] = ['nameplate']

/** O modal "Faixa" ligado à sessão, com o arquivo e o recorte. */
export default function CosmeticsEditor({
  target,
  onClose
}: {
  /** Sem ele, o perfil global da sessão. */
  target?: CosmeticsTarget
  onClose: () => void
}): React.JSX.Element | null {
  const nameplateInput = useRef<HTMLInputElement | null>(null)
  const editor = useCosmeticsEditor(() => nameplateInput.current?.click(), target)
  if (!editor.user) return null
  return (
    <>
      <CosmeticsModal
        user={editor.user}
        busy={editor.busy}
        status={editor.status}
        animatedPreview={editor.animatedPreview}
        onChoose={editor.choose}
        onRemove={editor.remove}
        onClose={onClose}
      />
      {KINDS.map((kind) => (
        <input
          key={kind}
          ref={nameplateInput}
          type="file"
          accept={PROFILE_IMAGE_TYPES.join(',')}
          className="hidden"
          aria-label="Arquivo da faixa"
          onChange={(e) => {
            editor.pickFile(kind, e.target.files?.[0])
            e.target.value = ''
          }}
        />
      ))}
      {editor.cropping && (
        <ImageCropModal
          file={editor.cropping.file}
          src={editor.cropping.src}
          kind={editor.cropping.kind}
          onCancel={() => editor.closeCrop()}
          onApply={(change) => editor.closeCrop(change)}
        />
      )}
    </>
  )
}
