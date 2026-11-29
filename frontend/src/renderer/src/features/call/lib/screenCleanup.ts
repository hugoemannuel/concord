export interface MediaUnpublisher {
  unpublish(stream: MediaStream): Promise<void>
}

/** Para todas as tracks do stream sem falhar em null/undefined. */
export function stopStreamTracks(stream: MediaStream | null | undefined): void {
  stream?.getTracks().forEach((track) => track.stop())
}

/** Avisa o processo main que a live pelo Chromium terminou (track.stop não dispara ended). */
export function notifyScreenShareEnded(): void {
  if (typeof window !== 'undefined') window.api?.screenShare?.ended()
}

/** Remove o stream da sala (se houver conexão) e só então encerra as tracks ou o callback final. */
export function releaseMediaStream(
  media: MediaUnpublisher | null,
  stream: MediaStream,
  stop: () => void = () => stopStreamTracks(stream)
): void {
  if (!media) {
    stop()
    return
  }
  void media
    .unpublish(stream)
    .catch(() => {})
    .finally(stop)
}
