import { useAudioOutputStore } from '../store/audioOutputStore'

/** Por onde o som da chamada sai, na ordem em que o aparelho escolhe sozinho. */
export const AUDIO_OUTPUTS = ['bluetooth', 'headset', 'speaker', 'earpiece'] as const
export type AudioOutput = (typeof AUDIO_OUTPUTS)[number]

/** O aparelho (LiveKit): as saídas ligadas agora e a troca entre elas. */
export interface AudioOutputPort {
  list: () => Promise<string[]>
  select: (output: AudioOutput) => Promise<void>
}

let port: AudioOutputPort | null = null

export const bindAudioOutput = (next: AudioOutputPort | null): void => void (port = next)

/** A saída em uso: a que eu escolhi, se ainda está ligada, ou a que o aparelho escolhe sozinho. */
export const currentOutput = (available: AudioOutput[], chosen: AudioOutput | null): AudioOutput | null => (chosen && available.includes(chosen) ? chosen : (available[0] ?? null))

/** As saídas ligadas agora (o fone e o Bluetooth entram e saem no meio da chamada). */
export async function refreshAudioOutputs(): Promise<void> {
  const found = (await port?.list()) ?? []
  useAudioOutputStore.getState().setAvailable(AUDIO_OUTPUTS.filter((id) => found.includes(id)))
}

export async function chooseAudioOutput(output: AudioOutput): Promise<void> {
  await port?.select(output)
  useAudioOutputStore.getState().choose(output)
}
