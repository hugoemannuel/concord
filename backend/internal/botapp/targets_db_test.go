package botapp

import (
	"context"
	"errors"
	"testing"

	"gin-quickstart/backend/internal/permission"
)

// Onde a pessoa pode instalar: só o que ela gerencia, com o que ela pode dar.
func TestDBServidoresParaInstalar(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	person := e.user("pessoa")
	manages, belongs := e.server(e.owner, person), e.server(e.owner, person)
	e.server(e.owner) // de que a pessoa nem participa
	e.giveRole(manages, e.owner, person, manageAndSend)
	bot, _ := e.bot(e.owner, "Ajudante", true)
	private, _ := e.bot(e.owner, "Só Meu", false)

	list, err := e.installer.Targets(ctx, person, bot.ID)
	if err != nil || len(list) != 1 || list[0].ID != manages || list[0].Installed {
		t.Fatalf("servidores = %+v, %v; quer só %s", list, err, manages)
	}
	if p := list[0].Permissions; !permission.Has(p, manageAndSend) || permission.Has(p, permission.BanMembers) {
		t.Errorf("permissões que ela pode dar = %b", p)
	}
	if _, err := e.installer.Install(ctx, manages, person, bot.ID, Install{}); err != nil {
		t.Fatal(err)
	}
	if list, _ = e.installer.Targets(ctx, person, bot.ID); len(list) != 1 || !list[0].Installed {
		t.Errorf("depois de instalar = %+v", list)
	}
	for name, id := range map[string]string{"privado de outra pessoa": private.ID, "não é bot": belongs, "id inválido": "x"} {
		if _, err := e.installer.Targets(ctx, person, id); !errors.Is(err, ErrNotFound) {
			t.Errorf("%s: %v", name, err)
		}
	}
	if list, err := e.installer.Targets(ctx, e.user("ninguém"), bot.ID); err != nil || list == nil || len(list) != 0 {
		t.Errorf("sem servidor: %v, %v; quer lista vazia", list, err)
	}
}

// A ficha pública diz de quem é o bot, e o privado aparece só para quem convive com ele.
func TestDBFichaParaQuemDivideServidor(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	member, outsider := e.user("membro"), e.user("fora")
	serverID := e.server(e.owner, member)
	bot, _ := e.bot(e.owner, "Só Meu", false)
	if _, err := e.bots.View(ctx, member, bot.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("antes de instalar: %v", err)
	}
	if _, err := e.installer.Install(ctx, serverID, e.owner, bot.ID, Install{}); err != nil {
		t.Fatal(err)
	}
	view, err := e.bots.View(ctx, member, bot.ID)
	public, ok := view.(PublicBot)
	if err != nil || !ok {
		t.Fatalf("ficha = %T, %v; quer a pública", view, err)
	}
	if public.Owner == nil || public.Owner.ID != e.owner || public.Owner.DisplayName == "" || public.Visibility != VisibilityPrivate {
		t.Errorf("ficha = %+v", public)
	}
	if _, err := e.bots.View(ctx, outsider, bot.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("quem está fora: %v", err)
	}
	list, err := e.installer.List(ctx, serverID, e.owner)
	if err != nil || len(list) != 1 || list[0].Bot.Owner == nil || list[0].Bot.Visibility != VisibilityPrivate {
		t.Errorf("instalados = %+v, %v", list, err)
	}
	e.exec(`UPDATE users SET suspended_at = now() WHERE id = $1`, e.owner)
	if _, err := e.bots.View(ctx, member, bot.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("dono suspenso: %v", err)
	}
}

// Quem gerencia o servidor manda no bot que já está lá, mesmo privado e de outra
// pessoa: muda o que ele pode e desliga a leitura. "Quem instalou" não muda.
func TestDBMudarBotPrivadoDeOutraPessoa(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	manager := e.user("gerente")
	serverID := e.server(e.owner, manager)
	e.giveRole(serverID, e.owner, manager, permission.Administrator)
	bot, _ := e.bot(e.owner, "Leitor", false)
	bot, err := e.bots.Update(ctx, bot, Patch{ReadsMessages: ptr(true)})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := e.installer.Install(ctx, serverID, manager, bot.ID, Install{}); !errors.Is(err, ErrNotFound) {
		t.Fatalf("pôr o privado de outra pessoa: %v", err)
	}
	// O cargo do bot nasce abaixo do de quem gerencia.
	if _, err := e.installer.Install(ctx, serverID, e.owner, bot.ID, Install{Permissions: permission.ViewChannel, ReadsMessages: true}); err != nil {
		t.Fatal(err)
	}
	item, err := e.installer.Install(ctx, serverID, manager, bot.ID, Install{Permissions: permission.ViewChannel})
	if err != nil || item.ReadsMessages {
		t.Fatalf("desligar a leitura = %+v, %v", item, err)
	}
	if item.InstalledBy == nil || *item.InstalledBy != e.owner {
		t.Errorf("quem instalou virou %v", item.InstalledBy)
	}
	if reads, err := e.bots.Access.Reads(ctx, bot.ID, serverID); err != nil || reads {
		t.Errorf("ainda lê: %v, %v", reads, err)
	}
}
