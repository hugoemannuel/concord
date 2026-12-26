# 0136. Observabilidade do motor da live: por que caiu, onde perdeu quadros e com qual codificador

- Status: aceito
- Data: 2026-12-26
- Complementa: [0135](0135-live-nativa-no-windows.md) (o motor), [0074](0074-sinais-novos-de-midia.md) e
  [0032](0032-sinais-de-qualidade-das-lives-e-calls.md) (mesmo padrão: pergunta → sinal → ação),
  [0071](0071-alertas-em-canais-do-servidor-dos-devs.md) (alertas)

## Contexto

Na 0.8.0 a live do Windows deixou de sair do Chromium e passou para o `concord-live.exe`. A telemetria era a do
Chromium, e a troca abriu buracos. Conferido no código, do Rust à tabela:

- **Nunca foi gravado**: que o motor caiu **no meio** da live e por quê; por que uma live nem tentou o motor; que
  codificador a placa recusou; tempo e perda de cada etapa; a banda pedida ao codificador; a passagem para o modo rápido.
- **Perdeu-se na troca** (o Chromium mandava, o motor não): `transport`, `rtt_ms` e `jitter_ms`; no `codec_escolhido`,
  o codec que a pessoa pediu.
- **Mudou de significado**: `capture_fps` (no motor, os quadros entregues ao WebRTC, já no ritmo escolhido e com as
  repetições da tela parada), `start_ms` (no Windows, conta a abertura do helper) e `codec_ms` (o do WebRTC inclui a
  espera antes do codificador).
- **Distorcia o painel**: a live que o Chromium assume é a **mesma** sessão. Uma live que ficou 5 s no motor e uma hora
  no Chromium contava inteira como "nativo".

## Opções consideradas

1. **Log do helper enviado ao servidor.** Diz tudo, mas é texto livre (caminhos, nomes), volume alto e não dá para
   somar. Contra a 0029.
2. **Tabela própria do motor**, com uma linha por live. Separa bem, mas repete sessão, versão, placa e horário, e não
   cruza com fps e banda do mesmo instante.
3. **Colunas nulas na amostra de 20 s e poucos eventos** (escolhida). É o que a 0032 e a 0074 fizeram: mesma leitura,
   mesmo envio, mesma retenção, e o motor de cada **amostra** resolve a live que trocou no meio.

## Decisão

| Pergunta | Sinal | Ação que ele habilita |
|---|---|---|
| Esta amostra saiu por qual motor? | `engine` (`nativo`, `chromium`) | separar o motor novo do antigo, inclusive dentro da mesma live |
| Caiu para o Chromium quando e por quê? | evento `motor_caiu`: `no ar · encoder_failed · 40 s · <erro do driver>` | muitas quedas numa placa → tirar o codificador dela; numa versão → reverter |
| Por que nem tentou o motor? | evento `motor_nao_usado`: `falhou antes`, `consulta demorou`, `helper não respondeu`, `sem helper`, `windows antigo` (e, em versões antigas do app, `borda amarela`, `vp8`, `desligado`) | `falhou antes` alto → deixar tentar de novo; `consulta demorou` → prazo maior |
| A sala caiu e a live recomeçou? | evento `motor_recomecou` | rede ou servidor, não o motor |
| Qual codificador e placa? | `encoder`, `encoder_gpu` | comparar NVENC × Media Foundation, placa a placa |
| O que a placa recusou? | evento `encoder_recusado`: `NVENC H.264 1920x1080@60 · <motivo>` | lista de placas e limites conhecidos |
| O fps não bate: jogo, captura ou codificador? | `source_fps` (o que a tela entregou), `drop_capture`, `drop_encode` | fonte lenta não é defeito; perda na captura → mais texturas; no codificador → preset ou tamanho menor |
| Quanto custa cada etapa? | `capture_ms`, `convert_ms`, `codec_ms` | achar a etapa que cresceu numa versão |
| Pediu e não enviou? | `target_kbps` × `bitrate_kbps` | muito abaixo com imagem em movimento → controle de banda do codificador |
| A placa não acompanhou? | evento `encoder_rapido` | placa que vive no modo rápido → degrau menor por padrão |

**Como**

- **Rust** (`win/meter.rs`): contadores atômicos que só somam, um por etapa. O tempo do codificador é o do quadro que
  entrou até o mesmo quadro sair. O helper manda os totais junto das estatísticas que já mandava a cada 2 s.
- **App**: a diferença entre duas leituras de 20 s vira a amostra (`telemetryEngine.ts`). Trocou de motor ou o helper
  recomeçou, a leitura vira base, sem diferença inventada. Os eventos ficam em `liveEngineLog.ts`, fora dos god stores,
  e vão na sessão da live. Se em 60 s ela não existir (não saiu nem pelo Chromium), vão na da voz.
- **Banco**: migration 000301, nove colunas nulas em `live_samples`. Nenhuma tabela nova.
- **Painel**: `GET /api/obs/engine` e a aba "Motor da live". Só o app no Windows, onde os dois motores existem.
  Versões antigas, sem `engine`, usam o `codec_escolhido`.
- **Alertas**: três regras em `#qualidade`, só aviso (limites abaixo).

