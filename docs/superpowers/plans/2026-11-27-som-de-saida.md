# Plano: som de saída (issue #632)

Espelho do som de entrada (ADR 0002). Decisão em
[ADR 0075](../../adr/0075-som-de-saida.md).

## Estrutural (commits próprios, nenhum comportamento muda)

1. Backend: o som de entrada vira um "som do perfil" por tipo (`user/profile_sound.go`,
   `user/profile_sound_handler.go`, `SoundKind` com pasta, rota e URL). Os
   setters de mídia saem de `user/repository.go` para `user/repository_media.go`
   (o arquivo estava a 3 linhas do limite de 400). Testes do som de entrada verdes.
2. Frontend: `call/lib/entranceSound*` → `call/lib/profileSound*` e
   `profile/{api,lib,store,components}/*EntranceSound*` → `*ProfileSound*`, tudo
   com `kind` (só `'entrance'` por enquanto). Mesmos textos, mesmos testes.

## Comportamento (TDD: teste falhando primeiro)

3. Migration `000222_user_exit_sound` (`users.exit_sound_url`), `User.ExitSoundURL`,
   `scanUser`, `SetExitSound` (repo e service).
4. `ExitSound` (`exit-sounds`, `POST/DELETE /users/me/exit-sound`,
   `GET /exit-sounds/:id`), wire, body limit, exclusão de conta (`KindExit`).
5. `call.UserInfo.ExitSoundURL`: o `call:left` já leva o `UserInfo` de quem saiu
   (todos os caminhos passam por `Service.Leave`).
6. Cliente: `kind 'exit'` (`exit_sound_url`, `/api/exit-sounds/`), ouvinte do
   `call:left` no `profileSoundListener` (padrão `userLeave`), o `callStore`
   perde o `playSound('userLeave')`; `endCall` toca o meu som de saída em canal
   (`playOwnLeaveSound`; DM segue no "leave").
7. UI: bloco "Som de saída" em Configurações → Perfis (perfil global), modal com
   o mesmo `ProfileSoundSettings`.
8. ADR 0075 + README, `affected-tests pr`, CRAP depois, revisão.
