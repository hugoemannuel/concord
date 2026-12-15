package cosmetics

import (
	"strings"
	"testing"
)

func TestDecorationsCatalogCountAndUnique(t *testing.T) {
	if len(Presets) != 255 {
		t.Fatalf("Presets tem %d itens, quer 255", len(Presets))
	}
	seen := make(map[string]bool, len(Presets))
	var anim, stat int
	for _, p := range Presets {
		if p.ID == "" || p.ID == DecorationNone || strings.HasPrefix(p.ID, "a_") {
			t.Errorf("ID inválido no catálogo: %q", p.ID)
		}
		if seen[p.ID] {
			t.Errorf("ID duplicado: %q", p.ID)
		}
		seen[p.ID] = true
		if p.Animated {
			anim++
		} else {
			stat++
		}
	}
	if anim != 214 || stat != 41 {
		t.Errorf("contagem anim=%d stat=%d, quer 214 e 41", anim, stat)
	}
}

func TestValidDecorationAndURL(t *testing.T) {
	if !ValidDecoration("fumaca_neon") || !ValidDecoration("anel_dourado") || !ValidDecoration("abelhinha_mel") || !ValidDecoration("hello_kitty_laco") || !ValidDecoration("coelho_gloss_preto") || !ValidDecoration("pokemon_charizard") || !ValidDecoration("pokemon_gengar") || !ValidDecoration("natal_gorro") {
		t.Fatal("presets válidos recusados")
	}
	if ValidDecoration("none") || ValidDecoration("nao_existe") || ValidDecoration("") {
		t.Fatal("IDs inválidos aceitos em ValidDecoration")
	}
	if !ValidMemberDecoration("none") || !ValidMemberDecoration("fumaca_neon") || ValidMemberDecoration("invalido") {
		t.Fatal("ValidMemberDecoration falhou")
	}

	anim := "fumaca_neon"
	if got := DecorationURL(&anim); got == nil || *got != "/api/decorations/a_fumaca_neon?v=5" {
		t.Errorf("animada URL = %v", got)
	}
	stat := "anel_dourado"
	if got := DecorationURL(&stat); got == nil || *got != "/api/decorations/anel_dourado?v=5" {
		t.Errorf("estática URL = %v", got)
	}
	none := DecorationNone
	if got := DecorationURL(&none); got != nil {
		t.Errorf("none deveria dar nil, veio %v", *got)
	}
	if got := DecorationURL(nil); got != nil {
		t.Errorf("nil deveria dar nil, veio %v", *got)
	}
	if got := DecorationID(&none); got != nil {
		t.Errorf("DecorationID(none) = %v, quer nil", *got)
	}
	if got := DecorationID(&anim); got == nil || *got != anim {
		t.Errorf("DecorationID(anim) = %v", got)
	}
}

func TestDecorationURLExpr(t *testing.T) {
	sql := DecorationURLExpr("u.avatar_decoration_id")
	for _, want := range []string{"'anel_dourado'", "'fumaca_neon'", "/api/decorations/a_", "/api/decorations/", "?v=5"} {
		if !strings.Contains(sql, want) {
			t.Errorf("SQL sem %q: %s", want, sql)
		}
	}
}
