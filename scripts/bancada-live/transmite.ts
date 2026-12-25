// Transmissor de referência: a live pelo Chromium, com o ScreenSender do app.
import { Room, Track } from 'livekit-client'
import { ScreenSender } from '../../frontend/src/renderer/src/features/call/lib/screenSender'
import { saveScreenCodec } from '../../frontend/src/renderer/src/features/call/lib/screenCodec'
import {
  rememberScreenSource,
  rememberStreamQuality,
  screenMotion,
  screenVideoConstraints
} from '../../frontend/src/renderer/src/features/call/lib/screenShareQuality'
import type { Cenario } from './cenario'

type Linha = Record<string, unknown> & { type: string }

/** Acima de 1440p o app não tinha preset: publica direto, com o mesmo plano. */
async function publicarBruto(sala: Room, faixa: MediaStreamTrack, c: Cenario): Promise<void> {
  await sala.localParticipant.publishTrack(faixa, {
    source: Track.Source.ScreenShare,
    simulcast: false,
    videoCodec: c.codec as 'h264' | 'h265' | 'av1',
    screenShareEncoding: { maxBitrate: c.bitrate, maxFramerate: c.fps },
    degradationPreference: 'maintain-resolution'
  })
}

export async function transmitir(c: Cenario): Promise<void> {
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: c.fps }, audio: false })
  const [faixa] = stream.getVideoTracks()
  rememberScreenSource(faixa)
  const sala = new Room({ adaptiveStream: false, dynacast: true })
  await sala.connect(c.url, c.token, { autoSubscribe: false })
  if (c.bruto) {
    await faixa.applyConstraints({ width: { max: c.largura }, height: { max: c.altura }, frameRate: { ideal: c.fps, max: c.fps } })
    faixa.contentHint = 'motion'
    await publicarBruto(sala, faixa, c)
  } else {
    const qualidade = { resolution: 'source', frameRate: c.fps as 30 | 60 } as const
    await faixa.applyConstraints(screenVideoConstraints(qualidade, faixa.getSettings()))
    rememberStreamQuality(stream, qualidade)
    faixa.contentHint = screenMotion(qualidade.frameRate).contentHint
    if (c.codec !== 'auto') saveScreenCodec(c.codec as never)
    const nada = (): void => {}
    await new ScreenSender(sala.localParticipant, () => true, nada, nada).publish(stream)
  }
  window.bancada.log('NO_AR')
  let antes: Linha[] = []
  let cpuAntes = 0
  setTimeout(async () => {
    antes = await ler(sala)
    cpuAntes = await window.bancada.cpu()
  }, c.aquecer * 1000)
  setTimeout(async () => {
    const depois = await ler(sala)
    window.bancada.resultado(resumir(antes, depois, c, (await window.bancada.cpu()) - cpuAntes))
  }, (c.aquecer + c.medir) * 1000)
}

async function ler(sala: Room): Promise<Linha[]> {
  const faixa = sala.localParticipant.getTrackPublication(Track.Source.ScreenShare)?.videoTrack
  const relatorio = await faixa?.getRTCStatsReport()
  return relatorio ? ([...relatorio.values()] as Linha[]) : []
}

function resumir(antes: Linha[], depois: Linha[], c: Cenario, cpu: number): Record<string, unknown> {
  const saida = (l: Linha[]): Linha => l.find((s) => s.type === 'outbound-rtp') ?? ({ type: '' } as Linha)
  const fonte = (l: Linha[]): Linha => l.find((s) => s.type === 'media-source') ?? ({ type: '' } as Linha)
  const [a, d] = [saida(antes), saida(depois)]
  const dif = (campo: string): number => Number(d[campo] ?? 0) - Number(a[campo] ?? 0)
  return {
    papel: 'transmite',
    codec: String(depois.find((s) => s.id === d.codecId)?.mimeType ?? ''),
    encoder: d.encoderImplementation,
    placa: d.powerEfficientEncoder,
    tamanho: `${d.frameWidth}x${d.frameHeight}`,
    capturaFps: (Number(fonte(depois).frames ?? 0) - Number(fonte(antes).frames ?? 0)) / c.medir,
    fps: dif('framesEncoded') / c.medir,
    encodeMs: (dif('totalEncodeTime') / Math.max(1, dif('framesEncoded'))) * 1000,
    mbps: (dif('bytesSent') * 8) / c.medir / 1e6,
    chaves: dif('keyFramesEncoded'),
    limite: d.qualityLimitationReason,
    cpuNucleos: cpu / c.medir
  }
}
