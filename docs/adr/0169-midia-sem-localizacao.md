# 0169. Mídia sem localização: apagar o metadado no lugar, no servidor, em todo upload

- Status: aceito
- Data: 2026-12-31

## Contexto

A foto do celular leva no EXIF o GPS de onde foi tirada, e o vídeo leva o mesmo no `moov`. Só a foto editada no app e a
figurinha JPG perdiam isso; a foto comum do chat ia com o lugar para quem baixasse. A regra agora é: nenhum arquivo é
guardado nem servido com a localização de quem enviou.

O anexo vai até 100 MB ([0162](0162-anexos-de-ate-100-mb.md)) e a VPS tem pouca RAM, então nada pode carregar o arquivo
inteiro. Os bytes vêm de fora: o leitor precisa aguentar arquivo montado para derrubá-lo.

## Opções consideradas

1. **Limpar nos apps, antes de enviar.** O lugar nem sairia do aparelho, mas bot, webhook, MCP e app antigo continuariam
   mandando, e seriam três implementações.
2. **Reabrir e recomprimir** (ffmpeg, libvips). Perde qualidade, gasta CPU e memória e pede dependência nova.
3. **Reescrever o arquivo sem os blocos de metadado.** Muda as posições internas (`stco`, `co64`, `iloc`), que teriam de
   ser refeitas, e não serve para o que já está guardado: o tamanho está no banco e o arquivo pode ter dois nomes.
4. **Sobrescrever o metadado no lugar**, sem mudar o tamanho de nenhum bloco.

## Decisão

Opção 4, no pacote `internal/platform/media/scrub`, chamado pelo `media.Store.Save`: todo upload passa por ali, e a limpeza
acontece no `.tmp-`, antes de o arquivo ganhar nome. O mesmo código limpa os antigos (`concord-server clean-media`).

- **O formato sai dos bytes**, nunca do nome nem do tipo declarado, e vale também para o que o `Sniff` recusa (HEIC, MOV, DNG).
- **Pixels e amostras não são tocados.** A rotação do EXIF fica (um EXIF novo, só com ela).
- **JPEG:** ficam JFIF, ICC e Adobe; sai todo o resto dos blocos de aplicativo e os comentários. **PNG:** os textos e o EXIF; o bloco
  apagado vira um bloco opcional `paDd`, com CRC certo. **WebP:** `EXIF`, `XMP ` e `C2PA`.
- **MP4, M4A, MOV, 3GP:** a caixa apagada vira `free`. Na `udta` e nas chaves do QuickTime a lista é do que **fica** (título,
  autoria, capa, capítulos), porque cada fabricante inventa a sua caixa com GPS.
- **HEIC e AVIF:** os itens de EXIF e XMP. **TIFF e DNG:** GPS, XMP e IPTC; o resto fica, são arquivos para editar.
- **Depois do fim da imagem** (foto extra, vídeo da "foto em movimento"): cortado no upload, zerado no arquivo antigo.
- **Memória fixa de 32 KB**, mais um teto de leitura (8 vezes o arquivo) que corta qualquer laço montado de propósito.

**Arquivo quebrado** nunca recusa o upload: o que dá para reconhecer sai, e o trecho que ninguém sabe ler fica. Só erro de
disco falha o envio. Dentro de uma área que é só de metadado, o que não dá para separar sai inteiro.

**Exceção ao "arquivo guardado nunca muda no lugar".** O `clean-media` altera o arquivo já guardado, de propósito: os dois
nomes de um arquivo encaminhado (hard link) ficam limpos de uma vez, sem ocupar mais disco, e o tamanho e a data não mudam.

## Consequências

- O original não volta: data da foto, aparelho, legenda do IPTC e os textos do PNG (como o prompt de imagem de IA) também saem.
- Foto com HDR por mapa de ganho (Ultra HDR) aparece em SDR, porque o mapa é uma segunda imagem depois do fim.
- Quem já baixou, ou tem no cache do navegador, um arquivo antigo continua com a cópia antiga.
- **Não cobre:** trilha de GPS quadro a quadro de câmera de ação e drone (GoPro `gpmd`, legenda da DJI), que fica nas amostras
  do vídeo; CR3, MKV, WebM, GIF, AVI e MP3; a prévia JPEG embutida num RAW; fotos dentro de PDF, ZIP e documentos.
