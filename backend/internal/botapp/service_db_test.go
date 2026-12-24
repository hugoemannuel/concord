package botapp

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/server"
)

func ptr[T any](v T) *T { return &v }

func TestDBCriarBot(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	bot, token := e.bot(e.owner, "Ajudante", false)
	if !e.alive(token) || bot.Name != "Ajudante" || !bot.ownedBy(e.owner) || bot.Visibility != VisibilityPrivate || bot.ReadsMessages || bot.Suspended {
		t.Fatalf("bot = %+v", bot)
	}
	if n := e.count(`SELECT count(*) FROM users WHERE id = $1 AND is_bot AND bot_kind = 'app' AND email_verified_at IS NULL`, bot.ID); n != 1 {
		t.Error("o usuário do bot não está marcado")
	}
	data, _ := json.Marshal(bot)
	if strings.Contains(string(data), "private_key") || strings.Contains(string(data), token) || !strings.Contains(string(data), `"public_key":"`) {
		t.Errorf("ficha: %s", data)
	}
	// Sem @ pedido e com o sugerido em uso, ganha um final; pedido em uso, recusa.
	second, _ := e.bot(e.owner, "Ajudante", false)
	if second.Username == bot.Username || !strings.HasPrefix(second.Username, "ajudante_") {
		t.Errorf("segundo @ = %q", second.Username)
	}
	if _, _, err := e.bots.Create(ctx, e.owner, Create{Name: "Outro", Username: strings.ToUpper(bot.Username)}); !errors.Is(err, ErrUsernameTaken) {
		t.Errorf("@ em uso: %v", err)
	}
	if _, _, err := e.bots.Create(ctx, e.owner, Create{Name: "Maestro"}); !errors.Is(err, ErrReservedName) {
		t.Errorf("imitação: %v", err)
	}
	if _, _, err := e.bots.Create(ctx, e.owner, Create{Name: "ok", Description: strings.Repeat("a", 401)}); !errors.Is(err, ErrInvalidDescription) {
		t.Errorf("descrição: %v", err)
	}
	var teamName string
	e.db.QueryRow(ctx, `SELECT username FROM users WHERE id = $1`, e.team).Scan(&teamName)
	if _, _, err := e.bots.Create(ctx, e.owner, Create{Name: teamName}); !errors.Is(err, ErrReservedName) {
		t.Errorf("nome de alguém do time: %v", err)
	}
	for range MaxPerOwner - 2 {
		e.bot(e.owner, "Enche", false)
	}
	if _, _, err := e.bots.Create(ctx, e.owner, Create{Name: "Demais"}); !errors.Is(err, ErrTooMany) {
		t.Errorf("acima de 10: %v", err)
	}
	if mine, err := e.bots.Mine(ctx, e.owner); err != nil || len(mine) != MaxPerOwner {
		t.Errorf("Mine = %d, %v", len(mine), err)
	}
}

func TestDBQuemVeOBot(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	other := e.user("outra")
	bot, _ := e.bot(e.owner, "Ajudante", false)
	if _, err := e.bots.View(ctx, other, bot.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("privado para outra pessoa: %v", err)
	}
	if _, err := e.bots.Owned(ctx, other, bot.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("mexer no de outra pessoa: %v", err)
	}
	if _, err := e.bots.View(ctx, other, "não-é-uuid"); !errors.Is(err, ErrNotFound) {
		t.Errorf("id inválido: %v", err)
	}
	e.bots.Update(ctx, bot, Patch{Visibility: ptr(VisibilityPublic)})
	view, err := e.bots.View(ctx, other, bot.ID)
	if _, public := view.(PublicBot); err != nil || !public {
		t.Errorf("público para outra pessoa = %T, %v", view, err)
	}
	if view, _ := e.bots.View(ctx, e.owner, bot.ID); view.(Bot).OwnerID == nil {
		t.Error("o dono vê a ficha inteira")
	}
	e.exec(`UPDATE users SET suspended_at = now() WHERE id = $1`, bot.ID)
	if _, err := e.bots.View(ctx, other, bot.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("suspenso: %v", err)
	}
}

