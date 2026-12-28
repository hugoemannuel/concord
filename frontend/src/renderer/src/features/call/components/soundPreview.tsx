import type { SoundboardItem } from '../api/soundboard'
import { SoundboardIcon } from '../../../shared/ui/icons'
import type { PickerPreview } from '../../emojis/components/ExpressionPicker'
import { itemPreview, type PickerServer } from '../../emojis/lib/pickerSections'
import { APP_ORIGIN } from '../../chat/lib/stickerPacks'
import { isDefaultSounds } from '../lib/defaultSounds'
import SoundOriginIcon from './SoundOriginIcon'

/** O rodapé da mesa com o som em foco: nome, de qual servidor ele é e o ícone dele. */
export function soundPreview(
  sound: (SoundboardItem & { server_name?: string }) | undefined,
  server: PickerServer | undefined
): PickerPreview | null {
  if (!sound) return null
  const preview = itemPreview(sound.name, server?.name ?? sound.server_name, false)
  return {
    ...preview,
    detail: isDefaultSounds(server) ? APP_ORIGIN : preview.detail,
    media: sound.emoji || <SoundboardIcon size={20} className="text-muted" />,
    aside: server && <SoundOriginIcon server={server} place="preview" />
  }
}
