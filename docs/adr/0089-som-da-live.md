# 0089. Som da live no perfil, no mesmo caminho dos sons de entrada e saída

- Status: aceito
- Data: 2026-12-07

## Contexto

Issue #730 (proposta da comunidade): escolher o som que toca quando uma
transmissão começa. Decisão do produto: **quem abre a live** escolhe no perfil
um áudio próprio, e todos da call ouvem esse áudio no lugar do "Live começou"
(`liveStart`). Quem ouve continua mandando: se trocou ou desligou o "Live
começou" nos sons do app (ADR 0035), vale a escolha dele.

Forças:

- O som de entrada (ADR 0002) e o de saída (ADR 0077) já têm o caminho pronto:
  coluna em `users`, `SoundKind`, `media.SaveAudio`, limites de 5 s e 2 MB, URL
  com UUID servida sem token, `bodylimit`, exclusão de conta, e no cliente o
  `ProfileSoundKind`, o store, o modal e a prévia do perfil.
- O `call:screen` (`active: true`) já leva o `UserInfo` de quem abriu a live:
  a URL do som chega de graça, como no `call:joined`/`call:left`.
- O `liveStart` hoje é decidido pelo `screenSounds` (compara `screenSharers`
  antes/depois, só toca o que veio de um evento do WS, com intervalo mínimo).
  Tocar o som da live num segundo ouvinte do WS tocaria os dois sons.
- Restrições do repo: nada de campo em `callStore`, nada de método em
  `call/service.go`, CRAP ≤ 15.

## Opções consideradas

1. **Escolher o som da live nas configurações de sons de quem ouve** (o "Live
   começou" já é trocável, ADR 0035). Já existe, mas não é o pedido: a issue e
   o produto querem que o som seja de quem transmite.
2. **Tratar o `call:screen` no ouvinte dos sons do perfil** (`profileSoundListener`).
   Reaproveita tudo, mas o `screenSounds` continuaria tocando o `liveStart`
   junto, e o intervalo mínimo e a regra "carga do estado não toca" ficariam em
   dois lugares.
3. **Terceiro tipo de som do perfil (`live`) e o `screenSounds` escolhe o que
   tocar no `liveStart`**: o portão dos sons da live passa a repassar o evento
   do WS que liberou o som; no `liveStart`, `call/lib/liveStartSound.ts` lê
   quem abriu no `call:screen` e toca o som dele pelas mesmas regras dos sons
   do perfil.

## Decisão

Opção 3. Backend: migration `000240_user_live_sound`, `LiveSound`
(`uploads/profile/live-sounds`, `POST/DELETE /users/me/live-sound`,
`GET /live-sounds/:id`), o mesmo `SoundHandler`, os mesmos limites, teto no
`bodylimit`, arquivo apagado na exclusão de conta (`accountdeletion.KindLive`)
e `live_sound_url` no `UserInfo` da call.

Cliente: `ProfileSoundKind` ganha `'live'` (sem evento próprio no ouvinte do
perfil). No `liveStart`, toca o padrão quando:

- quem ouve tem escolha própria para o "Live começou" (um pacote, áudio
  próprio ou "Sem som") ou o volume dos sons do app no zero
  (`appsounds/lib/choice.hasOwnChoice`); o `playSound('liveStart')` aplica a
  escolha dele. Só o pacote global não conta: ele troca todos os sons, como
  no som de entrada;
- quem abriu não tem som da live, está silenciado por mim, a mesa de áudio
  está no zero, estou ensurdecido, o arquivo falha, ou a live não veio de um
  `call:screen` (sem saber quem abriu).

A escolha fica em Configurações → Perfis, no bloco "Som da live", ao lado dos
sons de entrada e saída (mesmo modal, prévia e "Voltar ao padrão").

## Consequências

- Quem abre a live não ouve o próprio som (como hoje: a própria live não toca
  "Live começou"). Tocar para quem transmite pediria mexer no `callStore`.
- Duas lives abertas no mesmo segundo tocam um som só (o intervalo do portão),
  o de quem chegou primeiro no evento.
- Como os outros sons do perfil, vale em todos os servidores e fica fora dos
  perfis salvos e do perfil por servidor.
- App Android (`mobile/`): só toca os sons sintetizados padrão (nem os de
  entrada e saída personalizados); o som da live fica para quando ele ganhar
  os sons do perfil.
- Pendência: `site/privacidade.html` não cita os sons de saída e da live
  entre os dados do perfil; o texto legal precisa de revisão humana.

## Fontes

- ADR 0002 (som de entrada), ADR 0077 (som de saída), ADR 0035 (sons do app
  personalizados e `platform/media/audio.go`).
- Issue #730.
