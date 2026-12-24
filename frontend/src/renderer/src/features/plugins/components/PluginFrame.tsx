import { useEffect, useRef } from 'react'
import { createBridge } from '../lib/bridge/bridge'
import type { PluginHost } from '../lib/bridge/methods'
import type { BridgeEvent } from '../lib/bridge/protocol'
import { readPluginTheme, watchTheme } from '../lib/bridge/theme'
import type { PluginPermission } from '../lib/permissions'
import type { PluginFrameSpec } from '../lib/pluginFrame'

export type EmitToPlugin = (event: BridgeEvent, data: unknown) => void

interface PluginFrameProps {
  title: string
  spec: PluginFrameSpec
  /** O que a ponte libera (a ficha pede e a pessoa aceitou). */
  permissions: PluginPermission[]
  createHost: (emit: EmitToPlugin) => PluginHost
  /** Liga os eventos do app ao plugin; devolve o "desligar". */
  subscribe?: (emit: EmitToPlugin) => () => void
  onLoad?: () => void
  /** A página tentou ir para outro endereço. */
  onLeft?: () => void
}

/**
 * O iframe isolado de um plugin com a ponte do SDK. As opções valem do começo ao
 * fim: para trocar de plugin, de canal ou de permissões, remonte com outra `key`.
 */
export default function PluginFrame(props: PluginFrameProps): React.JSX.Element {
  const { title, spec, onLoad } = props
  const ref = useRef<HTMLIFrameElement>(null)
  const options = useRef(props)

  useEffect(() => {
    const { permissions, createHost, subscribe, onLeft } = options.current
    const emit: EmitToPlugin = (event, data) => bridge.emit(event, data)
    const bridge = createBridge({
      frame: () => ref.current?.contentWindow ?? null,
      origin: options.current.spec.origin,
      onLeft,
      permissions,
      theme: readPluginTheme,
      host: createHost(emit)
    })
    const stopTheme = watchTheme((theme) => emit('tema', theme))
    const stopEvents = subscribe?.(emit)
    return () => {
      stopTheme()
      stopEvents?.()
      bridge.dispose()
    }
  }, [])

  return (
    <iframe
      ref={ref}
      title={title}
      src={spec.src}
      sandbox={spec.sandbox}
      referrerPolicy="no-referrer"
      onLoad={onLoad}
      className="size-full border-0 bg-white"
    />
  )
}
