# 0146. Sons padrão da Salinha na mesa de áudio, na mesma tabela dos sons de servidor

- Status: aceito
- Data: 2026-12-27
- Complementa: [0013](0013-mesa-de-audio-por-servidor.md), [0058](0058-sons-de-outros-servidores-na-mesa.md)
- Segue o modelo de: [0124](0124-pacote-de-figurinhas-de-natal.md)

## Contexto

Servidor novo abre a mesa de áudio vazia, e quem não tem um arquivo à mão não ouve som nenhum. O dono pediu
sons que qualquer pessoa toca em qualquer servidor. Forças:

- os apps já instalados (desktop, web e Android) precisam ouvir o som sem atualizar;
- favoritar e definir atalho têm de funcionar como nos outros sons;
- tem de funcionar no servidor próprio de terceiros, sem passo manual;
- a regra de hoje só toca som do servidor da chamada, favorito ou de servidor de que a pessoa é membro.

## Opções consideradas

1. **Mesma tabela, sem servidor nem autor (escolhida).** O evento da chamada, a rota do arquivo, os favoritos e os
   atalhos continuam iguais. É o modelo do Discord: o mesmo objeto de som, com `guild_id` só no que é de servidor, e
   os padrão numa lista própria.
2. **Pôr os sons no servidor oficial.** Nada a programar, mas o som some para quem sair dele e não existe no servidor
   próprio de terceiros.
3. **Sons só no app, sem passar pelo servidor.** Quem ouve precisaria ter o mesmo arquivo: app antigo ficaria mudo.

## Decisão

- Migration 000308: `server_id` e `uploader_id` aceitam nulo, com um CHECK de que faltam os dois ou nenhum.
- `internal/soundboard/defaults.go`: catálogo com ids fixos e arquivos embutidos no binário (cerca de 1 MB).
  `SeedDefaults` roda no boot, acerta nome, emoji e duração e **apaga o que saiu do catálogo** (some dos favoritos
  junto). Diferente da figurinha, nenhuma mensagem aponta para um som, então tirar um som é apagar a linha e o arquivo.
- Nas respostas o som padrão vem com `server_id: "salinha"` e o favorito com `server_name: "Salinha"`.
- `GET /soundboard` traz os padrão como o primeiro grupo. A 0124 criou uma rota à parte; aqui o grupo a mais é seguro:
  o Android já instalado mostra a seção "Salinha" sozinho, e o desktop antigo ignora o grupo que não conhece.
- Toca em qualquer chamada de servidor. Mudo, intervalo mínimo e "Usar mesa de áudio" do canal valem igual.
- Ninguém edita nem apaga som padrão pelas rotas do servidor (404).
- Na mesa a seção vem logo depois do servidor da chamada, com a marca do app. Ao entrar na chamada o desktop passa a
  carregar todos os sons da pessoa, e não só os do servidor dela, para o atalho valer sem abrir a mesa.
- Volume nivelado antes de entrar no catálogo (-16 LUFS; grilo e toc-toc mais baixos), porque um som padrão alto demais
  incomodaria todo mundo.

## Consequências

- Boas: um som novo é um mp3 e uma linha no catálogo; a mesa nunca abre vazia.
- Ruins: o binário cresce cerca de 1 MB. Quem supõe que todo som tem servidor precisa tratar o nulo.
- O dono do servidor não proíbe os sons padrão em separado: só tirando o "Usar mesa de áudio", como na 0058.

## Fontes

- [Discord: Soundboard Resource](https://docs.discord.com/developers/resources/soundboard) (`guild_id` opcional no som e
  `GET /soundboard-default-sounds`).
