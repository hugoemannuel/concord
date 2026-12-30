package main

import (
	"context"
	"net/http"
	"strings"
	"testing"
)

// Moderador global (ADR 0160), ponta a ponta: o "time" dá o papel à "bia", que
// suspende e bane a "ana" pelo perfil.
func TestDBModeradorGlobal(t *testing.T) {
	w := newModeracaoWorld(t)
	ana := "/salinha/moderation/users/" + w.ids["ana"]
	papel := "/admin/usuarios/" + w.ids["bia"] + "/moderador"
	motivo := map[string]any{"reason": "Golpe", "minutes": 60}

	w.must("bia", http.MethodPost, ana+"/ban", motivo, http.StatusNotFound)
	w.must("bia", http.MethodPut, papel, nil, http.StatusNotFound)
	w.has(w.must("time", http.MethodPut, papel, nil, http.StatusOK).body, `"changed":true`)
	w.has(w.must("time", http.MethodPut, papel, nil, http.StatusOK).body, `"changed":false`)
	w.has(w.must("bia", http.MethodGet, "/salinha/moderation/access", nil, http.StatusOK).body, `"can_punish":true`, `"can_grant":false`)
	w.has(w.must("time", http.MethodGet, "/admin/usuarios/"+w.ids["bia"], nil, http.StatusOK).body, `"moderator":true`)
	w.has(w.must("time", http.MethodGet, "/admin/usuarios?q="+w.ids["bia"], nil, http.StatusOK).body, `"moderator":true`)

	w.must("bia", http.MethodPost, ana+"/suspend", motivo, http.StatusNoContent)
	w.has(w.login(http.StatusForbidden), "Golpe", `"kind":"suspensao"`)
	w.exec(`UPDATE account_punishments SET ends_at = now() - interval '1 minute' WHERE user_id = $1`, w.ids["ana"])
	w.app.moderacao.ReleaseExpired(context.Background())
	w.login(http.StatusOK)

	w.must("bia", http.MethodPost, ana+"/ban", motivo, http.StatusNoContent)
	w.has(w.login(http.StatusForbidden), `"kind":"banimento"`)
	w.has(w.must("bia", http.MethodGet, ana, nil, http.StatusOK).body, `"suspended":true`, `"blocked":""`)
	w.must("bia", http.MethodPost, ana+"/reactivate", nil, http.StatusNoContent)
	w.login(http.StatusOK)

	// O que o time puniu, a moderadora não troca nem tira.
	w.must("time", http.MethodPost, ana+"/ban", motivo, http.StatusNoContent)
	w.must("bia", http.MethodPost, ana+"/suspend", motivo, http.StatusConflict)
	w.must("bia", http.MethodPost, ana+"/reactivate", nil, http.StatusConflict)
	w.must("time", http.MethodPost, ana+"/reactivate", nil, http.StatusNoContent)

	log := w.must("time", http.MethodGet, "/admin/auditoria", nil, http.StatusOK).body
	w.has(log, "usuario.moderador_dar", "moderacao.suspensao", "moderacao.banimento", "moderacao.reativacao")

	w.must("time", http.MethodDelete, papel, nil, http.StatusOK)
	if body := w.must("bia", http.MethodGet, "/salinha/moderation/access", nil, http.StatusOK).body; strings.Contains(body, "true") {
		t.Fatal(body)
	}
	w.must("bia", http.MethodGet, ana, nil, http.StatusNotFound)
}
