package user

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

// selfView: o que a própria pessoa recebe sobre a faixa e a moldura.
type selfView struct {
	NameplateMode       string  `json:"nameplate_mode"`
	NameplateURL        *string `json:"nameplate_url"`
	NameplateCustomURL  *string `json:"nameplate_custom_url"`
	AvatarDecorationID  *string `json:"avatar_decoration_id"`
	AvatarDecorationURL *string `json:"avatar_decoration_url"`
	BannerURL           *string `json:"banner_url"`
}

func decodeSelf(t *testing.T, rec *httptest.ResponseRecorder) selfView {
	t.Helper()
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d: %s", rec.Code, rec.Body.String())
	}
	var v selfView
	if err := json.Unmarshal(rec.Body.Bytes(), &v); err != nil {
		t.Fatalf("resposta inválida: %s", rec.Body.String())
	}
	return v
}

func val(s *string) string {
	if s == nil {
		return "<nil>"
	}
	return *s
}

func (e *profileEnv) setMode(t *testing.T, mode string) *httptest.ResponseRecorder {
	t.Helper()
	return e.do(t, http.MethodPut, "/api/users/me/nameplate-mode", []byte(`{"mode":"`+mode+`"}`), "application/json")
}

func TestUploadNameplateTurnsCustomOn(t *testing.T) {
	env := newProfileEnv(t)
	v := decodeSelf(t, env.upload(t, "/api/users/me/nameplate", map[string][]byte{"file": pngData()}))
	if v.NameplateMode != "custom" {
		t.Errorf("modo = %q, quer custom", v.NameplateMode)
	}
	if v.NameplateURL == nil || val(v.NameplateURL) != val(v.NameplateCustomURL) {
		t.Errorf("nameplate_url = %s, custom = %s", val(v.NameplateURL), val(v.NameplateCustomURL))
	}
	last := env.events.published[len(env.events.published)-1]
	if val(last.NameplateURL) != val(v.NameplateURL) {
		t.Errorf("user:update com faixa %s, quer %s", val(last.NameplateURL), val(v.NameplateURL))
	}
}

func TestDeleteCustomNameplateTurnsOff(t *testing.T) {
	env := newProfileEnv(t)
	decodeSelf(t, env.upload(t, "/api/users/me/nameplate", map[string][]byte{"file": pngData()}))
	v := decodeSelf(t, env.do(t, http.MethodDelete, "/api/users/me/nameplate", nil, ""))
	if v.NameplateMode != "off" || v.NameplateURL != nil || v.NameplateCustomURL != nil {
		t.Errorf("depois de apagar: %+v", v)
	}
	if n := env.fileCount(t, env.store); n != 0 {
		t.Errorf("%d arquivos sobraram", n)
	}
}

func TestBannerModeUsesBannerAndKeepsCustom(t *testing.T) {
	env := newProfileEnv(t)
	decodeSelf(t, env.upload(t, "/api/users/me/banner", map[string][]byte{"file": pngData()}))
	custom := decodeSelf(t, env.upload(t, "/api/users/me/nameplate", map[string][]byte{"file": pngData()})).NameplateCustomURL
	v := decodeSelf(t, env.setMode(t, "banner"))
	if v.NameplateMode != "banner" || val(v.NameplateURL) != val(v.BannerURL) {
		t.Errorf("modo banner: %+v (banner %s)", v, val(v.BannerURL))
	}
	if val(v.NameplateCustomURL) != val(custom) {
		t.Errorf("imagem própria perdida: %s, quer %s", val(v.NameplateCustomURL), val(custom))
	}
	after := decodeSelf(t, env.do(t, http.MethodDelete, "/api/users/me/nameplate", nil, ""))
	if after.NameplateMode != "banner" || val(after.NameplateURL) != val(after.BannerURL) {
		t.Errorf("apagar a imagem própria no modo banner: %+v", after)
	}
}

func TestNameplateModeRejectsInvalid(t *testing.T) {
	env := newProfileEnv(t)
	if rec := env.setMode(t, "custom"); rec.Code != http.StatusBadRequest {
		t.Errorf("custom sem imagem: status %d", rec.Code)
	}
	if rec := env.setMode(t, "x"); rec.Code != http.StatusBadRequest {
		t.Errorf("modo x: status %d", rec.Code)
	}
	if rec := env.setMode(t, "banner"); rec.Code != http.StatusOK {
		t.Errorf("banner sem banner deveria valer: status %d", rec.Code)
	}
}

func TestSetDecorationPresetAndDelete(t *testing.T) {
	env := newProfileEnv(t)
	if rec := env.do(t, http.MethodPost, "/api/users/me/decoration", nil, ""); rec.Code != http.StatusNotFound {
		t.Errorf("POST upload antigo deveria sumir: status %d", rec.Code)
	}
	if rec := env.do(t, http.MethodPut, "/api/users/me/decoration", []byte(`{"preset_id":"invalido"}`), "application/json"); rec.Code != http.StatusBadRequest {
		t.Errorf("preset inválido: status %d", rec.Code)
	}
	if rec := env.do(t, http.MethodPut, "/api/users/me/decoration", []byte(`{`), "application/json"); rec.Code != http.StatusBadRequest {
		t.Errorf("json inválido: status %d", rec.Code)
	}
	v := decodeSelf(t, env.do(t, http.MethodPut, "/api/users/me/decoration", []byte(`{"preset_id":"fumaca_neon"}`), "application/json"))
	if val(v.AvatarDecorationID) != "fumaca_neon" || val(v.AvatarDecorationURL) != "/api/decorations/a_fumaca_neon?v=2" {
		t.Errorf("moldura = id=%s url=%s", val(v.AvatarDecorationID), val(v.AvatarDecorationURL))
	}
	last := env.events.published[len(env.events.published)-1]
	if val(last.AvatarDecorationURL) != val(v.AvatarDecorationURL) {
		t.Errorf("user:update sem a moldura")
	}
	off := decodeSelf(t, env.do(t, http.MethodDelete, "/api/users/me/decoration", nil, ""))
	if off.AvatarDecorationID != nil || off.AvatarDecorationURL != nil {
		t.Errorf("moldura não saiu: %s", val(off.AvatarDecorationURL))
	}
	vStatic := decodeSelf(t, env.do(t, http.MethodPut, "/api/users/me/decoration", []byte(`{"preset_id":"anel_dourado"}`), "application/json"))
	if val(vStatic.AvatarDecorationURL) != "/api/decorations/anel_dourado?v=2" {
		t.Errorf("estática = %s", val(vStatic.AvatarDecorationURL))
	}
	cleared := decodeSelf(t, env.do(t, http.MethodPut, "/api/users/me/decoration", []byte(`{"preset_id":""}`), "application/json"))
	if cleared.AvatarDecorationID != nil || cleared.AvatarDecorationURL != nil {
		t.Errorf("string vazia deveria limpar: %+v", cleared)
	}
}

func TestReplaceNameplateRemovesOldFile(t *testing.T) {
	env := newProfileEnv(t)
	decodeSelf(t, env.upload(t, "/api/users/me/nameplate", map[string][]byte{"file": pngData()}))
	decodeSelf(t, env.upload(t, "/api/users/me/nameplate", map[string][]byte{"file": pngData()}))
	if n := env.fileCount(t, env.store); n != 1 {
		t.Errorf("%d arquivos, quer 1", n)
	}
}
