package stickerpack

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"testing"
	"time"

	"gin-quickstart/backend/internal/sticker"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

func aberta(time.Time) bool  { return true }
func fechada(time.Time) bool { return false }

func natalCom(s Season) *Packs { return New(map[string]Season{Natal: s}, nil) }

// Cada figurinha tem id próprio, nome que cabe e um webp leve no binário.
func TestCatalogo(t *testing.T) {
	packs := natalCom(aberta)
	list := packs.Available()
	if len(list) != 1 || list[0].Name != "Natal" || len(list[0].Stickers) != 12 {
		t.Fatalf("pacotes = %+v", list)
	}
	var ids []string
	for _, s := range list[0].Stickers {
		if uuid.Validate(s.ID) != nil || slices.Contains(ids, s.ID) {
			t.Errorf("%s: id inválido ou repetido %q", s.Name, s.ID)
		}
		ids = append(ids, s.ID)
		if n := len([]rune(s.Name)); n == 0 || n > sticker.MaxNameRunes {
			t.Errorf("%q: nome com %d letras", s.Name, n)
		}
		found, data, ok := packs.PackFile(s.ID)
		if !ok || found.Name != s.Name || !bytes.Equal(data[8:12], []byte("WEBP")) {
			t.Errorf("%s: sem webp", s.Name)
		}
		if s.SizeBytes != int64(len(data)) || len(data) > 60<<10 {
			t.Errorf("%s: %d bytes (arquivo de %d)", s.Name, s.SizeBytes, len(data))
		}
	}
}

func TestTemporada(t *testing.T) {
	agora := time.Date(2026, 12, 24, 0, 0, 0, 0, time.UTC)
	var visto time.Time
	packs := New(map[string]Season{Natal: func(now time.Time) bool { visto = now; return true }}, func() time.Time { return agora })
	if !packs.Open(Natal) || !visto.Equal(agora) {
		t.Errorf("aberta: a temporada devia ser conferida em %v, foi em %v", agora, visto)
	}
	if packs.Open("pascoa") {
		t.Error("pacote sem temporada ligada fica fechado")
	}
	fora := natalCom(fechada)
	if fora.Open(Natal) || len(fora.Available()) != 0 {
		t.Error("fora da temporada nada aparece")
	}
	id := natalCom(aberta).Available()[0].Stickers[0].ID
	if _, _, ok := fora.PackFile(id); !ok {
		t.Error("o arquivo continua no ar fora da temporada (mensagens antigas)")
	}
	if _, _, ok := fora.PackFile(uuid.NewString()); ok {
		t.Error("id desconhecido não é de pacote")
	}
}

func TestListar(t *testing.T) {
	gin.SetMode(gin.TestMode)
	listar := func(s Season, status int) []Pack {
		t.Helper()
		r := gin.New()
		Routes(r.Group("/api"), NewHandler(natalCom(s)), func(c *gin.Context) {
			if c.GetHeader("X-User") == "" {
				c.AbortWithStatus(http.StatusUnauthorized)
			}
		})
		req := httptest.NewRequest(http.MethodGet, "/api/stickers/packs", nil)
		if status == http.StatusOK {
			req.Header.Set("X-User", "ana")
		}
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		if rec.Code != status {
			t.Fatalf("status = %d, quer %d", rec.Code, status)
		}
		if status != http.StatusOK {
			return nil
		}
		var packs []Pack
		if err := json.Unmarshal(rec.Body.Bytes(), &packs); err != nil || packs == nil {
			t.Fatalf("corpo %q: %v", rec.Body.String(), err)
		}
		return packs
	}
	if got := listar(aberta, http.StatusOK); len(got) != 1 || got[0].ID != Natal || got[0].Stickers[0].Name == "" {
		t.Errorf("na temporada: %+v", got)
	}
	if got := listar(fechada, http.StatusOK); len(got) != 0 {
		t.Errorf("fora da temporada: %+v", got)
	}
	listar(aberta, http.StatusUnauthorized)
}
