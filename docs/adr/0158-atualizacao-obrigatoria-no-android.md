# 0158. Atualização obrigatória no app Android

- Status: aceito
- Data: 2026-12-28
- Complementa: [0066](0066-atualizacao-obrigatoria-e-novidades.md), [0084](0084-atualizacao-do-app-android.md)

## Contexto

O desktop já tem versão obrigatória (ADR 0066). No Android, a versão nova é baixada ao abrir o app e oferecida com
"Agora não" quando ele já está aberto: ninguém é obrigado. O dono pediu para obrigar a atualização.

## Opções consideradas

1. **Reusar `GET /api/changelog/required`.** O número é o da versão do desktop (0.8.x); o APK conta por `versionCode` e
   é publicado à parte, na mão. Uma nota obrigatória do desktop bloquearia o celular sem haver APK para instalar.
2. **Versão mínima no `android.json` (escolhida).** O app já lê esse arquivo e ele sobe junto do APK, então a mínima
   nunca aponta para algo que não existe.
3. **Google Play In-App Updates.** Só para apps instalados pela Play Store.

## Decisão

- `android.json` ganha `minVersionCode` (opcional). Abaixo dela, o app mostra "Atualização obrigatória", sem X e sem
  "Agora não". Ao abrir o app o download já começa; com ele aberto, a pessoa toca em "Atualizar agora".
- `node scripts/publish-android.mjs --obrigatoria` sobe a mínima para a versão publicada. Sem a opção, continua valendo a
  mínima anterior: uma versão opcional não desobriga quem ainda não fez a obrigatória.
- Mínima maior que a versão publicada é ignorada, para ninguém ficar preso.
- O bloqueio espera a chamada acabar. Sem internet não há como conferir, então o app abre.
- `publish-android.mjs` recusa publicar um APK com assinatura diferente da do que está no ar (o Android não instalaria
  por cima), sem as notificações (`GOOGLE_SERVICES_JSON`) ou com versão que não seja mais nova.

## Consequências

- Só bloqueia quem já tem esta versão do app. As anteriores baixam a nova ao abrir e mostram o instalador, mas deixam
  continuar sem instalar.
- O Android sempre pede a confirmação da pessoa para instalar: não existe atualização silenciosa fora da loja.

## Fontes

- [Android: In-app updates](https://developer.android.com/guide/playcore/in-app-updates)
- [Android: assinatura do app e atualizações](https://developer.android.com/studio/publish/app-signing)
