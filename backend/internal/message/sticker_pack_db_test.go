package message

import (
	"context"
	"errors"
	"testing"
	"time"

	"gin-quickstart/backend/internal/expression"
	"gin-quickstart/backend/internal/stickerpack"
)

// O pacote de Natal num Postgres de verdade (TEST_DATABASE_URL): qualquer conta
// envia na temporada, e a mensagem antiga continua com a figurinha depois.

// natalAte liga a regra com a temporada aberta enquanto *aberta for true.
func (e *externalDB) natalAte(t *testing.T, aberta *bool) string {
	t.Helper()
	packs := stickerpack.New(map[string]stickerpack.Season{
		stickerpack.Natal: func(time.Time) bool { return *aberta },
	}, nil)
	if err := stickerpack.NewRepository(e.db).Seed(e.ctx, packs); err != nil {
		t.Fatal(err)
	}
	e.service.SetExpressionGuard(expression.NewGuard(expression.NewRepository(e.db), e.perms, packs))
	return packs.Available()[0].Stickers[0].ID
}

func TestPacoteDeNatalValeParaTodosSoNaTemporada(t *testing.T) {
	e := newExternalDB(t)
	e.tirarPermissao(t)
	aberta := true
	figurinha := e.natalAte(t, &aberta)

	noCanal, err := e.service.Post(e.ctx, NewMessage{Room: Room{ChannelID: e.canal}, AuthorID: e.bia, StickerID: &figurinha})
	if err != nil {
		t.Fatalf("no canal, sem a permissão de itens de fora: %v", err)
	}
	naDM, err := e.service.Post(e.ctx, NewMessage{Room: Room{ConversationID: e.dm}, AuthorID: e.bia, StickerID: &figurinha})
	if err != nil {
		t.Fatalf("na DM: %v", err)
	}

	aberta = false
	if _, err := e.service.Post(e.ctx, NewMessage{Room: Room{ChannelID: e.canal}, AuthorID: e.ana, StickerID: &figurinha}); !errors.Is(err, ErrStickerPackClosed) {
		t.Fatalf("fora da temporada: %v", err)
	}
	for _, id := range []string{noCanal.ID, naDM.ID} {
		found, err := e.repo.FindByID(context.Background(), id)
		if err != nil || found.Sticker == nil || found.Sticker.ID != figurinha || found.Sticker.Name == "" || found.Sticker.ServerID != "" {
			t.Fatalf("a mensagem antiga perdeu a figurinha: %v %+v", err, found)
		}
	}
	set, err := e.resolver.Resolve(e.ctx, e.ana, nil, []string{figurinha})
	if err != nil || len(set.Stickers) != 1 || !set.Stickers[0].Origin.Official {
		t.Fatalf("origem: %v %+v", err, set)
	}
}
