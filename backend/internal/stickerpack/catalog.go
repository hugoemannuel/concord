package stickerpack

import (
	"embed"
	"time"

	"gin-quickstart/backend/internal/sticker"
)

// Natal é o id do pacote de Natal (server_stickers.pack).
const Natal = "natal"

const contentType = "image/webp"

//go:embed files
var files embed.FS

// Pack é um pacote como o seletor de figurinhas o recebe.
type Pack struct {
	ID       string            `json:"id"`
	Name     string            `json:"name"`
	Stickers []sticker.Sticker `json:"stickers"`
}

// item: o id nunca muda (as mensagens apontam para ele); o nome pode mudar, e
// o boot acerta a linha do banco.
type item struct{ id, file, name string }

func catalog() []loadedPack {
	return []loadedPack{
		load(Natal, "Natal", time.Date(2026, 12, 23, 0, 0, 0, 0, time.UTC), []item{
			{"32fd8b13-8c6d-4bc6-8917-1e62204bd22e", "papai-noel-rindo", "Papai Noel rindo"},
			{"f39b011e-0c08-4e0e-8775-c4005d5d7104", "papai-noel-joinha", "Papai Noel joinha"},
			{"46c49c7b-b197-46b0-9d77-c11ea9ee1b82", "rena-de-oculos", "Rena de óculos"},
			{"201b5e24-4e1a-49c2-9400-afd532837fae", "rena-chorando-de-rir", "Rena chorando de rir"},
			{"75f0188c-84a4-4a1d-a959-b5c780ba8f1d", "boneco-derretendo", "Boneco de neve derretendo"},
			{"7bdb5368-ced0-4f77-9895-9cd3c2847757", "duende-exausto", "Duende exausto"},
			{"c2d5d3b2-d8c8-45ac-b7e6-dace2d5b0edd", "biscoito-assustado", "Biscoito assustado"},
			{"7333018c-81f9-467e-99bc-0d6bbcbd8778", "peru-fugindo", "Peru fugindo"},
			{"0302c3ed-3acb-4098-b8fe-2483a4636bb5", "gatinho-na-caixa", "Gatinho na caixa"},
			{"2d137682-7e87-4555-ab0c-2af477d2b984", "arvore-dancando", "Árvore dançando"},
			{"c50bcc53-4a64-4d3c-b3c0-1d42176834df", "panetone-apaixonado", "Panetone apaixonado"},
			{"e2227e76-965d-4101-85ae-25e743a4ebba", "papai-noel-dormindo", "Papai Noel dormindo"},
		}),
	}
}

// loadedPack: o pacote com os arquivos, pelo id da figurinha.
type loadedPack struct {
	Pack
	data map[string][]byte
}

func load(id, name string, released time.Time, items []item) loadedPack {
	p := loadedPack{Pack: Pack{ID: id, Name: name}, data: map[string][]byte{}}
	for _, it := range items {
		data := mustRead(id, it.file)
		p.data[it.id] = data
		p.Stickers = append(p.Stickers, sticker.Sticker{
			ID: it.id, Name: it.name, ContentType: contentType,
			SizeBytes: int64(len(data)), CreatedAt: released,
		})
	}
	return p
}

// mustRead: o arquivo está no binário; faltar é erro de programação, que o
// teste do catálogo pega.
func mustRead(pack, file string) []byte {
	data, err := files.ReadFile("files/" + pack + "/" + file + ".webp")
	if err != nil {
		panic(err)
	}
	return data
}
