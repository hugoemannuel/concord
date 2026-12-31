import { AudioModule, RecordingPresets, type AudioRecorder } from 'expo-audio'

const { extension, sampleRate, numberOfChannels, bitRate, android } = RecordingPresets.HIGH_QUALITY

/**
 * Gravador do áudio do chat, aberto só na hora de gravar. O `useAudioRecorder` do expo-audio o abre ao montar a tela,
 * e o Android recusa (lança) se o app acordou sem Activity, o que derrubava a conversa. Quem abre chama `release()`.
 */
export function openRecorder(): AudioRecorder {
  return new AudioModule.AudioRecorder({ extension, sampleRate, numberOfChannels, bitRate, ...android })
}