**De quem é a culpa do fps** (`engineGapSQL`, nesta ordem): dentro de 80% do escolhido = ok; menos de 5 quadros novos/s
ou menos de 1 000 bytes por quadro = **tela parada**; 5% ou mais dos quadros perdidos numa etapa = **captura** ou
**codificador**; banda ou degrau baixado = **rede**; fonte abaixo de 80% = **jogo ou vídeo lento**. Tela parada e fonte
lenta não entram no "fps entregue ÷ escolhido".

**Limites dos alertas.** Vêm do tamanho real do público. Medido na produção, quem transmite pelo app no Windows, de 22 a
26/12/2026:

| Janela | Pessoas ao vivo (média) | Máximo |
|---|---|---|
| 15 min | 1,2 (3 ou mais em só 16% do tempo) | 7 |
| 2 h | 2,8 | 11 |
| 24 h | 16,3 | 30 |

Pedir 3 pessoas em 15 min, como nas regras da voz, quase nunca dispararia: em 14 dias, 5 pessoas tiveram `live_falhou` e
nunca mais de uma na mesma janela de 15 min.

- Contam **pessoas**, nunca lives. A exceção é a pessoa travada, abaixo.
- `live_start_failures`: **2 pessoas em 24 h**, o que já é raro com 5 em 14 dias, **ou a mesma pessoa 5 vezes em 1 h**. Em
  24/12 uma pessoa falhou 18 vezes seguidas (`seletor · NotReadableError`) e nenhuma regra avisaria. A mensagem diz qual
  dos dois casos foi. Não contam a falha que o Chromium assumiu, porque a live começou, nem a desistência: cancelar o
  seletor não gera evento, parar no meio da publicação deixou de gerar, e `seletor · AbortError` é quase sempre a janela
  que a pessoa fechou.
- `live_engine`: **3 pessoas em 24 h**, **10%** de quem usou o motor **e** o **dobro** dos 7 dias anteriores a essas 24 h.
  Uma placa ruim dá 1 ou 2 pessoas; 3 de 16 é quase uma em cada cinco. Os 10% só pesam com mais de 30 pessoas no dia. Na
  semana, cada pessoa conta uma vez **por dia**: em 7 dias ela tem 7 vezes mais chance de cair, e sem isso o normal
  pareceria tão alto que a regra não dispararia. Com menos de 10 nessa conta (menos que um dia comum) a semana não diz o
  que é normal. Queda por conexão ou token fica fora. Este é o único limite ainda sem histórico: o motor é novo.
- `live_slow`: mediana abaixo de **45%** do escolhido, em 6 leituras (2 min) ou mais, para **2 pessoas em 2 h** e 25% das
  medidas, por 10 min. Uma pessoa só é o PC dela. Os 25% só pesam com mais de 8 pessoas em 2 h. É 45% e não 50% porque
  60 → 30 fps é o controle de qualidade trabalhando. Só entra a leitura em que a fonte entregou o ritmo escolhido e
  alguém assistia.
- **Janela de 24 h sem ficar presa**: a conta segue acima do limite horas depois de o problema acabar. Por isso as duas
  regras de 24 h pedem também um **caso novo nas últimas 6 h**, o intervalo do lembrete: sem caso desde a última mensagem
  o incidente normaliza em vez de lembrar. Exigir gente **nova** foi descartado: com 16 pessoas por dia, o alerta diria
  "normalizou" enquanto as mesmas três seguissem caindo. Uma espera menor que 6 h abriria e fecharia o mesmo incidente
  várias vezes, porque nesse público passam horas entre um caso e outro.
- Nenhum é crítico (não toca o celular): a live segue pelo Chromium, e servidor fora do ar já é crítico em outra regra.

**Fora**

- Tempo na placa por etapa (consultas de tempo do Direct3D): custam sincronização com a placa, e a soma já aparece no
  tempo do codificador.
- Contadores do motor no Linux: lá o codificador é o do LiveKit, sem ponto nosso para contar. Fica nulo.
- Distribuição (p95) do tempo por quadro: a média de 20 s já aponta a etapa.

## Consequências

- Custo: uma soma atômica por etapa e quadro, e um objeto a mais por linha que já existia a cada 2 s. Nenhuma leitura
  nova da placa.
- Na RTX 3070, o tempo do codificador foi contado nas duas APIs (NVENC e Media Foundation), com os 60 quadros
  devolvidos. AMD, Intel e Qualcomm não foram medidas.
- `codec_ms` do motor nativo muda de significado a partir desta versão: é só o tempo dentro do codificador. O do
  Chromium segue o do WebRTC. Compare a **tendência** de cada um, não um contra o outro com décimos.
- `convert_ms` é o tempo para mandar a placa converter; a espera dela aparece em `codec_ms`.
- Privacidade: igual à 0029. O texto do driver só vai em falha de codificador ou de captura, com 60 caracteres. O erro de
  conexão nunca vai: pode conter o endereço com o token. Nada de título de janela nem de programa.

## Fontes

- W3C, WebRTC Statistics (`targetBitrate`, `encoderImplementation`, `totalEncodeTime`, `jitter`):
  https://www.w3.org/TR/webrtc-stats/
- Código conferido: `native/concord-live/src/win/`, `frontend/src/renderer/src/features/call/lib/nativeLive*.ts` e
  `backend/internal/liveobs/`.
