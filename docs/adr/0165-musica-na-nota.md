# 0165. Música na nota: o app corta e comprime o trecho, o servidor só guarda

- Status: proposto
- Data: 2026-12-31
- Relacionado: [0002](0002-som-de-entrada.md), [0011](0011-perfis-salvos-midia-por-referencia.md),
  [0051](0051-perfil-por-servidor.md), [0083](0083-cenas-de-nivel-no-app-via-webview.md),
  [0132](0132-aviso-e-punicao-pela-denuncia.md), [0140](0140-copiar-perfil.md)

## Contexto

Issue #1039: pôr uma música na nota (o balão ao lado da foto), com um texto opcional. A pessoa tem um arquivo de
alguns megabytes e quer mostrar 30 segundos dele. As forças:

- A VPS tem pouca CPU, memória e disco: nada de receber o arquivo inteiro nem de converter áudio nela.
- Desktop, web e Android usam a mesma API, e o que um grava o outro toca.
- A nota já passa por perfis salvos, perfil por servidor, denúncia, limpeza pela moderação e exclusão da conta. A
  música tem de passar pelos mesmos caminhos, e o arquivo não pode sobrar nem sumir antes da hora.
- Som que toca sozinho num perfil incomoda e, numa call, atrapalha a conversa.

## Opções consideradas

**Onde cortar**

1. **No servidor, com ffmpeg.** Um código só, mas o arquivo inteiro sobe e cada envio gasta CPU e disco da VPS.
2. **`MediaRecorder` no navegador.** Pronto, mas grava em tempo real: 30 s de espera para salvar 30 s.
3. **WebCodecs no aparelho.** Comprime em menos de um segundo. Falta quem grave o arquivo: um WebM só com Opus são
   umas cem linhas, sem dependência.

**No Android**

1. **Módulo nativo (Media3 Transformer).** O caminho do sistema, mas é outra dependência e outro código para o mesmo
   resultado.
2. **A mesma rotina do desktop num WebView sem tela**, como as cenas de nível (ADR 0083). Sem dependência nova.

**Onde guardar**

1. **Tabela própria.** Outra consulta em cada cartão.
2. **Uma coluna `note_music` (JSONB)** ao lado de `status_text`, nas três tabelas que já guardam a nota.

## Decisão

- **O aparelho corta e comprime.** `cutSong` abre o arquivo com o Web Audio, separa o trecho e o comprime em Opus. Sem
  WebCodecs, manda WAV mono de 16 kHz: 30 s dão 960 KB e ainda cabem. O arquivo inteiro nunca sai do aparelho.
- **No Android**, `scripts/build-note-clip.mjs` empacota essa rotina numa página de uns 7 KB
  (`noteClipHtml.generated.ts`), e um teste acusa se ela ficar velha.
- **Limites:** de 1 a 30 s, 1 MB, nome de 1 a 80 caracteres. O servidor confere o tamanho e se é áudio; a duração é a que
  o app mediu, como nos sons do perfil, e quem toca corta no fim dela.
- **Rotas:** `POST` e `DELETE /users/me/note-music` e `/servers/:id/my-profile/note-music`, com o áudio no corpo. Só o app
  usa: ficam fora dos tokens da API pública, que só leem `note_music`.
- **Um trecho por nota.** Trocar apaga o anterior, a não ser que um perfil salvo ou uma denúncia ainda o use (ADR 0011).
- **No servidor, a nota vale inteira.** Com texto próprio (mesmo vazio), a música é a de lá; voltar à nota global leva as
  duas. Assim ninguém vê o texto de um servidor com a música do perfil global. Os arquivos saem pela caixa de saída do
  ADR 0051, agora também quando a música é trocada.
- **Limpar a nota** (moderação e painel do time) tira a música junto, e a denúncia guarda a música no retrato.
- **Copiar perfil** não leva a música, como já não leva o texto da nota (ADR 0140).
- **Só toca no clique**, uma por vez, e para quando o perfil fecha. No desktop sai pela mesma saída das vozes e da mesa
  de áudio, com o dispositivo e o volume de Configurações → Voz: numa call, vaza tanto quanto os outros sons do app.

## Consequências

- Abrir uma música usa memória do aparelho: o som aberto tem uns 23 MB por minuto. Por isso o limite de 15 min e 50 MB no
  computador, de 10 min e 25 MB no Android, e metade das amostras acima de 5 min.
- Mudar o nome da música pede escolher o arquivo de novo.
- O WebM sai sem o índice de busca (Cues): dá para tocar do começo, não para pular. O cartão só toca do começo.
- Safari antigo pode não tocar WebM com Opus; o app avisa que não deu.
- **Direitos autorais:** é um trecho curto, enviado pela própria pessoa. Não há detecção automática: a denúncia de perfil
  e a limpeza da nota são o caminho para tirar. A interface não promete nada sobre isso. Se vier um pedido formal, a
  regra precisa de decisão humana.
- O texto da página de privacidade não foi mudado: precisa de revisão humana.

## Fontes

- [WebCodecs: AudioEncoder](https://developer.mozilla.org/en-US/docs/Web/API/AudioEncoder)
- [WebM Container Guidelines](https://www.webmproject.org/docs/container/)
- [RFC 7845: Ogg Encapsulation for the Opus Audio Codec](https://www.rfc-editor.org/rfc/rfc7845) (o cabeçalho OpusHead)
- [Media3 Transformer](https://developer.android.com/media/media3/transformer)
