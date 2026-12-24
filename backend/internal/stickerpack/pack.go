// Package stickerpack cuida dos pacotes de figurinhas do app, que não são de
// servidor nenhum: qualquer conta usa, só na temporada do pacote. A figurinha
// mora na mesma tabela das outras (server_stickers), para a mensagem não mudar,
// e o arquivo vai no binário (docs/adr/0124-pacote-de-figurinhas-de-natal.md).
package stickerpack

import (
	"time"

	"gin-quickstart/backend/internal/sticker"
)

// Season diz se o pacote pode ser usado neste instante.
type Season func(now time.Time) bool

// Packs são os pacotes do app com a temporada de cada um.
type Packs struct {
	packs   []loadedPack
	seasons map[string]Season
	now     func() time.Time
}

// New monta os pacotes; o que não está em seasons fica fechado. now nil = o
// relógio de verdade.
func New(seasons map[string]Season, now func() time.Time) *Packs {
	if now == nil {
		now = time.Now
	}
	return &Packs{packs: catalog(), seasons: seasons, now: now}
}

// Open: as figurinhas do pacote podem ser enviadas agora?
func (p *Packs) Open(pack string) bool {
	season, ok := p.seasons[pack]
	return ok && season(p.now())
}

// Available: os pacotes que aparecem no seletor agora (lista vazia, nunca nil).
func (p *Packs) Available() []Pack {
	open := []Pack{}
	for _, pack := range p.packs {
		if p.Open(pack.ID) {
			open = append(open, pack.Pack)
		}
	}
	return open
}

// PackFile: a figurinha e o arquivo dela, dentro ou fora da temporada (a
// mensagem antiga continua mostrando).
func (p *Packs) PackFile(stickerID string) (sticker.Sticker, []byte, bool) {
	for _, pack := range p.packs {
		for _, s := range pack.Stickers {
			if s.ID == stickerID {
				return s, pack.data[s.ID], true
			}
		}
	}
	return sticker.Sticker{}, nil, false
}
