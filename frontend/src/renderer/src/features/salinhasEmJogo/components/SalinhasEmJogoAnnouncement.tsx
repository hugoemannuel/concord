import { useId } from 'react'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { usePublishMatchStore } from '../store/publishMatchStore'

/** Duas salinhas ligadas por um VS: só decoração. */
function DuelArt(): React.JSX.Element {
  const room = (initial: string, tone: string): React.JSX.Element => (
    <span className={`flex size-16 items-center justify-center rounded-xl border-4 ${tone}`}>
      <span className="text-ds-lg font-bold text-strong">{initial}</span>
    </span>
  )
  return (
    <div
      aria-hidden="true"
      className="flex h-36 items-center justify-center gap-2 rounded-xl bg-primary px-4"
    >
      {room('S', 'border-brand bg-brand/15')}
      <span className="h-1 w-8 rounded-full bg-brand sm:w-14" />
      <span className="flex size-10 items-center justify-center rounded-full border-2 border-strong bg-surface text-ds-xs font-bold text-strong">
        VS
      </span>
      <span className="h-1 w-8 rounded-full bg-success sm:w-14" />
      {room('T', 'border-success bg-success/15')}
    </div>
  )
}

/** Os 4 passos de como usar (textos aprovados no protótipo v2). */
const STEPS: { title: string; text: string; tone: string }[] = [
  {
    title: 'Publique pelo menu do servidor',
    text: 'Clique no nome do servidor e em Publicar partida. Escolha vagas só para este servidor ou para completar o time com gente de fora.',
    tone: 'bg-success/20 text-success'
  },
  {
    title: 'O time confirma no canal',
    text: 'Nas partidas entre servidores, o Salinha Bot marca @all. Nas vagas internas, o cartão aparece sem marcar todo mundo.',
    tone: 'bg-success/20 text-success'
  },
  {
    title: 'O outro servidor aceita',
    text: 'O desafio chega no servidor deles. Quem gerencia aceita e o time de lá confirma do mesmo jeito.',
    tone: 'bg-brand/20 text-link'
  },
  {
    title: 'Na hora, entre na call',
    text: 'Dez minutos antes chega o aviso. Quem é de fora entra como visitante; vagas internas ficam entre membros do servidor.',
    tone: 'bg-warning/20 text-warning'
  }
]

/** Conteúdo do anúncio (sem o Modal, para testar sem portal). */
export function SalinhasEmJogoAnnouncementContent({
  titleId,
  onClose,
  onPublish
}: AnnouncementContentProps & { titleId: string; onPublish: () => void }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <span className="self-start rounded-full bg-brand px-2 py-0.5 text-ds-xs font-semibold text-white">
        Novidade
      </span>
      <DuelArt />
      <div className="flex flex-col gap-1.5">
        <h2 id={titleId} className="text-ds-lg font-bold text-strong">
          Salinhas em Jogo: jogue contra outros servidores
        </h2>
        <p className="text-ds-sm text-secondary">
          Desafie outro servidor ou complete o time com gente de fora. Tudo acontece no seu
          servidor, e quem vem de fora entra só na call da partida.
        </p>
      </div>
      <ol className="flex flex-col gap-3">
        {STEPS.map((step, i) => (
          <li key={step.title} className="flex items-start gap-3">
            <span
              className={`flex size-7 shrink-0 items-center justify-center rounded-full text-ds-sm font-bold ${step.tone}`}
            >
              {i + 1}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <strong className="text-ds-sm text-strong">{step.title}</strong>
              <span className="text-ds-sm text-secondary">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-3 text-ds-sm text-normal">
        Seu servidor já participa. Quem gerencia o servidor pode desligar em Configurações do
        servidor, Salinhas em Jogo.
      </p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" className="w-full sm:w-auto" onClick={onClose}>
          Agora não
        </Button>
        <Button variant="contrast" className="w-full sm:w-auto" onClick={onPublish}>
          Publicar minha primeira partida
        </Button>
      </div>
    </div>
  )
}

/** Id do anúncio: o v2 (como usar) sai de novo para quem já viu o primeiro. */
export const SALINHAS_ANNOUNCEMENT_ID = 'salinhas-em-jogo-v2'

/** Anúncio do Salinhas em Jogo (#829), uma vez por aparelho (ADR 0092). */
function SalinhasEmJogoAnnouncement(props: AnnouncementContentProps): React.JSX.Element {
  const titleId = useId()
  const publish = (): void => {
    props.onClose()
    usePublishMatchStore.getState().open()
  }
  return (
    <Modal open labelledBy={titleId} onClose={props.onClose}>
      <SalinhasEmJogoAnnouncementContent titleId={titleId} {...props} onPublish={publish} />
    </Modal>
  )
}

export default SalinhasEmJogoAnnouncement
