# Apertar para falar: plano

**Objetivo:** em Configurações → Voz e áudio, escolher entre "Detecção de voz" (padrão) e
"Apertar para falar"; com o segundo, o microfone só transmite com a tecla segurada.
Decisão de arquitetura: [ADR 0110](../../adr/0110-apertar-para-falar-no-audio.md).

## Peças

| Peça | Onde | Faz |
|---|---|---|
| `inputHook.ts` | `main/keybinds/` | liga e desliga o hook nativo para mais de um dono (extraído de `globalKeybinds.ts`) |
| `talkMatcher.ts` | `main/keybinds/` | keydown/keyup/mouse do hook → "apertada" ou "solta", sem repetição |
| `pushToTalkHook.ts` | `main/keybinds/` | IPC: liga a tecla no hook e avisa a janela |
| `pushToTalkApi.ts` | `preload/` | `window.api.pushToTalk` |
| `pushToTalk.ts` | `call/lib/` | regras puras: preferências, quando o modo vale, detector |
| `pushToTalkStore.ts` | `call/store/` | modo, tecla e atraso (guardados neste aparelho) |
| `talkKeyStore.ts` | `call/store/` | da sessão: tecla apertada, hook valendo, testando nas configurações |
| `talkKeyWindow.ts` | `call/lib/` | a tecla com a janela em foco; perder o foco solta |
| `pushToTalkStart.ts` | `call/lib/` | junta janela e hook; só escuta em chamada ou nas configurações |
| `talkGate.ts` | `call/lib/` | o portão no áudio (GainNode), com o atraso ao soltar |
| `BindingCaptureButton.tsx` | `settings/components/` | campo de gravar atalho (extraído de `KeybindsSection.tsx`) |
| `VoiceDetectionSettings.tsx` | `call/components/` | bloco da sensibilidade (extraído de `VoiceSettings.tsx`) |
| `VoiceInputMode.tsx`, `PushToTalkSettings.tsx` | `call/components/` | escolha do modo e ajustes da tecla |
| `PushToTalkHint.tsx` | `call/components/` | aviso discreto na tela da chamada |

## Ordem

1. Estrutural: `inputHook.ts`, `BindingCaptureButton.tsx`, `VoiceDetectionSettings.tsx`.
2. Main: `talkMatcher` e `pushToTalkHook` (teste antes), preload.
3. Renderer: regras, stores, `talkKeyWindow`, `pushToTalkStart`, `talkGate`, ligação no
   `noiseSuppression.ts` (teste antes de cada um).
4. UI: configurações e aviso na chamada.
5. ADR, changelog, revisão, `affected-tests pr`.

## Testes obrigatórios

- repetição do keydown (hook e janela);
- soltar com atraso e apertar de novo durante o atraso;
- perder o foco com a tecla apertada;
- mudo no meio;
- trocar de modo no meio da chamada;
- sair da chamada com a tecla apertada.
