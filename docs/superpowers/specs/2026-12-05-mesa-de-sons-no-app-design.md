# Mesa de sons na chamada do app

- Data: 2026-12-05
- Paridade com o desktop (`frontend/src/renderer/src/features/call/`: `soundboardStore`,
  `SoundboardSoundsPanel`, `soundboardPlayer`).

## Por quê

Hoje quem está no celular não escuta os sons que os outros tocam na chamada, e nem consegue
tocar. O som da mesa não vai pelo áudio do LiveKit: quem toca manda `call:soundboard` pelo
WebSocket, o backend repassa `call:soundboard` para todos da chamada e cada aparelho baixa e
toca o arquivo. O app ignora esse evento.

## O que o dono pediu

- Só **escutar e tocar**. Enviar, editar e apagar sons fica no desktop.
- Abordagem escolhida (A + 1, abaixo).

## Objetivos

1. **Escutar:** ao receber `call:soundboard` da minha chamada, tocar o som. Não toca se eu
   estiver ensurdecido, se silenciei quem tocou (`userAudioStore`) ou se o volume da mesa é 0.
2. **Ver quem toca:** selo com o emoji (ou nota musical) no quadro de quem tocou, enquanto o
   som dura (`duration_ms` limitado entre 0,5 s e 16 s, + 350 ms, como no desktop).
3. **Tocar:** botão de nota musical na barra da chamada **só em chamada de canal** (DM não tem
   mesa; o backend recusa). Abre uma gaveta (`ModalSheet`) com:
   - busca por nome;
   - seção **Favoritos** (os mesmos do desktop: `GET /users/me/soundboard-favorites`, `PUT`/`DELETE .../:soundId`, que devolvem a lista nova; um favorito pode ser de outro servidor e traz `server_name`);
   - uma seção por servidor meu (`GET /soundboard`, que devolve os sons agrupados por servidor), a
     do servidor da chamada primeiro; um som favorito não se repete na seção do servidor (como
     `soundboardLayout` do desktop, que dá para portar por cópia adaptada);
   - cada som é um botão com emoji e nome; segurar o botão favorita/desfavorita;
   - controle de volume da mesa.
4. Tocar com o microfone no mudo ou ensurdecido: toast "Desative o mudo para tocar áudios na
   chamada." (mesmo texto do desktop) e não envia.

- Busca sem diferenciar acento e maiúscula (como `normalizeSearch` do desktop).

## Fora do escopo

- Enviar, editar e apagar som; atalhos de teclado; tocar fora de chamada (prévia).
- Visitante (servidor da chamada que não é meu): só vê os favoritos e os servidores dele.

## Anti-objetivos

- Uma falha de áudio derrubar ou travar a chamada (tocar nunca lança).
- Sons tocando depois de sair da chamada (sair para todos os tocadores e limpa os selos).
- Carregar a lista de sons a cada abertura da gaveta sem necessidade (guarda o que já veio;
  recarrega ao abrir, mostrando o que já tinha).

## Abordagens

- **Onde abre — A (escolhida):** botão na barra de controles + gaveta de baixo. B: aba na tela
  da chamada trocando a grade de pessoas; esconde quem fala e exige abas novas.
- **Como toca — 1 (escolhida):** `expo-audio` (já no app) toca direto de
  `/soundboard/:id/file?token=<media token>`; um tocador por som, descartado ao terminar, então
  sons de pessoas diferentes se sobrepõem. 2: baixar para o cache antes; atrasa a primeira vez e
  exige limpeza, ganho pequeno para sons curtos.

Sem dependência nova, sem mudança no backend.

## Como fica

- Pasta nova `mobile/src/features/soundboard/` (`api/`, `lib/`, `store/`, `components/`), com store
  própria: nada entra nas stores da chamada.
- Evento recebido: `call:soundboard` entra pelo mesmo caminho dos outros eventos de chamada, mas
  tratado pela feature nova (não cresce o `callEvents.ts` além de repassar, se precisar).
- Tocar: envia `call:soundboard` `{ call_id, sound_id }` pelo WebSocket do app.
- Volume da mesa salvo no aparelho (`expo-secure-store`, como `voiceControlsStore`); padrão 0,8.
- Ao sair da chamada (fase volta a `idle`): para todos os sons e limpa os selos.
- `soundboard:created/updated/deleted` atualizam a lista se ela já estiver carregada (barato e
  evita som apagado na grade).

## Decidido por mim (o dono pode mudar)

- Barra da chamada: hoje cabem 6 botões em 360 dp; com câmera ligada e mesa ficam 7. Com 7, os
  botões passam de 48 para 44 dp (ainda o alvo mínimo de toque) e o espaço entre eles diminui.
- Favoritar segurando o som (no desktop é uma estrela ao passar o mouse).
- A grade tem 3 sons por linha no celular e mais em telas largas.

## Textos (precisam de aprovação)

- Botão da barra (leitor de tela): "Mesa de sons"
- Título da gaveta: "Mesa de sons"; busca: "Buscar som"; seção "Favoritos"
- Vazio: "Nenhum som por aqui. Os sons são enviados pelo app do computador."
- Volume: "Volume da mesa"
- Toast: "Desative o mudo para tocar áudios na chamada." (já existe no desktop)

## Testes

- Unidade: decisão de tocar (ensurdecido, pessoa silenciada, volume 0, outra chamada); montagem
  das seções (favoritos, servidor da chamada primeiro, busca); duração do selo.
- Componente: gaveta (busca, tocar envia o evento, mudo mostra o toast, segurar favorita);
  botão só em chamada de canal; selo no quadro.
- Manual: emulador + desktop na mesma chamada, tocando dos dois lados.
