export interface GpuStatus {
  video_decode: string
  video_encode: string
}

export interface GpuLogDeps {
  waitGpu: () => Promise<unknown>
  status: () => GpuStatus
  extra: string
  log: (message: string) => void
}

/** Aguarda o processo GPU inicializar antes de consultar o status das features. */
export async function logGpuStatus(deps: GpuLogDeps): Promise<void> {
  await deps.waitGpu().catch(() => {})
  const status = deps.status()
  deps.log(`video_decode=${status.video_decode} video_encode=${status.video_encode}${deps.extra}`)
}
