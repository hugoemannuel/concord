import { request } from '../../../shared/api/client'
import type { RenderBatchPayload } from '../lib/renderCollector'

/** Envia métricas agregadas de render React para o backend (silencioso). */
export async function postRenderBatch(batch: RenderBatchPayload): Promise<void> {
  try {
    await request('/obs/render', {
      method: 'POST',
      body: JSON.stringify(batch)
    })
  } catch {
    // Telemetria nunca pode quebrar a experiência do usuário.
  }
}
