package gamesuggestion

import (
	"slices"
	"testing"
	"time"
)

func TestSplitGames(t *testing.T) {
	casos := map[string][]string{
		"Minecraft":                                   {"Minecraft"},
		"Roblox, Minecraft e free fire":               {"Roblox", "Minecraft", "free fire"},
		"Minecraft é Roblox":                          {"Minecraft", "Roblox"},
		"Blox fruits , free fire , GTA 5 e Minecraft": {"Blox fruits", "free fire", "GTA 5", "Minecraft"},
		"Roblox / Terraria; Valorant + CS2":           {"Roblox", "Terraria", "Valorant", "CS2"},
		"roblox, armsx2, gta,":                        {"roblox", "armsx2", "gta"},
		"Among Us ou Fall Guys":                       {"Among Us", "Fall Guys"},
		"  ":                                          nil,
	}
	for in, want := range casos {
		if got := splitGames(in); !slices.Equal(got, want) {
			t.Errorf("splitGames(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestGameKey(t *testing.T) {
	casos := map[string]string{
		"Minecraft":         "minecraft",
		"Mine craft":        "minecraft",
		"MINECRAFT bedrock": "minecraft", // apelido: é o mesmo jogo
		"Ff":                "freefire",
		"Free Fire":         "freefire",
		"Pokémon":           "pokemon",
		"CS 2":              "cs2",
		"Counter-Strike 2":  "cs2",
		"GTA 5":             "gtav",
		"GTA V":             "gtav",
		"!!!":               "",
	}
	for in, want := range casos {
		if got := gameKey(in); got != want {
			t.Errorf("gameKey(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestSameGameTypo(t *testing.T) {
	casos := []struct {
		a, b string
		want bool
	}{
		{"roblox", "robolx", true},   // letras trocadas
		{"roblox", "roblo", true},    // faltou uma
		{"amongus", "amongue", true}, // uma diferente
		{"minecraft", "minecraft", true},
		{"halo3", "halo4", false}, // número diferente é outro jogo
		{"dota", "data", false},   // nome curto: não arrisca
		{"fortnite", "valorant", false},
		{"roblox", "robloxxxx", false},
	}
	for _, c := range casos {
		if got := sameGameTypo(c.a, c.b); got != c.want {
			t.Errorf("sameGameTypo(%q, %q) = %v, want %v", c.a, c.b, got, c.want)
		}
	}
}

func sug(user, game string, minutesAgo int) Suggestion {
	at := time.Date(2026, 12, 23, 18, 0, 0, 0, time.UTC).Add(-time.Duration(minutesAgo) * time.Minute)
	return Suggestion{ID: user + game, Game: game, UserID: "id-" + user, Username: user, DisplayName: "Nome " + user, CreatedAt: at}
}

func TestGroupSuggestions(t *testing.T) {
	// Do mais novo ao mais antigo, como o banco devolve.
	list := []Suggestion{
		sug("ana", "Roblox, Minecraft e free fire", 1),
		sug("bia", "Fortnite Minecraft", 2), // só espaço, mas os dois são jogos conhecidos
		sug("caio", "Robolx", 3),            // erro de digitação
		sug("ana", "minecraft", 4),          // a mesma pessoa de novo
		sug("duda", "Ff", 5),                // apelido
		sug("edu", "Roblox Studio", 6),      // "Studio" não é um jogo: fica inteiro
		sug("fabi", "Fortnite", 7),
		sug("gabi", "Mine craft", 8),
		sug("hugo", "Roblox", 9),
	}
	groups := groupSuggestions(list)
	byGame := map[string]GameGroup{}
	for _, g := range groups {
		byGame[g.Game] = g
	}

	mine := byGame["Minecraft"]
	if mine.People != 3 || mine.Requests != 4 {
		t.Fatalf("Minecraft = %d pessoas / %d pedidos, want 3 / 4 (%+v)", mine.People, mine.Requests, mine)
	}
	if !slices.Equal(mine.Spellings, []string{"Mine craft"}) {
		t.Errorf("outras grafias do Minecraft = %q", mine.Spellings)
	}
	if got := usernames(mine.Suggesters); !slices.Equal(got, []string{"ana", "bia", "gabi"}) {
		t.Errorf("quem pediu Minecraft (mais recente primeiro) = %q", got)
	}
	if !mine.LastAt.Equal(list[0].CreatedAt) {
		t.Errorf("último pedido = %v", mine.LastAt)
	}

	roblox := byGame["Roblox"]
	if roblox.People != 3 || !slices.Equal(roblox.Spellings, []string{"Robolx"}) {
		t.Errorf("Roblox = %+v, want 3 pessoas e a grafia Robolx", roblox)
	}
	if byGame["Fortnite"].People != 2 {
		t.Errorf("Fortnite = %+v, want 2 pessoas", byGame["Fortnite"])
	}
	if ff := byGame["Free fire"]; ff.People != 2 || !slices.Equal(ff.Spellings, []string{"Ff"}) {
		t.Errorf("Free Fire = %+v, want 2 pessoas (com o Ff)", ff)
	}
	if byGame["Roblox Studio"].People != 1 {
		t.Errorf("Roblox Studio virou outra coisa: %+v", groups)
	}

	// Ordem: mais pessoas primeiro; depois mais pedidos; depois o pedido mais recente.
	order := []string{}
	for _, g := range groups {
		order = append(order, g.Game)
	}
	want := []string{"Minecraft", "Roblox", "Free fire", "Fortnite", "Roblox Studio"}
	if !slices.Equal(order, want) {
		t.Errorf("ordem = %q, want %q", order, want)
	}
}

func TestGroupSuggestionsLimitaQuemPediu(t *testing.T) {
	var list []Suggestion
	for i := 0; i < maxSuggesters+10; i++ {
		list = append(list, sug("p"+string(rune('a'+i%26))+string(rune('a'+i/26)), "Roblox", i))
	}
	g := groupSuggestions(list)[0]
	if g.People != maxSuggesters+10 || len(g.Suggesters) != maxSuggesters {
		t.Fatalf("pessoas = %d, lista = %d; want %d e %d", g.People, len(g.Suggesters), maxSuggesters+10, maxSuggesters)
	}
}

func TestGroupSuggestionsVazio(t *testing.T) {
	if got := groupSuggestions(nil); got == nil || len(got) != 0 {
		t.Fatalf("groupSuggestions(nil) = %#v, want lista vazia (vira [] no JSON)", got)
	}
}

func usernames(people []Person) []string {
	out := []string{}
	for _, p := range people {
		out = append(out, p.Username)
	}
	return out
}
