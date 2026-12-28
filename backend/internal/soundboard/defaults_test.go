package soundboard

import (
	"context"
	"encoding/json"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/google/uuid"
)

func TestDefaultSoundsCatalog(t *testing.T) {
	seen := map[string]bool{}
	for _, s := range defaults.sounds {
		if uuid.Validate(s.ID) != nil || seen[s.ID] || seen[s.Name] {
			t.Errorf("%s: id inválido ou repetido (%s)", s.Name, s.ID)
		}
		seen[s.ID], seen[s.Name] = true, true
		if clean, err := sanitizeName(s.Name); err != nil || clean != s.Name {
			t.Errorf("%q: nome fora da regra: %v", s.Name, err)
		}
		if s.Emoji == nil || *s.Emoji == "" || !s.IsDefault() {
			t.Errorf("%s: sem emoji ou fora da Salinha: %+v", s.Name, s)
		}
		if s.DurationMs < MinSoundDurationMs || s.DurationMs > MaxSoundDurationMs || s.SizeBytes < 1 || s.SizeBytes > MaxSoundBytes {
			t.Errorf("%s: duração ou tamanho fora do limite: %+v", s.Name, s)
		}
	}
	files, err := fs.ReadDir(defaultFiles, "defaults")
	if err != nil || len(files) != len(defaults.sounds) {
		t.Errorf("arquivos = %d, sons = %d (%v)", len(files), len(defaults.sounds), err)
	}
}

func TestListMineStartsWithDefaults(t *testing.T) {
	r, _, repo, _ := setupTestRouter(t)
	repo.sounds["a"] = Sound{ID: "a", ServerID: "srv-a", Name: "Buzina"}
	groups := listMine(t, r)
	if len(groups) != 2 || groups[0].ServerID != DefaultServerID || groups[0].ServerName != "Salinha" || groups[1].ServerID != "srv-a" {
		t.Fatalf("groups = %+v", groups)
	}
	if len(groups[0].Sounds) != len(defaults.sounds) {
		t.Fatalf("sons padrão = %d, want %d", len(groups[0].Sounds), len(defaults.sounds))
	}
}

// O arquivo do som padrão vem do binário: nada em uploads nem no banco.
func TestServeDefaultSound(t *testing.T) {
	r, _, _, _ := setupTestRouter(t)
	first := defaults.sounds[0]
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/soundboard/"+first.ID+"/file?token=tok-outsider", nil))
	if w.Code != http.StatusOK || w.Header().Get("Content-Type") != "audio/mpeg" || int64(w.Body.Len()) != first.SizeBytes {
		t.Fatalf("status = %d, tipo = %q, bytes = %d (want %d)", w.Code, w.Header().Get("Content-Type"), w.Body.Len(), first.SizeBytes)
	}
	w = httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/soundboard/"+first.ID+"/file", nil))
	if w.Code != http.StatusUnauthorized {
		t.Fatalf("sem token: status = %d, want 401", w.Code)
	}
}

// Qualquer pessoa favorita o som padrão, sem ser membro de servidor nenhum.
func TestFavoriteDefaultSound(t *testing.T) {
	r, _, favs := setupFavorites(t)
	som := defaults.sounds[0]
	favs.sounds.sounds[som.ID] = som
	if w, list := favRequest(t, r, http.MethodPut, "/"+som.ID, favOutsider); w.Code != http.StatusOK || len(list) != 1 {
		t.Fatalf("PUT = %d %s", w.Code, w.Body.String())
	}
}

// Ninguém edita nem apaga o som padrão, nem chamando a rota com o id "salinha".
func TestDefaultSoundIsNotManageable(t *testing.T) {
	r, _, repo, _ := setupTestRouter(t)
	som := defaults.sounds[0]
	repo.sounds[som.ID] = som
	for _, serverID := range []string{DefaultServerID, "srv-1"} {
		if w := patchExpression(r, "mod-1", serverID, som.ID, `{"name":"outro"}`); w.Code != http.StatusNotFound {
			t.Errorf("PATCH em %s = %d, want 404", serverID, w.Code)
		}
		req := httptest.NewRequest(http.MethodDelete, "/api/servers/"+serverID+"/soundboard/"+som.ID, nil)
		req.Header.Set("X-User-ID", "mod-1")
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if w.Code != http.StatusNotFound {
			t.Errorf("DELETE em %s = %d, want 404", serverID, w.Code)
		}
	}
}

func TestCallLookupMarksDefault(t *testing.T) {
	repo := newFakeRepo()
	som := defaults.sounds[0]
	repo.sounds[som.ID] = som
	repo.sounds["a"] = Sound{ID: "a", ServerID: "srv-a"}
	lookup := NewCallLookup(repo, nil, nil)
	for id, want := range map[string]bool{som.ID: true, "a": false} {
		if got, err := lookup.FindSound(context.Background(), id); err != nil || got.Default != want {
			t.Errorf("FindSound(%s).Default = %v (%v), want %v", id, got.Default, err, want)
		}
	}
}

func listMine(t *testing.T, r http.Handler) []ServerSounds {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, "/api/soundboard", nil)
	req.Header.Set("X-User-ID", "user-1")
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	var groups []ServerSounds
	if err := json.Unmarshal(w.Body.Bytes(), &groups); err != nil || w.Code != http.StatusOK {
		t.Fatalf("status = %d, body = %s (%v)", w.Code, w.Body.String(), err)
	}
	return groups
}
