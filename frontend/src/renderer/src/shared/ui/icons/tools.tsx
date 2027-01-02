// Ferramentas da tela compartilhada (desenho) e do fundo da câmera.
import { BoltIcon } from './effects'
import { Icon, type IconProps } from './Icon'

/** Marca-texto inclinado. */
export function HighlighterIcon(props: IconProps): React.JSX.Element {
  return (
    <Icon {...props}>
      <g transform="rotate(45 12 12)">
        <rect x="9" y="0.5" width="6" height="11.5" rx="1.75" />
        <path d="M9.25 13h5.5v2.5l-1.5 1.5h-2.5l-1.5-1.5z" />
        <path d="M10.75 18h2.5l-.5 3.5h-1.5z" />
      </g>
    </Icon>
  )
}

/** Laser (risco que some): o mesmo raio. */
export const LaserIcon = BoltIcon

/** Borracha inclinada sobre a linha. */
export function EraserIcon(props: IconProps): React.JSX.Element {
  return (
    <Icon {...props}>
      <g transform="rotate(-45 11 11)">
        <rect x="3" y="7" width="7" height="8" rx="2" />
        <path d="M11 7h7a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-7z" />
      </g>
      <rect x="11" y="20" width="11" height="2" rx="1" />
    </Icon>
  )
}

/** Pessoa com o fundo desfocado. */
export function BlurIcon(props: IconProps): React.JSX.Element {
  return (
    <Icon {...props}>
      <circle cx="12" cy="8.5" r="3.75" />
      <path d="M4.5 20.5c0-4.1 3.3-7 7.5-7s7.5 2.9 7.5 7a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1z" />
      <g opacity=".55">
        <circle cx="3.5" cy="5" r="1.25" />
        <circle cx="3.5" cy="10" r="1" />
        <circle cx="20.5" cy="5" r="1.25" />
        <circle cx="20.5" cy="10" r="1" />
      </g>
    </Icon>
  )
}

/** Imagem com "+": enviar uma imagem. */
export function ImageAddIcon(props: IconProps): React.JSX.Element {
  return (
    <Icon {...props}>
      <path
        fillRule="evenodd"
        d="M5 7h9.5a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3zm2.5 3a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zM4.5 19.5h10.5l-3.5-5-2.5 3-1.5-1.5z"
      />
      <path d="M19.5 1a1 1 0 0 1 1 1v2h2a1 1 0 1 1 0 2h-2v2a1 1 0 1 1-2 0V6h-2a1 1 0 1 1 0-2h2V2a1 1 0 0 1 1-1z" />
    </Icon>
  )
}

/** Peça de quebra-cabeça: plugins. */
export function PuzzleIcon(props: IconProps): React.JSX.Element {
  return (
    <Icon {...props}>
      <path d="M10 2.5A2.5 2.5 0 0 1 12.5 5v1H17a2 2 0 0 1 2 2v3.5h-1a2.5 2.5 0 0 0 0 5h1V19a2 2 0 0 1-2 2h-3.5v-1a2.5 2.5 0 0 0-5 0v1H5a2 2 0 0 1-2-2v-4.5h1a2.5 2.5 0 0 0 0-5H3V8a2 2 0 0 1 2-2h3.5V5A2.5 2.5 0 0 1 10 2.5z" />
    </Icon>
  )
}

/**
 * Bola de futebol (plugin do placar ao vivo): disco claro com o pentágono do
 * centro e os gomos da borda vazados, como numa bola de verdade.
 */
export function SoccerBallIcon(props: IconProps): React.JSX.Element {
  return (
    <Icon {...props}>
      <path
        fillRule="evenodd"
        d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 8.3L15.52 10.86L14.17 14.99L9.83 14.99L8.48 10.86ZM14.25 3.6L19.3 7.26L16.91 7.74L15.47 7.23L14.54 6.02ZM20.69 11.54L18.76 17.48L17.57 15.35L17.61 13.82L18.48 12.57ZM15.12 20.12L8.88 20.12L10.54 18.33L12 17.9L13.46 18.33ZM5.24 17.48L3.31 11.54L5.52 12.57L6.39 13.82L6.43 15.35ZM4.7 7.26L9.75 3.6L9.46 6.02L8.53 7.23L7.09 7.74Z"
      />
    </Icon>
  )
}

/** Conta-gotas: pega uma cor da tela. */
export function EyedropperIcon(props: IconProps): React.JSX.Element {
  return (
    <Icon {...props}>
      <path d="M20.2 3.8a3 3 0 0 0-4.2 0l-2.5 2.5-.8-.8a1 1 0 0 0-1.4 1.4l.8.8-6.7 6.7a2 2 0 0 0-.6 1.2L4.5 18l-1.2 1.2a1 1 0 0 0 1.4 1.4L6 19.5l2.4-.3a2 2 0 0 0 1.2-.6l6.7-6.7.8.8a1 1 0 0 0 1.4-1.4l-.8-.8 2.5-2.5a3 3 0 0 0 0-4.2zM8.2 17.2l-1.9.3.3-1.9 6.6-6.6 1.6 1.6z" />
    </Icon>
  )
}

