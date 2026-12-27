package channel

import (
	"net/http"
	"strings"
	"testing"
)

// permStoreWithSystem: o permStore com #avisos, #musica e um canal de alerta.
func permStoreWithSystem() *permStore {
	store := newPermStore()
	for id, ch := range newSystemStore().channels {
		if ch.IsSystem {
			store.channels[id] = ch
			store.snap.WithChannel(id, ch.Type)
		}
	}
	return store
}

// Apagar #avisos e #musica pede a mesma permissão dos outros canais.
func TestDeleteSystemChannelByPermission(t *testing.T) {
	for _, tc := range []struct {
		user, channel string
		status        int
		code          string
	}{
		{"dono", "avisos", http.StatusOK, ""},
		{"dono", "musica", http.StatusOK, ""},
		{"mod", "avisos", http.StatusOK, ""},
		{"mod", "musica", http.StatusOK, ""},
		{"ana", "avisos", http.StatusForbidden, "missing_permission"},
		{"ana", "musica", http.StatusForbidden, "missing_permission"},
		{"dono", "alertas", http.StatusForbidden, "system_channel"},
	} {
		store := permStoreWithSystem()
		rec := doRequest(t, store, &permPublisher{}, tc.user, http.MethodDelete, "/servers/s1/channels/"+tc.channel, "")
		if rec.Code != tc.status || !strings.Contains(rec.Body.String(), tc.code) {
			t.Errorf("%s apaga %s = %d %s, want %d %s", tc.user, tc.channel, rec.Code, rec.Body.String(), tc.status, tc.code)
		}
		if _, kept := store.channels[tc.channel]; kept == (tc.status == http.StatusOK) {
			t.Errorf("%s apaga %s: canal ficou = %v", tc.user, tc.channel, kept)
		}
	}
}
