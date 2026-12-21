# 0110. Fazer o apertar para falar no áudio, com a tecla vinda da janela e do hook

- Status: aceito
- Data: 2026-12-21

## Contexto

O Discord deixa escolher entre a detecção de voz e o apertar para falar. A Salinha só tinha
a detecção. Forças:

- a tecla vale com o jogo na frente, sem ser tirada dele, e o **soltar** importa tanto
  quanto o apertar;
- o microfone nunca pode ficar aberto por engano (keyup perdido, foco perdido, fim da
  chamada);
- cada toque não pode virar mudo na tela dos outros nem tráfego de sinalização;
- AFK, XP por fala, anel verde e overlay dependem da fala medida no aparelho e têm que
  continuar certos;
- o `callStore` não ganha campo.

## Opções consideradas: onde cortar

1. **Mute do LiveKit a cada toque**: o SDK avisa o servidor e a sala (o ícone de mudo pisca
   para todos) e o abrir espera a ida e volta. Também disputa com o mudo manual: o
   BigBlueButton teve o microfone aberto depois de um toque curto porque o "mudo" chegou
   antes de o "desmudo" ser confirmado.
2. **`track.enabled`**: sem sinalização, mas a faixa publicada é uma cópia da do store e o
   mudo manual já usa essa chave; seriam dois donos do mesmo interruptor. Corta seco e o
   atraso ao soltar dependeria de um timer da página.
3. **Um ganho no grafo do microfone** (escolhida): o microfone já passa por um
   `AudioContext`. Abre em poucos milissegundos, sem estalo, e o atraso é marcado no relógio
   do áudio.

## Opções consideradas: a tecla em segundo plano

1. **`globalShortcut`**: não avisa quando a tecla solta, e a tira do jogo. Não serve.
2. **O hook nativo que já existe** (`uiohook-napi`, [ADR 0076](0076-atalhos-qualquer-tecla.md))
   (escolhida): entrega apertar e soltar, sem engolir. O módulo passou a ter mais de um dono
   (`main/keybinds/inputHook.ts`): os atalhos e o apertar para falar.

## Decisão

**Portão** (`call/lib/talkGate.ts`): um `GainNode` depois do voice mod e **antes** da detecção
de fala. Com a tecla solta a detecção mede silêncio, então o anel, o `call:speaking` (AFK e
XP), o overlay e o "quem fala" do LiveKit nos outros (que baixa a música) acompanham sem
mudança. O mudo manual continua onde estava (faixa e publicação) e vence. No modo, o portão
da sensibilidade fica desligado (quem abre é a tecla) e o detector usa pelo menos a
sensibilidade padrão: o ajuste some da tela, e um valor baixo de antes deixaria sem anel, e
AFK, quem está falando. O microfone nasce com o portão; só o teste do microfone e o medidor
pedem para abrir sem ele.

**Sem AudioContext** (`trackGate.ts`): quando o RNNoise ou o próprio `AudioContext` falham, ou o
`resume()` não responde em 2 s (computador sem saída de áudio), a chamada usa o microfone cru.
Ninguém deixa de entrar por causa do portão. O corte vai para a faixa e para as cópias dela
(a sala recebe uma cópia): a propriedade `enabled` da faixa passa a guardar o que o mudo
pediu, e o navegador recebe "mudo liberado **e** portão aberto". Assim o store e o LiveKit
continuam escrevendo em `enabled` sem saber do portão, e nem o desmudo do SDK abre o
microfone com a tecla solta. É a opção 2 sem a disputa pelo interruptor, usada só aqui porque o
corte é seco e o atraso ao soltar depende de um timer da página. Na detecção de voz o portão
fica aberto; trocar para apertar para falar no meio da chamada fecha na hora.

**Tecla** (`pushToTalkStart.ts`): a janela em foco e o hook somam. Apertada em qualquer um
abre; soltar em qualquer um fecha; perder o foco só desfaz o lado da janela. Só há escuta em
chamada ou com a tela de configurações aberta, então o hook fica desligado no resto do
tempo. Diferente dos atalhos, modificador a mais não atrapalha (falar correndo com o Shift).
Tecla que escreve não abre com o foco num campo de texto da Salinha (regra do ADR 0076).

**Sem tecla escolhida** o modo não vale: segue a detecção de voz, com aviso nas
configurações e na chamada.

**Wayland**: o hook não liga. Ele só veria as janelas do XWayland, e a tecla apertada numa e
solta fora dela deixaria o microfone aberto. A tela diz que a tecla só vale com o app na
frente.

A preferência fica no aparelho (`localStorage`): o teclado muda de um computador para outro.

## Consequências e limites

- Com a tela bloqueada ou o PC suspenso, o main solta a tecla. Se o Ctrl+Alt+Del ou uma janela
  de administrador engolir o keyup, o microfone fica aberto até a tecla ser apertada e solta
  de novo; a tela da chamada mostra "Microfone aberto".
- No Mac o navegador não entrega o keyup de uma tecla solta com o Cmd apertado: soltar o Cmd
  fecha o microfone. Sem a permissão de Acessibilidade, o app tenta o hook uma vez só por
  abertura, para o sistema não pedir a cada chamada.
- Tab não pode ser a tecla (prenderia a navegação pelo teclado), nem o Caps Lock no Mac. Com
  Espaço, os botões da janela só respondem ao Enter durante a chamada.
- Com o foco dentro de uma atividade aberta na página (iframe), o navegador não vê a tecla.
- Modificador sozinho (só Ctrl) e botões esquerdo e direito do mouse não servem de tecla:
  limite da captura de atalhos.
- O conflito com um atalho do app é avisado ao gravar a tecla de falar, mas não ao mudar o
  atalho depois, nem com os sons da mesa ou o overlay.
- No Android não há tecla: fica a detecção de voz.

## Fontes

- Discord, modos de entrada e atraso ao soltar:
  https://support.discord.com/hc/en-us/articles/211376518-Voice-Input-Modes-101-Push-to-Talk-Voice-Activated
- Mumble, apertar para falar e tempo de espera ao soltar:
  https://www.mumble.info/documentation/user/audio-settings/
- LiveKit, mudo como evento avisado ao servidor:
  https://docs.livekit.io/reference/internals/client-protocol/
- BigBlueButton, toque curto que deixa o microfone aberto:
  https://github.com/bigbluebutton/bigbluebutton/issues/26167
- W3C Web Audio, `AudioParam` no relógio do áudio: https://www.w3.org/TR/webaudio/#AudioParam
- Electron, `globalShortcut`: https://www.electronjs.org/docs/latest/api/global-shortcut
