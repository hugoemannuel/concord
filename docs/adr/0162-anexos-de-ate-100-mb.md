# 0162. Anexos do chat de até 100 MB: em fluxo para o disco, com piso de espaço e limite por pessoa

- Status: aceito
- Data: 2026-12-31

## Contexto

O limite era de 25 MB por arquivo. A comunidade pediu mais (issue #1041, 52 votos a 3): clipe de jogo e vídeo de
celular passam disso em menos de um minuto.

O que limita é a VPS: 3,9 GB de RAM sem swap, 40 GB livres num disco que também guarda o Postgres, e a mídia sem
backup (o backup diário é só do banco).

## Opções consideradas

1. **100 MB para todos, no mesmo caminho de hoje** (multipart que vai direto para o disco).
2. **500 MB ou mais, com envio em partes** que continua de onde parou (tus, multipart do S3). Contras: outro protocolo
   nos três clientes e no servidor, partes órfãs para limpar, e o disco acabaria em cerca de 80 arquivos.
3. **Guardar fora da VPS** (S3, R2). Contras: custo por mês, outra dependência e outra regra de acesso aos arquivos.
   É o caminho se o disco apertar de verdade.

## Decisão

Opção 1, com 100 MB. É um clipe de uns 2 minutos em 1080p, quatro vezes o de antes, e ainda dá para reenviar inteiro se
a conexão cair. Acima disso, um envio sem retomada fica ruim em rede lenta.

**Memória.** O arquivo já ia do multipart para o disco em pedaços de 32 KB; um teste agora garante isso. Dez envios de
100 MB ao mesmo tempo, atrás de um Caddy, levaram a memória do processo de 26,6 para 27,2 MB. No desktop quem baixa é o
Electron (`downloadURL`), na web é o próprio navegador, e o Android copia em pedaços de 4 MB: nenhum carrega o arquivo.

**Disco.**
- Acima de 25 MB o arquivo é "grande" e só entra com o **dobro** de `UPLOADS_MIN_FREE_GB` livre (10 GB). Os outros
  seguem até o piso de sempre (5 GB): quando aperta, para primeiro o que pesa. A recusa é 507 com `large_uploads_paused`.
- Encaminhar não copia mais os bytes: é um hard link (`media.Store.Copy`). Arquivo guardado nunca muda no lugar, e apagar
  um nome não apaga o outro.
- A limpeza não mudou: envio que não virou mensagem sai em 24 h, órfão vai para a lixeira por 7 dias. O envio lento está
  a salvo, porque a idade conta da última gravação.

**Abuso.** 20 arquivos grandes por pessoa a cada 24 h (até 2 GB), somando canal, conversa e fórum: 429 com
`large_upload_limit`. O que falha devolve a vez. A conta fica em memória e zera no deploy; o piso do disco é a trava que
não depende dela. Sem `Content-Length`, conta como grande.

**Rede lenta.** Não há prazo para o envio inteiro, nem no servidor, nem no Caddy, nem nos apps. O que existe é 2 minutos sem
chegar nada: aí o envio é cortado e o temporário sai.

**Recusa que chega.** O Caddy fala com o backend com `keepalive off`, e nesse caso o `net/http` fecha a conexão na hora se
sobrou corpo por ler. Quem ainda enviava recebia 502 no lugar da recusa (4 de 9 num teste). O `bodylimit` agora responde e
continua lendo por até 500 ms (9 de 9 certas).

**Imagem acima de 25 MB vira arquivo para baixar.** A conversa abre toda imagem sozinha; um GIF de 80 MB pesaria para
quem só passou pelo canal.

**O que continua em 25 MB:** webhook (o endereço não pede login) e comentário de proposta (arquivo público, sem token).
Avatar, banner, emoji, figurinha e som mantêm os limites deles, e o teto de corpo de 104 MB vale só nas rotas de anexo.

## Consequências

- Um deploy corta o envio em andamento (o desligamento espera 3 s). Com arquivos maiores isso aparece mais; o app diz que
  a conexão caiu, e no Android há o "Tentar de novo".
- `app-salinha` precisa continuar com o proxy do Cloudflare desligado: o plano grátis recusa pedido acima de 100 MB.
- App antigo continua recusando acima de 25 MB na própria tela, mas recebe e toca o que os outros mandarem.
- A mídia segue sem backup, agora com arquivos maiores.
