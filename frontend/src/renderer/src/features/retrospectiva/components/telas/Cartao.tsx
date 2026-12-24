import Button from '../../../../shared/ui/Button'
import { CopyIcon, DownloadIcon, ForwardIcon, UndoIcon } from '../../../../shared/ui/icons'
import { useShareCard } from '../../hooks/useShareCard'
import type { TelaProps } from './types'

/** O cartão que a pessoa leva: a prévia é o próprio canvas de 1080 por 1920. */
function Cartao({ story, year, onRestart }: TelaProps): React.JSX.Element {
  const { canvas, state, save, copy, share } = useShareCard(story, year)
  const busy = state !== 'pronto'
  return (
    <div className="rt-cartao">
      <canvas
        ref={canvas}
        className="rt-imagem"
        data-pronta={busy ? undefined : true}
        role="img"
        aria-label={`Seu cartão de ${year}: ${story.title.name}`}
      />
      <div className="rt-texto">
        <p className="rt-titulo">Leve o seu {year} com você</p>
        <p className="rt-frase">
          {state === 'falhou'
            ? 'Não deu para desenhar o cartão agora. Feche e abra a retrospectiva de novo.'
            : 'Só os seus números. Nenhum nome de amigo ou de servidor aparece na imagem.'}
        </p>
        <div className="rt-acoes">
          {share && (
            <Button variant="lamp" size="lg" icon={ForwardIcon} disabled={busy} onClick={share}>
              Compartilhar
            </Button>
          )}
          <Button variant="lamp" size="lg" icon={DownloadIcon} disabled={busy} onClick={save}>
            Salvar imagem
          </Button>
          <Button variant="lamp" size="lg" icon={CopyIcon} disabled={busy} onClick={copy}>
            Copiar imagem
          </Button>
          <Button variant="ghost" size="lg" icon={UndoIcon} onClick={onRestart}>
            Ver de novo
          </Button>
        </div>
      </div>
    </div>
  )
}

export default Cartao
