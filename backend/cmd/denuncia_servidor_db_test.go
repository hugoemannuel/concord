package main

import (
	"context"
	"net/http"
	"slices"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/conduta"
	"gin-quickstart/backend/internal/report"

	"github.com/google/uuid"
)

// Denúncia de servidor (#939, ADR 0147), ponta a ponta: a "Sala" é do "dono", a
// "ana" e a "bia" são membros e o "fora" não é.

const (
	iconeDenunciado = "/api/profile-media/icone-denunciado"
	capaDenunciada  = "/api/server-profile-images/capa-denunciada"
)

func newDenunciaServidorWorld(t *testing.T) *moderacaoWorld {
	t.Helper()
	w := newModeracaoWorld(t)
	w.person("fora")
	w.exec(`UPDATE servers SET name = 'Clube ruim', icon_url = $2 WHERE id = $1`, w.server, iconeDenunciado)
	w.exec(`INSERT INTO server_profiles (server_id, banner_image, description) VALUES ($1, $2, 'descrição ruim')
		ON CONFLICT (server_id) DO UPDATE SET banner_image = EXCLUDED.banner_image, description = EXCLUDED.description`, w.server, capaDenunciada)
	return w
}

func (w *moderacaoWorld) reportServer(who, category string, status int) reply {
	w.t.Helper()
	return w.must(who, http.MethodPost, "/reports", map[string]any{
		"target_type": "server", "destination": "salinha", "category": category, "server_id": w.server,
	}, status)
}

func (w *moderacaoWorld) setPrivate(private bool) {
	w.t.Helper()
	w.exec(`UPDATE server_profiles SET private = $2 WHERE server_id = $1`, w.server, private)
}

func (w *moderacaoWorld) lacks(body string, parts ...string) {
	w.t.Helper()
	for _, p := range parts {
		if strings.Contains(body, p) {
			w.t.Fatalf("não devia ter %q em %s", p, body)
		}
	}
}

func TestDBDenunciaServidorFilaEAcoes(t *testing.T) {
	w := newDenunciaServidorWorld(t)
	created := w.reportServer("ana", "server_banner", http.StatusCreated)
	w.lacks(created.body, w.ids["dono"]) // a resposta não diz quem é o dono
	w.report = created.field("id")

	// Uma aberta por pessoa e servidor, seja qual for o motivo; o dono não denuncia o seu.
	w.has(w.reportServer("ana", "harassment", http.StatusConflict).body, "already_reported")
	w.has(w.reportServer("dono", "harassment", http.StatusBadRequest).body, "own_server")

	// Só a equipe vê; a administração do servidor não fica sabendo.
	w.lacks(w.must("dono", http.MethodGet, "/servers/"+w.server+"/reports", nil, http.StatusOK).body, w.report)
	list := w.must("time", http.MethodGet, "/salinha/reports?target_type=server", nil, http.StatusOK).body
	w.has(list, w.report, "Clube ruim", iconeDenunciado, capaDenunciada, "descrição ruim", w.ids["dono"])

	// Avisar e suspender caem no dono, mas o perfil dele não é o denunciado.
	w.act("clean", map[string]any{"items": []string{"avatar"}}, http.StatusBadRequest)
	w.act("notices", map[string]any{"rule": "violencia", "days": 3, "text": "Troque a capa."}, http.StatusNoContent)
	w.has(w.queue("waiting"), w.report)
	w.act("suspend", map[string]any{"days": 7, "reason": "capa"}, http.StatusNoContent)
	var punished string
	if err := w.db.QueryRow(context.Background(), `SELECT user_id FROM account_punishments WHERE report_id = $1`, w.report).Scan(&punished); err != nil || punished != w.ids["dono"] {
		t.Fatalf("punido = %s (%v)", punished, err)
	}

	// Denúncia do servidor não é má conduta da pessoa.
	counts, err := conduta.NewRepository(w.db).CountVisible(context.Background(), []string{w.ids["dono"]})
	if err != nil || counts[w.ids["dono"]] != 0 {
		t.Fatalf("má conduta do dono = %v (%v)", counts, err)
	}
}

func TestDBDenunciaServidorQuemPodeVer(t *testing.T) {
	w := newDenunciaServidorWorld(t)
	w.setPrivate(true)
	w.exec(`INSERT INTO server_levels (server_id, xp) VALUES ($1, 9000000000) ON CONFLICT (server_id) DO UPDATE SET xp = EXCLUDED.xp`, w.server)

	// Perfil privado e fora do rank: não existe para quem está de fora.
	w.exec(`UPDATE servers SET show_in_ranking = FALSE WHERE id = $1`, w.server)
	w.app.serverRanking.Forget()
	hidden := w.reportServer("fora", "server_name", http.StatusNotFound).body
	nowhere := w.must("fora", http.MethodPost, "/reports", map[string]any{
		"target_type": "server", "destination": "salinha", "category": "server_name", "server_id": uuid.NewString(),
	}, http.StatusNotFound).body
	if hidden != nowhere {
		t.Fatalf("a resposta revela que o servidor existe: %s / %s", hidden, nowhere)
	}

	// No rank: o nome e a imagem estão à vista, e é só isso que o retrato guarda.
	w.exec(`UPDATE servers SET show_in_ranking = TRUE WHERE id = $1`, w.server)
	w.app.serverRanking.Forget()
	w.reportServer("fora", "server_name", http.StatusCreated)
	list := w.must("time", http.MethodGet, "/salinha/reports?target_type=server", nil, http.StatusOK).body
	w.has(list, "Clube ruim", iconeDenunciado, `"limited":true`)
	w.lacks(list, capaDenunciada, "descrição ruim")

	// Perfil aberto: o retrato é o do cartão.
	w.setPrivate(false)
	w.person("outro")
	w.reportServer("outro", "server_banner", http.StatusCreated)
	w.has(w.must("time", http.MethodGet, "/salinha/reports?target_type=server", nil, http.StatusOK).body, capaDenunciada)
}

func TestDBDenunciaServidorGuardaAsImagens(t *testing.T) {
	w := newDenunciaServidorWorld(t)
	w.reportServer("ana", "server_icon", http.StatusCreated)
	// O dono troca tudo depois da denúncia, e até apaga o servidor.
	w.exec(`UPDATE servers SET icon_url = '' WHERE id = $1`, w.server)
	w.exec(`DELETE FROM servers WHERE id = $1`, w.server)

	ctx, repo := context.Background(), report.NewRepository(w.db)
	if used, err := repo.MediaInUse(ctx, iconeDenunciado); err != nil || !used {
		t.Errorf("a imagem denunciada seria apagada (%v)", err)
	}
	if urls, err := repo.ImagesInUse(ctx); err != nil || !slices.Contains(urls, capaDenunciada) {
		t.Errorf("a capa denunciada seria apagada: %v (%v)", urls, err)
	}
	w.has(w.must("time", http.MethodGet, "/salinha/reports?target_type=server", nil, http.StatusOK).body, "Clube ruim", capaDenunciada)
}
