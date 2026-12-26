import { mediaOwner } from './screenIdentity'

// Os nomes de Track.Source do livekit-client (este arquivo não importa o SDK para rodar no Jest).
const VIDEO = 'screen_share'
const SOUND = 'screen_share_audio'

export interface ScreenPublication {
  source: string
  setSubscribed: (on: boolean) => void
}

export interface ScreenParticipant<P extends ScreenPublication = ScreenPublication> {
  identity: string
  trackPublications: ReadonlyMap<string, P>
}

const isScreen = (publication: ScreenPublication): boolean => publication.source === VIDEO || publication.source === SOUND

const videoIn = <P extends ScreenPublication>(p: ScreenParticipant<P>): P | undefined => [...p.trackPublications.values()].find((pub) => pub.source === VIDEO)

/** A imagem da transmissão de `userId`, publicada por ele ou pela segunda conexão dele. */
export function screenVideoOf<P extends ScreenPublication>(participants: Iterable<ScreenParticipant<P>>, userId: string): P | undefined {
  for (const p of participants) {
    const video = mediaOwner(p.identity) === userId ? videoIn(p) : undefined
    if (video) return video
  }
  return undefined
}

/**
 * O que baixar das transmissões dos outros: imagem e som só de quem estou assistindo. O som pode vir de outro
 * participante e chegar depois da imagem, por isso guarda quem eu assisto em vez de só ligar o que já existe.
 */
export function createRemoteScreens() {
  const watching = new Set<string>()
  const apply = (p: ScreenParticipant, publication: ScreenPublication): void => {
    if (isScreen(publication)) publication.setSubscribed(watching.has(mediaOwner(p.identity)))
  }
  return {
    /** Quem está transmitindo a tela (ids das pessoas, sem repetir). */
    sharers: (participants: Iterable<ScreenParticipant>): string[] => [
      ...new Set([...participants].filter((p) => videoIn(p)).map((p) => mediaOwner(p.identity)))
    ],
    /** Alguém publicou uma faixa (ou já tinha publicado quando entrei). */
    published: apply,
    /**
     * Uma faixa saiu: sem a imagem a transmissão acabou, e a próxima da mesma pessoa só entra se eu pedir de novo.
     * Quem troca de codec no ar publica a nova antes de tirar a antiga: aí ela continua. O SDK já tirou da lista a que saiu.
     */
    unpublished(participants: Iterable<ScreenParticipant>, p: ScreenParticipant, publication: ScreenPublication): void {
      const owner = mediaOwner(p.identity)
      if (publication.source === VIDEO && !screenVideoOf(participants, owner)) watching.delete(owner)
    },
    watch(participants: Iterable<ScreenParticipant>, userId: string, on: boolean): void {
      if (on) watching.add(userId)
      else watching.delete(userId)
      for (const p of participants) if (mediaOwner(p.identity) === userId) p.trackPublications.forEach((publication) => apply(p, publication))
    },
    reset: (): void => watching.clear()
  }
}