func TestDBEditarBot(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	bot, _ := e.bot(e.owner, "Ajudante", true)
	updated, err := e.bots.Update(ctx, bot, Patch{
		Name: ptr("Dados"), Bio: ptr("rolo dados"), AccentColor: ptr("#AABBCC"), Description: ptr(" Rola dados "),
		ReadsMessages: ptr(true), DefaultPermissions: ptr(permission.SendMessages | 1<<40), InteractionsURL: ptr("https://a.com/x"),
	})
	if err != nil {
		t.Fatal(err)
	}
	if updated.Name != "Dados" || updated.Bio != "rolo dados" || *updated.AccentColor != "#aabbcc" || updated.Description != "Rola dados" ||
		!updated.ReadsMessages || updated.DefaultPermissions != permission.SendMessages || *updated.InteractionsURL != "https://a.com/x" {
		t.Errorf("editado = %+v", updated)
	}
	updated, err = e.bots.Update(ctx, updated, Patch{InteractionsURL: ptr(""), AccentColor: ptr("")})
	if err != nil || updated.InteractionsURL != nil || updated.AccentColor != nil || updated.Name != "Dados" {
		t.Errorf("vazio tira = %+v, %v", updated, err)
	}
	refused := errors.New("não respondeu ao ping")
	e.bots.SetURLCheck(func(context.Context, Bot, string) error { return refused })
	for name, tt := range map[string]struct {
		patch Patch
		want  error
	}{
		"nome":         {Patch{Name: ptr("Salinha")}, ErrReservedName},
		"descrição":    {Patch{Description: ptr(strings.Repeat("a", 401))}, ErrInvalidDescription},
		"visibilidade": {Patch{Visibility: ptr("secreto")}, ErrInvalidVisibility},
		"endereço":     {Patch{InteractionsURL: ptr("http://a.com")}, ErrInvalidURL},
		"ping":         {Patch{InteractionsURL: ptr("https://a.com")}, refused},
		"cor":          {Patch{AccentColor: ptr("azul")}, ErrInvalidProfile},
	} {
		if _, err := e.bots.Update(ctx, updated, tt.patch); !errors.Is(err, tt.want) {
			t.Errorf("%s: %v; quer %v", name, err, tt.want)
		}
	}
	withPhoto, old, err := e.bots.SetImage(ctx, updated, Avatar, ptr("/api/profile-media/x"))
	if err != nil || old != nil || *withPhoto.AvatarURL != "/api/profile-media/x" {
		t.Errorf("foto = %+v, %v, %v", withPhoto, old, err)
	}
	if _, old, err := e.bots.SetImage(ctx, updated, Avatar, nil); err != nil || old == nil {
		t.Errorf("tirar a foto devolve a antiga: %v, %v", old, err)
	}
	if b, _, err := e.bots.SetImage(ctx, updated, Banner, ptr("/api/profile-media/y")); err != nil || b.BannerURL == nil {
		t.Errorf("banner: %v", err)
	}
}

