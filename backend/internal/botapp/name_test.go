package botapp

import (
	"errors"
	"strings"
	"testing"
)

func TestNomeNaoImitaOsBotsDaSalinhaNemOTime(t *testing.T) {
	team := []string{"nico_dev", "Nícolas"}
	for _, name := range []string{
		"Maestro", "maestro 2", "M4estr0", "m a e s t r o", "Máestro", "Маestro", "𝓜𝓪𝓮𝓼𝓽𝓻𝓸", "Ｍａｅｓｔｒｏ",
		"Salinha Bot", "SalinhaBot", "5al1nha", "Sa|inha", "Equipe da Salinha", "nico dev", "NICO_DEV", "Nicolas", "N1colas",
	} {
		if _, err := cleanName(name, team); !errors.Is(err, ErrReservedName) {
			t.Errorf("cleanName(%q) = %v; quer ErrReservedName", name, err)
		}
	}
	for _, name := range []string{"Ajudante", "Bot da Ana", "RPG do Nicolas Cage", "🎲 Dados"} {
		if _, err := cleanName(name, team); err != nil {
			t.Errorf("cleanName(%q) = %v", name, err)
		}
	}
	for _, name := range []string{"", "   ", strings.Repeat("a", 33), "a\u200bb"} {
		if _, err := cleanName(name, nil); !errors.Is(err, ErrInvalidName) {
			t.Errorf("cleanName(%q) = %v; quer ErrInvalidName", name, err)
		}
	}
}

func TestUsername(t *testing.T) {
	for name, want := range map[string]string{
		"Bot da Ana": "bot_da_ana", "Ação & Reação!": "acao_reacao", "🎲": "bot_", "X": "bot_x",
		strings.Repeat("abcde ", 8): "abcde_abcde_abcde_abcde",
	} {
		if got := usernameFrom(name); got != want {
			t.Errorf("usernameFrom(%q) = %q; quer %q", name, got, want)
		}
	}
	for username, want := range map[string]error{
		"dados_bot": nil, "ab": ErrInvalidUsername, "com espaço": ErrInvalidUsername, "everyone": ErrReservedName, "ma3str0": ErrReservedName,
	} {
		if err := checkUsername(username, nil); !errors.Is(err, want) {
			t.Errorf("checkUsername(%q) = %v; quer %v", username, err, want)
		}
	}
}

func TestEnderecoDasInteracoes(t *testing.T) {
	for _, raw := range []string{"http://a.com", "https://", "ftp://a.com", "javascript:alert(1)", "https://u:s@a.com", "https://a.com/" + strings.Repeat("a", 2048), "://"} {
		if _, err := cleanURL(raw); !errors.Is(err, ErrInvalidURL) {
			t.Errorf("cleanURL(%.30q) = %v; quer ErrInvalidURL", raw, err)
		}
	}
	if got, err := cleanURL(" https://a.com/x?y=1 "); err != nil || *got != "https://a.com/x?y=1" {
		t.Errorf("cleanURL = %v, %v", got, err)
	}
	if got, err := cleanURL("  "); err != nil || got != nil {
		t.Errorf("vazio = %v, %v; quer nil", got, err)
	}
	if _, err := cleanDescription(strings.Repeat("ç", 401)); !errors.Is(err, ErrInvalidDescription) {
		t.Errorf("descrição longa: %v", err)
	}
}
