import { SalinhaMarkIcon } from '../../../shared/ui/icons'
import ServerIcon from '../../../shared/ui/ServerIcon'
import type { PickerServer } from '../../emojis/lib/pickerSections'
import { isDefaultSounds } from '../lib/defaultSounds'

const PLACES = {
  rail: { mark: 20, server: 'md', className: undefined },
  title: { mark: 16, server: 'xs', className: 'shrink-0' },
  preview: { mark: 24, server: 'md', className: 'shrink-0 text-muted' }
} as const

/** De onde é o som: a marca do app nos padrões da Salinha, o ícone do servidor nos outros. */
export default function SoundOriginIcon({
  server,
  place
}: {
  server: PickerServer
  /** Trilho da esquerda, título da seção ou rodapé da mesa. */
  place: keyof typeof PLACES
}): React.JSX.Element {
  const { mark, server: size, className } = PLACES[place]
  if (isDefaultSounds(server)) return <SalinhaMarkIcon size={mark} className={className} />
  return <ServerIcon name={server.name} iconUrl={server.icon_url} size={size} lazy />
}