func TestDBVitrine(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	bot, _ := e.bot(e.owner, "Vitrinista", false)
	if _, err := e.listings.Request(ctx, bot); !errors.Is(err, ErrListingPrivate) {
		t.Errorf("privado: %v", err)
	}
	bot, _ = e.bots.Update(ctx, bot, Patch{Visibility: ptr(VisibilityPublic), Description: ptr("")})
	if _, err := e.listings.Request(ctx, bot); !errors.Is(err, ErrListingIncomplete) {
		t.Errorf("sem descrição: %v", err)
	}
	bot, _ = e.bots.Update(ctx, bot, Patch{Description: ptr("frase-unica-" + bot.ID)})
	bot, err := e.listings.Request(ctx, bot)
	if err != nil || bot.Listing != ListingPending {
		t.Fatalf("pedido = %s, %v", bot.Listing, err)
	}
	find := func() int {
		list, err := e.listings.Directory(ctx, " FRASE-unica-"+bot.ID)
		if err != nil {
			t.Fatal(err)
		}
		return len(list)
	}
	if find() != 0 {
		t.Error("na fila já aparece na vitrine")
	}
	if _, err := e.listings.Pending(ctx, e.owner); !errors.Is(err, ErrForbidden) {
		t.Errorf("fila para quem não é do time: %v", err)
	}
	if list, err := e.listings.Pending(ctx, e.team); err != nil || len(list) == 0 {
		t.Errorf("fila do time = %d, %v", len(list), err)
	}
	for name, tt := range map[string]struct {
		who, to, note string
		want          error
	}{
		"o próprio dono":  {e.owner, ListingApproved, "", ErrForbidden},
		"estado estranho": {e.team, "destaque", "", ErrInvalidTransition},
		"sem motivo":      {e.team, ListingRejected, " ", ErrInvalidNote},
	} {
		if _, err := e.listings.Review(ctx, tt.who, bot.ID, tt.to, tt.note); !errors.Is(err, tt.want) {
			t.Errorf("%s: %v; quer %v", name, err, tt.want)
		}
	}
	bot, err = e.listings.Review(ctx, e.team, bot.ID, ListingApproved, "")
	if err != nil || !bot.Verified || find() != 1 {
		t.Fatalf("aprovado = %+v, %v, %d na vitrine", bot.Listing, err, find())
	}
	// Mudou de cara depois de aprovado: volta para a fila.
	if bot, _ = e.bots.Update(ctx, bot, Patch{Name: ptr("Outra Cara")}); bot.Listing != ListingPending || find() != 0 {
		t.Errorf("trocou o nome e ficou %s", bot.Listing)
	}
	bot, _ = e.listings.Review(ctx, e.team, bot.ID, ListingApproved, "")
	if changed, _, _ := e.bots.SetImage(ctx, bot, Avatar, ptr("/api/profile-media/z")); changed.Listing != ListingPending {
		t.Errorf("trocou a foto e ficou %s", changed.Listing)
	}
	bot, _ = e.listings.Review(ctx, e.team, bot.ID, ListingRejected, "Falta explicar o que ele faz.")
	if bot.Listing != ListingRejected || bot.ListingNote == nil {
		t.Errorf("recusado = %+v", bot)
	}
	if bot, err = e.listings.Request(ctx, bot); err != nil {
		t.Errorf("pedir de novo: %v", err)
	}
	if bot, err = e.listings.Withdraw(ctx, bot); err != nil || bot.Listing != ListingNone {
		t.Errorf("desistir: %v", err)
	}
	if again, err := e.listings.Withdraw(ctx, bot); err != nil || again.Listing != ListingNone {
		t.Errorf("desistir de novo: %v", err)
	}
	e.listings.Request(ctx, bot)
	bot, _ = e.listings.Review(ctx, e.team, bot.ID, ListingApproved, "")
	if bot, _ = e.bots.Update(ctx, bot, Patch{Visibility: ptr(VisibilityPrivate)}); bot.Listing != ListingNone {
		t.Errorf("ficou privado e segue %s", bot.Listing)
	}
}

