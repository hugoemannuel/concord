import { useEffect, useState } from 'react'
import Switch from '../../../shared/ui/Switch'

interface BorderPref {
  saved: boolean
  active: boolean
}

const DEFAULT_PREF: BorderPref = { saved: false, active: false }

/** Conteúdo puro do controle de borda amarela (Windows, Issue #665). */
export function CaptureBorderOption({
  saved,
  active,
  compact = false,
  onChange
}: {
  saved: boolean
  active: boolean
  compact?: boolean
  onChange: (next: boolean) => void
}): React.JSX.Element {
  return (
    <div className={compact ? 'mt-3 border-t border-subtle pt-3' : 'mt-4 border-t border-subtle pt-4'}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-ds-sm font-medium text-strong">Ocultar borda amarela ao transmitir</p>
          <p className="mt-0.5 text-ds-xs text-muted">
            Usa a captura clássica do Windows para remover a borda amarela. Em janelas cobertas ou
            minimizadas a imagem pode congelar; vale ao reiniciar o app.
          </p>
        </div>
        <Switch
          checked={saved}
          onChange={onChange}
          label="Ocultar borda amarela ao transmitir"
        />
      </div>
      {saved !== active && (
        <p className="mt-1.5 text-ds-xs font-medium text-warning">
          Reinicie o Salinha para aplicar a alteração na captura de tela.
        </p>
      )}
    </div>
  )
}

/**
 * Opção (somente Windows) de remover a borda amarela desenhada pelo WGC
 * durante o compartilhamento de tela. Não aparece no web, Linux ou macOS.
 */
export default function CaptureBorderSetting({
  compact = false
}: {
  compact?: boolean
}): React.JSX.Element | null {
  const api = typeof window !== 'undefined' ? window.api : undefined
  const screenShare = api?.platform === 'win32' ? api.screenShare : undefined
  const [pref, setPref] = useState<BorderPref>(DEFAULT_PREF)

  useEffect(() => {
    if (!screenShare?.getHideBorder) return
    let cancelled = false
    void screenShare
      .getHideBorder()
      .then((next) => {
        if (!cancelled) setPref(next)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [screenShare])

  if (!screenShare?.getHideBorder) return null

  const toggle = (next: boolean): void => {
    setPref((current) => ({ ...current, saved: next }))
    void screenShare.setHideBorder?.(next)
  }

  return (
    <CaptureBorderOption
      saved={pref.saved}
      active={pref.active}
      compact={compact}
      onChange={toggle}
    />
  )
}
