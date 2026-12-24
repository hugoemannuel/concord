package botapp

import (
	"context"
	"errors"
	"net/url"
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"

	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/user"
)

// Nome do bot: as regras de qualquer nome, mais não se passar pelos bots da
// Salinha nem por alguém do time.

var usernamePattern = regexp.MustCompile(`^[a-zA-Z0-9_]{3,32}$`)

const maxName = 32

// reserved: contidos em qualquer parte do nome, já dobrados por fold.
var reserved = []string{fold("maestro"), fold("salinha")}

// lookalikes: letras e números usados no lugar de outra letra. Todos os valores
// são minúsculos sem acento; "l" e "1" viram "i" (fold faz o mesmo com o "l").
var lookalikes = expandLookalikes(map[string]string{
	"a": "áàâãäåāăąǎ4@аαä", "b": "8вβ", "c": "çćčсϲ", "d": "ďԁ", "e": "éèêëēęě3€еεё", "g": "ğɡ", "h": "нһ",
	"i": "íìîïīıįl1|!іιӏ", "k": "кκ", "m": "мμ", "n": "ñńňηп", "o": "óòôõöøō0оοσ", "p": "рρ",
	"r": "řгʀ", "s": "śšşș5$ѕ", "t": "ťțţ7тτ", "u": "úùûüūůυ", "v": "ν", "x": "хχ", "y": "ýÿуγ", "z": "žźż2",
})

func expandLookalikes(groups map[string]string) map[rune]rune {
	m := map[rune]rune{}
	for to, from := range groups {
		for _, r := range from {
			m[r] = []rune(to)[0]
		}
	}
	return m
}

// plainRune traz para o alfabeto comum as letras largas (Ａ) e as matemáticas (𝐌, 𝓜).
func plainRune(r rune) rune {
	switch {
	case r >= 0xFF01 && r <= 0xFF5E:
		return r - 0xFEE0
	case r >= 0x1D400 && r <= 0x1D6A3:
		n := (r - 0x1D400) % 52
		if n < 26 {
			return 'a' + n
		}
		return 'a' + n - 26
	case r >= 0x1D7CE && r <= 0x1D7FF:
		return '0' + (r-0x1D7CE)%10
	}
	return r
}

// fold reduz o nome ao que o olho lê: minúsculas, sem acento, sem separador e com
// as letras parecidas juntas ("M4 3s-tr0" e "maestro" dão o mesmo).
func fold(name string) string {
	var b strings.Builder
	for _, r := range name {
		r = unicode.ToLower(plainRune(r))
		if to, ok := lookalikes[r]; ok {
			r = to
		}
		if unicode.IsLetter(r) || unicode.IsDigit(r) {
			b.WriteRune(r)
		}
	}
	return b.String()
}

// imitates: o nome se passa pelos bots da Salinha ou por alguém do time.
func imitates(name string, team []string) bool {
	folded := fold(name)
	for _, r := range reserved {
		if strings.Contains(folded, r) {
			return true
		}
	}
	for _, member := range team {
		if f := fold(member); f != "" && f == folded {
			return true
		}
	}
	return false
}

func cleanName(raw string, team []string) (string, error) {
	name, err := user.NormalizeName(raw, maxName)
	if err != nil {
		return "", ErrInvalidName
	}
	if imitates(name, team) {
		return "", ErrReservedName
	}
	return name, nil
}

func checkUsername(username string, team []string) error {
	if !usernamePattern.MatchString(username) {
		return ErrInvalidUsername
	}
	if user.IsReservedUsername(username) || imitates(username, team) {
		return ErrReservedName
	}
	return nil
}

// usernameFrom sugere um @ a partir do nome ("Bot da Ana" vira bot_da_ana).
func usernameFrom(name string) string {
	var b strings.Builder
	for _, r := range strings.ToLower(name) {
		if to, ok := lookalikes[r]; ok && r > unicode.MaxASCII {
			r = to
		}
		switch {
		case r <= unicode.MaxASCII && (unicode.IsLetter(r) || unicode.IsDigit(r)):
			b.WriteRune(r)
		case b.Len() > 0 && !strings.HasSuffix(b.String(), "_"):
			b.WriteByte('_')
		}
	}
	base := strings.Trim(b.String(), "_")
	if len(base) > 24 {
		base = strings.TrimRight(base[:24], "_")
	}
	if len(base) < 3 {
		return "bot_" + base
	}
	return base
}

func cleanDescription(raw string) (string, error) {
	text := strings.TrimSpace(raw)
	if utf8.RuneCountInString(text) > maxDescription || strings.ContainsRune(text, 0) {
		return "", ErrInvalidDescription
	}
	return text, nil
}

// cleanURL: só https, com host e sem usuário e senha. Quem chama o endereço
// ainda passa pelo SafeClient (nada de rede interna).
func cleanURL(raw string) (*string, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return nil, nil
	}
	u, err := url.Parse(raw)
	if err != nil || len(raw) > maxInteractionURL || u.Scheme != "https" || u.Hostname() == "" || u.User != nil {
		return nil, ErrInvalidURL
	}
	clean := u.String()
	return &clean, nil
}

// CheckNickname: o apelido de um bot num servidor segue a regra do nome dele. O de
// uma pessoa não passa por aqui.
func (s *Service) CheckNickname(ctx context.Context, userID, nickname string) error {
	if _, err := s.Store.Get(ctx, userID); errors.Is(err, ErrNotFound) {
		return nil
	} else if err != nil {
		return err
	}
	team, err := s.Store.Names(ctx, s.Team)
	if err != nil {
		return err
	}
	if imitates(nickname, team) {
		return server.ErrReservedNickname
	}
	return nil
}