func TestDBTokenEExclusao(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	bot, old := e.bot(e.owner, "Ajudante", false)
	token, err := e.bots.NewToken(ctx, bot)
	if err != nil || e.alive(old) || !e.alive(token) {
		t.Fatalf("troca: %v, antigo vale %v, novo vale %v", err, e.alive(old), e.alive(token))
	}
	var fallen []string
	e.creds.OnRevoked(func(id string) { fallen = append(fallen, id) })
	serverID := e.server(e.owner)
	if _, err := e.installer.Install(ctx, serverID, e.owner, bot.ID, Install{}); err != nil {
		t.Fatal(err)
	}
	if err := e.bots.Delete(ctx, bot); err != nil {
		t.Fatal(err)
	}
	if e.alive(token) || len(fallen) == 0 || fallen[len(fallen)-1] != bot.ID {
		t.Errorf("apagado: token vale %v, avisados %v", e.alive(token), fallen)
	}
	if n := e.count(`SELECT (SELECT count(*) FROM users WHERE id = $1) + (SELECT count(*) FROM roles WHERE bot_id = $1)`, bot.ID); n != 0 {
		t.Errorf("sobraram %d linhas do bot", n)
	}
}

// Suspender ou excluir o dono para os bots dele.
func TestDBDonoSuspensoOuExcluido(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	bot, token := e.bot(e.owner, "Ajudante", true)
	e.bot(e.owner, "Segundo", false)
	if !e.alive(token) {
		t.Fatal("o token devia valer")
	}
	e.bots.OwnerRevoked(ctx, e.owner) // só saiu de todos os aparelhos
	if !e.alive(token) {
		t.Error("sair dos aparelhos não derruba o bot")
	}
	e.exec(`UPDATE users SET suspended_at = now() WHERE id = $1`, e.owner)
	e.bots.OwnerRevoked(ctx, e.owner)
	if e.alive(token) {
		t.Error("dono suspenso e o bot segue valendo")
	}
	if _, err := e.installer.Install(ctx, e.server(e.team), e.team, bot.ID, Install{}); !errors.Is(err, ErrNotFound) {
		t.Errorf("instalar bot de dono suspenso: %v", err)
	}
	e.exec(`UPDATE users SET suspended_at = NULL WHERE id = $1`, e.owner)
	if err := e.bots.Eraser.Delete(ctx, e.owner); err != nil {
		t.Fatal(err)
	}
	if n := e.count(`SELECT count(*) FROM users WHERE id = $1`, bot.ID); n != 0 || e.alive(token) {
		t.Error("a conta do dono saiu e o bot ficou")
	}
	if n := e.count(`SELECT count(*) FROM bots WHERE owner_id IS NULL`); n != 0 {
		t.Errorf("%d bots sem dono", n)
	}
}

type failingEraser struct{}

func (failingEraser) Delete(context.Context, string) error { return errors.New("banco fora") }

// Não deu para apagar: o bot continua inteiro, mas as conexões dele caem e o token é conferido de novo.
func TestDBExclusaoQueFalhaDerrubaAsConexoes(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	bot, _ := e.bot(e.owner, "Ajudante", false)
	serverID := e.server(e.owner)
	e.installer.Install(ctx, serverID, e.owner, bot.ID, Install{})
	fallen := 0
	e.creds.OnRevoked(func(string) { fallen++ })
	e.bots.Eraser = failingEraser{}
	if err := e.bots.Delete(ctx, bot); err == nil || fallen != 1 {
		t.Errorf("Delete = %v, %d avisos; quer erro e 1", err, fallen)
	}
	if n := e.count(`SELECT count(*) FROM roles WHERE bot_id = $1`, bot.ID); n != 1 {
		t.Error("a exclusão falhou e o cargo saiu mesmo assim")
	}
}

func TestDBApelidoDeBotNaoImita(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	bot, _ := e.bot(e.owner, "Ajudante", false)
	if err := e.bots.CheckNickname(ctx, bot.ID, "M4estro"); !errors.Is(err, server.ErrReservedNickname) {
		t.Errorf("bot Maestro: %v", err)
	}
	if err := e.bots.CheckNickname(ctx, bot.ID, "Dados"); err != nil {
		t.Errorf("apelido comum: %v", err)
	}
	if err := e.bots.CheckNickname(ctx, e.owner, "Maestro"); err != nil {
		t.Errorf("pessoa segue a regra de sempre: %v", err)
	}
}
