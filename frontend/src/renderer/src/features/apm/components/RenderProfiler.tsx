import { Profiler, type ProfilerOnRenderCallback } from 'react'
import { sharedRenderCollector } from '../lib/renderCollector'
import { isRenderTelemetryActive } from '../lib/renderTelemetryStart'

function currentRoutePath(): string {
  if (typeof window === 'undefined') return '/'
  return window.location.hash ? window.location.hash.slice(1) : window.location.pathname
}

const onRender: ProfilerOnRenderCallback = (id, phase, actualDuration, baseDuration) => {
  if (!isRenderTelemetryActive()) return
  sharedRenderCollector.record(id, phase, actualDuration, baseDuration, currentRoutePath())
}

/** Envolve uma área principal com React.Profiler sem overhead fora da sessão. */
export function RenderProfiler({
  id,
  children
}: {
  id: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Profiler id={id} onRender={onRender}>
      {children}
    </Profiler>
  )
}
