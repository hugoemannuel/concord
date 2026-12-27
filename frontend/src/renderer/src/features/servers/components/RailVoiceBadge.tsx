import { VolumeIcon } from '../../../shared/ui/icons'

/** Selo de voz no canto de um ícone do trilho: verde cheio quando é a chamada em que estou. */
function RailVoiceBadge({ mine, label }: { mine: boolean; label?: string }): React.JSX.Element {
  return (
    <span
      data-voice={mine ? 'mine' : 'others'}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`pointer-events-none absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border-[3px] border-[var(--bg-app)] shadow-md ${
        mine ? 'bg-success text-white' : 'bg-accent text-success'
      }`}
    >
      <VolumeIcon className="h-3 w-3" />
    </span>
  )
}

export default RailVoiceBadge
