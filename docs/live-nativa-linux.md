# Live nativa no Linux: o que falta

No Windows a live sai pelo motor nativo até 4K60 ([ADR 0135](adr/0135-live-nativa-no-windows.md)). No Linux o motor é o
do [ADR 0031](adr/0031-live-pelo-helper-rust.md), de antes desse trabalho. Este documento é o ponto de partida para levar
o Linux ao mesmo nível, **trabalhando num computador com Linux**.

Tudo aqui saiu da leitura do código e do SDK em 25/12/2026. Nada foi compilado nem medido no Linux: confira antes de
confiar, e meça antes e depois de cada mudança.

## Onde está cada coisa

| | Linux | Windows |
|---|---|---|
| Código | `native/concord-live/src/{session,capture}.rs` | `native/concord-live/src/win/` |
| Em comum | `protocol.rs`, `stats.rs`, `layers.rs`, `size.rs`, `stdin.rs` | os mesmos |
| SDK do LiveKit | `livekit` 0.10.0 | `livekit` 0.15.0 com `patches/windows` |
| Compilar | `scripts/build-linux.sh` (Docker) | `construir-windows.mjs` |
| Quem escolhe a fonte | seletor do sistema (portal), aberto pelo helper | modal do app |

## 1. Trocar a qualidade no ar (o defeito conhecido)

O comando `quality` muda só a captura (tamanho e ritmo). A banda e o fps declarados ao publicar ficam os do começo da
live. Uma live que começa em 30 fps e sobe para 60, ou de 720p para 1080p, segue com o limite antigo.

### O que o SDK permite

- O WebRTC aceita a troca no ar: `RtpSender::parameters()` e `set_parameters()` são públicos no `libwebrtc` 0.3.55, e o
  próprio SDK os usa no dynacast (`local_video_track.rs`, `apply_publishing_layers`).
- Falta chegar ao `RtpSender`: `LocalVideoTrack::transceiver()` é `pub(crate)`. O único caminho público é
  `Room::publisher_senders()`, atrás da feature `__lk-e2e-test`, feita para os testes do SDK. Pela leitura, ela só
  acrescenta métodos e ganchos de falha que ficam desligados.

### Opções

1. **Preferida**: ligar `__lk-e2e-test` só no alvo Linux e travar a versão (`=0.10.0`). Sem patch, e o
   `cargo test --release` do CI segue igual. Confira no `Cargo.lock` se ela puxa dependência nova (`rand`).
2. Patch pequeno no `livekit` 0.10, como o do Windows. O `build-release.sh` já aplica um no `webrtc-sys`, mas o
   `cargo test` do job `linux` roda sem os patches e teria de mudar junto.
3. Republicar a faixa. Quem assiste perde a imagem por um instante. Só se as duas primeiras falharem.

### Cuidados

- **60 fps sempre declarados** (`protocol::MAX_FPS`), ao publicar e ao trocar. O WebRTC monta o limitador de fps de cada
  camada uma vez só, ao abrir o encoder: a live que começa em 30 nunca chega a 60. Quem dá o ritmo é a captura.
- **Só a camada principal** muda. Com a camada extra os `rid` são `h` (principal) e `q` (720p30); sem ela, só `q`.
- **Reconexão completa**: o SDK republica com as opções do começo, e no 0.10 não dá para mudá-las de fora. Reaplique a
  qualidade atual em `RoomEvent::Reconnected`.
- `set_parameters` só vale para o último `parameters()` lido, e o dynacast faz o mesmo em outra thread. Se recusar, leia
  de novo e repita.
- `first_frame` descarta um `quality` que chegue antes de publicar, contando que o app mande de novo. Confira.

## 2. O que o Windows já resolveu e pode valer aqui

Em ordem de chance de aparecer. Cada item é uma pergunta a responder com medição, não um defeito confirmado.

- **Live no ar sem imagem depois de duas quedas de rede seguidas**: ao reconectar, o SDK desiste das faixas e segue
  conectado. No Windows, `OnAir` (`win/room.rs`) encerra com `disconnected`, e o app recomeça. Veja se o 0.10 faz igual.
- **Ligar sozinho em AMD e Intel**: hoje só com placa NVIDIA (`liveCapabilities.ts`, `nvidiaOnly`), e não há mais chave
  para ligar à mão. No Windows vale sempre o motor. Meça contra o Chromium numa AMD e numa Intel antes de abrir.
- **`removed` separado de `disconnected`**: quem foi tirado da sala não volta sozinho (`on_room`, em `win/room.rs`).
- **Processador**: a captura do Linux converte e reduz cada quadro no processador (`capture.rs`), o que em 4K60 custa
  caro. É o maior obstáculo para passar de 1440p60, o teto atual do app no Linux.
- **Sem encoder na placa**: o Linux cai no OpenH264, e com a fonte marcada como tela (`NativeVideoSource::new(_, true)`).
  No Windows isso levou 56 ms por quadro em 1080p, e o VP9 fora do modo de tela saiu bem melhor.
- **AV1 e H.265**: exigem o codec reserva em H.264, que o SDK 0.10 não publica (o Windows usa um patch no 0.15).
- **Som da tela**: ainda não vai junto. O caminho está no ADR 0031.

## Como medir

A bancada do Windows (`scripts/bancada-live/`) usa uma janela própria do Windows. No Linux:

- `scripts/e2e-native-live.mjs` faz uma live de verdade no app pelo motor nativo. Exige Hyprland e ainda não troca a
  qualidade no meio: acrescente essa etapa para provar o item 1.
- Os eventos `stats` do helper trazem `framesPerSecond`, banda e tamanho por camada.
- É preciso alguém assistindo: sem espectador, o dynacast pausa as camadas.
- Reproduza primeiro: comece em 30 fps, suba para 60 e veja o fps e a banda não saírem do lugar.

Pronto é: qualquer troca de resolução ou fps chega a quem assiste em segundos, com a banda do degrau novo, e continua
valendo depois de uma reconexão.
