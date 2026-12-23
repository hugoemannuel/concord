// Package expression decide quem pode usar emojis e figurinhas de outros
// servidores e diz de onde eles vêm, sem vazar servidor privado
// (docs/adr/0054-emojis-de-outros-servidores.md).
package expression

import (
	"context"
	"errors"
)

var (
	// ErrForbidden: quem envia não é membro do servidor de origem ou não tem
	// "Usar emojis e figurinhas de outros servidores" no destino.
	ErrForbidden      = errors.New("Você não pode usar este emoji ou figurinha aqui.")
	ErrUnknownEmoji   = errors.New("emoji not found")
	ErrUnknownSticker = errors.New("sticker not found")
	// ErrPackClosed: a figurinha é de um pacote do app fora da temporada dele.
	ErrPackClosed = errors.New("Este pacote de figurinhas está fora de temporada.")
)

// Destination é para onde o item vai: um canal (e o servidor dele) ou, vazio,
// uma DM ou um grupo, que não têm servidor nem cargos.
type Destination struct {
	ServerID  string
	ChannelID string
}

// EmojiRef: o que a checagem precisa saber de um emoji.
type EmojiRef struct {
	Name     string
	ServerID string
}

// StickerRef: de onde é a figurinha, de um servidor ou de um pacote do app.
type StickerRef struct {
	ServerID string
	Pack     string
}

// PackSeasons diz se um pacote do app pode ser usado agora (stickerpack.Packs).
type PackSeasons interface {
	Open(pack string) bool
}

// Store: as consultas e a marca de "já foi usado fora do servidor".
type Store interface {
	EmojisByID(ctx context.Context, ids []string) (map[string]EmojiRef, error)
	StickerByID(ctx context.Context, id string) (StickerRef, error)
	PublishEmojis(ctx context.Context, ids []string) error
	PublishSticker(ctx context.Context, id string) error
}

// Access: o que a checagem usa das permissões (permission.Service).
type Access interface {
	IsMember(ctx context.Context, serverID, userID string) (bool, error)
	ChannelPerms(ctx context.Context, channelID, userID string) (int64, error)
}
