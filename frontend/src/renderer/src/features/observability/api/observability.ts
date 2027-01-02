import { request } from '../../../shared/api/client'

// Painel das lives (backend: internal/liveobs, GET /obs/lives; só devs).

export interface SessionStats {
  id: string
  user_id: string
  username: string
  kind: string
  call_id: string
  streamer_id: string
  os: string
  gpu: string
  app_version: string
  target: string
  cores: number
  // Do app Android (docs/adr/0070): a rede mais recente, o aparelho e quantas
  // vezes saiu do app ou trocou de rede.
  network: string
  device: string
  backgrounds: number
  network_changes: number
  started_at: string
  ended_at: string
  seconds: number
  codec: string
  transport: string
  fps: number | null
  target_fps: number | null
  height: number | null
  hardware_ratio: number | null
  below_ratio: number | null
  cpu_ratio: number
  bandwidth_ratio: number
  backup_ratio: number
  paused_ratio: number
  freezes: number
  freeze_ms: number
  step_changes: number
  bitrate_kbps: number | null
  loss_pct: number | null
  rtt_ms: number | null
  // Sinais da ADR 0032 (médias; null = sem dado).
  capture_fps: number | null
  recv_fps: number | null
  codec_ms: number | null
  concealed_pct: number | null
  recv_loss_pct: number | null
  connect_ms: number | null
  reconnects: number
  failures: number
  // Minutos com a voz ruim (sintetizado ≥ 3% ou perda recebida ≥ 5%) e as
  // falhas de acesso (não são queda). Ausentes num backend de antes.
  robotic_minutes?: number
  loss_minutes?: number
  bad_minutes?: number
  access_failures?: number
  // Sinais da ADR 0074 (ausentes num backend de antes): congelamentos de tela
  // parada (já dentro de freezes), QP, tempo até o ar ou o 1º quadro, a fonte,
  // o motor, o microfone, a saída de áudio e a câmera.
  static_freezes?: number
  qp?: number | null
  start_ms?: number | null
  source_height?: number | null
  surface?: string
  engine?: string
  dsp_underrun_pct?: number | null
  dsp?: string
  playout_synth_pct?: number | null
  cam_fps?: number | null
  cam_freezes?: number
  cam_seconds?: number
}

export interface LiveRow extends SessionStats {
  duration_seconds: number
  viewers: number
  viewer_freezes_per_min: number | null
  viewer_software_ratio: number | null
}

export interface WorstRow extends SessionStats {
  duration_seconds: number
  freezes_per_min: number
  score: number
  reasons: string[]
}

export interface BreakdownRow {
  key: string
  sessions: number
  below_ratio: number | null
  freezes_per_min: number | null
  software_ratio: number | null
  /** Pessoas no grupo e as medianas por pessoa (ausentes num backend de antes). */
  people?: number
  below_ratio_median?: number | null
  freezes_per_min_median?: number | null
  software_ratio_median?: number | null
}

export interface ServerPoint {
  at: string
  up: boolean
  mbps_in: number
  mbps_out: number
  loss_in_pct: number | null
  loss_out_pct: number | null
  rtt_ms: number | null
  livekit_cpu_pct: number | null
  host_cpu_pct: number | null
  host_mem_pct: number | null
  participants: number
  video_tracks_out: number
}

export interface EventRow {
  at: string
  type: string
  detail: string
  kind: string
  username: string
  /** De que app e versão (ausentes num backend de antes). */
  target?: string
  app_version?: string
}

/** Um app numa versão e quantas pessoas a usaram no período (as opções do filtro). */
export interface AppCount {
  target: string
  version: string
  people: number
}

/** A voz de um app; `version` vazia = todas as versões dele (docs/adr/0168). */
export interface CallHealthRow {
  target: string
  version: string
  people: number
  calls: number
  hours: number
  bad_ratio: number | null
  reconnects_per_hour: number | null
  failed_ratio: number | null
  connect_p50_ms: number | null
  connect_p90_ms: number | null
}

/** Vazio = todos. */
export interface AppFilter {
  target: string
  version: string
}

/** Minutos seguidos sem nenhuma linha do coletor (o backend ou a VPS fora). */
export interface CollectionGap {
  from: string
  to: string
  minutes: number
  /** A coleta não voltou até agora (ausente num backend de antes). */
  open?: boolean
}

/** O LiveKit começou de novo (at: o início do processo novo). */
export interface LiveKitRestart {
  at: string
  seen_at: string
}

export interface LiveReport {
  from: string
  to: string
  bucket_minutes: number
  /** Quantas sessões e pessoas entraram na conta; truncated: só as mais novas (ausentes num backend de antes). */
  sessions?: number
  people?: number
  truncated?: boolean
  apps?: AppCount[]
  call_health?: CallHealthRow[]
  server: ServerPoint[]
  lives: LiveRow[]
  /** As duas listas juntas (para o app de antes). */
  worst: WorstRow[]
  /** Piores lives e piores chamadas, cada uma com o seu teto (ausentes num backend de antes). */
  worst_lives?: WorstRow[]
  worst_calls?: WorstRow[]
  breakdown: Record<
    'os' | 'gpu' | 'codec' | 'transport' | 'target' | 'network' | 'device',
    BreakdownRow[]
  > &
    /** Fonte e motor da live (docs/adr/0074; ausentes num backend de antes). */
    Partial<Record<'surface' | 'engine' | 'version', BreakdownRow[]>>
  events: EventRow[]
  /** Quedas e falhas da voz do período inteiro (ausente num backend de antes). */
  call_events?: EventRow[]
  /** Buracos na coleta e reinícios do LiveKit, do mais recente (ausentes num backend de antes). */
  collection_gaps?: CollectionGap[]
  livekit_restarts?: LiveKitRestart[]
}

export function fetchLiveReport(days: number, { target, version }: AppFilter): Promise<LiveReport> {
  const query = new URLSearchParams({ days: String(days), target, version })
  return request<LiveReport>(`/obs/lives?${query}`)
}
