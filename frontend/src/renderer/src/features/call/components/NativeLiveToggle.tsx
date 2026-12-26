import { useEffect } from 'react'
import Switch from '../../../shared/ui/Switch'
import { nativeLiveWanted } from '../lib/nativeLiveChoice'
import { useNativeLiveStore } from '../store/nativeLiveStore'
import { useScreenCodecStore } from '../store/screenCodecStore'

/**
 * "Transmissão em alta qualidade (beta)": só aparece onde o helper existe e no seletor
 * que ele usa: o do app no Windows, o do sistema no Linux.
 */
export default function NativeLiveToggle({
  picker
}: {
  picker: 'app' | 'system'
}): React.JSX.Element | null {
  const availability = useNativeLiveStore((s) => s.availability)
  const pref = useNativeLiveStore((s) => s.pref)
  const failed = useNativeLiveStore((s) => s.failed)
  const load = useNativeLiveStore((s) => s.load)
  const setPref = useNativeLiveStore((s) => s.setPref)
  const codec = useScreenCodecStore((s) => s.preference)
  useEffect(() => {
    void load()
  }, [load])
  if (!availability?.available || availability.picker !== (picker === 'app')) return null
  // No Windows o motor não faz VP8: com ele escolhido em Avançado, a chave não decide nada.
  const vp8 = availability.picker && codec === 'vp8'
  return (
    <div className="mt-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-ds-sm font-semibold text-secondary">
          Transmissão em alta qualidade (beta)
        </p>
        <p className="mt-0.5 text-ds-xs text-faint">
          {vp8
            ? 'Com VP8 escolhido em Avançado, a transmissão usa o modo comum.'
            : 'Imagem mais nítida e fluida, com menos peso no computador. Se falhar, a transmissão continua pelo modo comum.'}
        </p>
      </div>
      <Switch
        checked={nativeLiveWanted({ pref, availability, failed }, codec)}
        onChange={setPref}
        label="Transmissão em alta qualidade (beta)"
        disabled={vp8}
      />
    </div>
  )
}
