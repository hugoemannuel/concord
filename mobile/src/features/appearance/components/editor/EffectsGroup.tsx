import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import { ColorField, RangeField } from '../../../settings/components/profile/controls'
import { EffectControls } from '../../../settings/components/profile/theme/EffectControls'
import { fromProfileEffect, toProfileEffect } from '../../lib/backdropEditor'
import type { Scheme } from '../../lib/palette'
import { EditorGroup, Help, type GroupProps } from './EditorGroup'

const GLOW_HELP: Record<Scheme, string> = {
  dark: 'Manchas de luz coloridas que flutuam devagar no fundo do app. Os painéis ficam um pouco transparentes para a luz passar.',
  light: 'Só funciona com fundo escuro: escolha um fundo principal escuro em Cores para ver o brilho.'
}
const AREAS = { full: 'Tela inteira', banner: 'Só o topo' }

/** Brilho do fundo e a transparência dos painéis. */
export function EffectsGroup({ draft, update, scheme }: GroupProps & { scheme: Scheme }) {
  return (
    <EditorGroup title="Brilho e vidro">
      <SwitchRow title="Brilho de fundo" description={GLOW_HELP[scheme]} value={draft.glow !== ''} onChange={(on) => update({ glow: on ? draft.accent : '' }, 'glow-on')} />
      {draft.glow ? (
        <>
          <ColorField label="Cor do brilho" value={draft.glow} onChange={(glow) => update({ glow }, 'glow')} />
          <RangeField label="Intensidade" value={draft.glowStrength} min={10} max={100} display={`${draft.glowStrength}%`} onChange={(glowStrength) => update({ glowStrength }, 'glowStrength')} />
          <Help>Intensidade: quanto a luz aparece. Em 100% ela fica forte e os painéis, mais transparentes.</Help>
        </>
      ) : null}
      <RangeField label="Vidro" value={draft.glass} min={0} max={100} display={draft.glass === 0 ? 'Desligado' : `${draft.glass}%`} onChange={(glass) => update({ glass }, 'glass')} />
      <Help>Deixa a lista de canais e a conversa transparentes, mostrando o fundo atrás delas.</Help>
    </EditorGroup>
  )
}

/** Efeito animado no fundo do app: os mesmos efeitos e controles do cartão de perfil. */
export function BackdropGroup({ draft, update }: GroupProps) {
  return (
    <EditorGroup title="Efeitos">
      <Help>
        Uma animação no fundo do app, atrás das conversas. Os painéis ficam um pouco transparentes para ela aparecer, e ela nunca fica por cima do texto. Fica parada se o sistema pedir menos movimento.
      </Help>
      <EffectControls value={toProfileEffect(draft)} onChange={(next) => update(fromProfileEffect(next), 'effect')} areaLabels={AREAS} />
    </EditorGroup>
  )
}