/** Chave inglesa: área do time. */
export function WrenchIcon(props: IconProps): React.JSX.Element {
  return (
    <Icon {...props}>
      <path d="M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z" />
    </Icon>
  )
}

/** Barras de um gráfico: observabilidade. */
export function ChartIcon(props: IconProps): React.JSX.Element {
  return (
    <Icon {...props}>
      <rect x="4" y="11" width="4" height="9" rx="1" />
      <rect x="10" y="4" width="4" height="16" rx="1" />
      <rect x="16" y="8" width="4" height="12" rx="1" />
    </Icon>
  )
}

/** Sinais de código (< />): aplicativos desktop de desenvolvimento em atividade. */
export function CodeIcon(props: IconProps): React.JSX.Element {
  return (
    <Icon {...props}>
      <path d="M8.7 6.3a1 1 0 0 1 0 1.4L4.4 12l4.3 4.3a1 1 0 1 1-1.4 1.4l-5-5a1 1 0 0 1 0-1.4l5-5a1 1 0 0 1 1.4 0zm6.6 0a1 1 0 0 1 1.4 0l5 5a1 1 0 0 1 0 1.4l-5 5a1 1 0 1 1-1.4-1.4l4.3-4.3-4.3-4.3a1 1 0 0 1 0-1.4zm-1.6-1.2a1 1 0 0 1 .7 1.2l-3.2 12a1 1 0 1 1-1.9-.5l3.2-12a1 1 0 0 1 1.2-.7z" />
    </Icon>
  )
}

/** Cilindro de banco de dados: queries SQL e alerta de N+1. */
export function DatabaseIcon(props: IconProps): React.JSX.Element {
  return (
    <Icon {...props}>
      <ellipse cx="12" cy="5.5" rx="8" ry="3" />
      <path d="M4 8.2v3.3c0 1.66 3.58 3 8 3s8-1.34 8-3V8.2c-1.76 1.2-4.7 1.8-8 1.8s-6.24-.6-8-1.8z" />
      <path d="M4 14.2v3.8c0 1.66 3.58 3 8 3s8-1.34 8-3v-3.8c-1.76 1.2-4.7 1.8-8 1.8s-6.24-.6-8-1.8z" />
    </Icon>
  )
}

/** Camadas empilhadas: renderização React. */
export function LayersIcon(props: IconProps): React.JSX.Element {
  return (
    <Icon {...props}>
      <path d="M12 2.5 2 7.5l10 5 10-5-10-5z" />
      <path d="M2 12l10 5 10-5-2.1-1.05L12 14.9 4.1 10.95 2 12z" />
      <path d="M2 16.5l10 5 10-5-2.1-1.05L12 19.4 4.1 15.45 2 16.5z" />
    </Icon>
  )
}

/** Moldura de corte: recortar a foto. */
export function CropIcon(props: IconProps): React.JSX.Element {
  return (
    <Icon {...props}>
      <path d="M6 2a1 1 0 0 1 2 0v14h14a1 1 0 1 1 0 2H7a1 1 0 0 1-1-1z" />
      <path d="M2 6h2.5v2H2a1 1 0 0 1 0-2zM9.5 6H17a1 1 0 0 1 1 1v7.5h-2V8H9.5zM16 19.5h2V22a1 1 0 1 1-2 0z" />
    </Icon>
  )
}

/** Volta com a seta para a direita: girar a foto 90°. */
export function RotateRightIcon(props: IconProps): React.JSX.Element {
  return (
    <Icon {...props}>
      <path d="M12 4a8.5 8.5 0 1 0 8.5 8.5h-2.4A6.1 6.1 0 1 1 12 6.4z" />
      <path d="M11.6 1.2 17 5.2l-5.4 4z" />
    </Icon>
  )
}

/** Duas metades com o eixo no meio: espelhar a foto. */
export function MirrorIcon(props: IconProps): React.JSX.Element {
  return (
    <Icon {...props}>
      <rect x="11.25" y="2" width="1.5" height="20" rx=".75" />
      <path d="M9.5 5.5v13H2.6a.8.8 0 0 1-.7-1.2z" />
      <path opacity=".5" d="M14.5 5.5v13h6.9a.8.8 0 0 0 .7-1.2z" />
    </Icon>
  )
}

/** "Aa": escrever por cima da foto. */
export function TextIcon(props: IconProps): React.JSX.Element {
  return (
    <Icon {...props}>
      <path
        fillRule="evenodd"
        d="M6.1 5h2.3l4.6 14h-2.3l-1.1-3.5H4.9L3.8 19H1.5zm-.5 8.4h3.3L7.25 8.2z"
      />
      <path
        fillRule="evenodd"
        d="M17.6 9c2.9 0 4.6 1.5 4.6 4.2V19h-2l-.1-1.2c-.7.9-1.8 1.4-3 1.4-2 0-3.3-1.2-3.3-2.9 0-1.9 1.5-3 4.2-3h2v-.2c0-1.4-.8-2.1-2.4-2.1-1 0-2 .3-2.9.9l-.8-1.7c1.1-.9 2.4-1.4 3.7-1.4zm2.4 6h-1.8c-1.4 0-2.1.4-2.1 1.2 0 .7.6 1.2 1.5 1.2 1.3 0 2.4-.9 2.4-2.1z"
      />
    </Icon>
  )
}
