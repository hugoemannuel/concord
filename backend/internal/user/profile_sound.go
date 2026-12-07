package user

import (
	"errors"
	"strconv"
	"strings"

	"github.com/google/uuid"
)

// Sons do perfil: clipes curtos que tocam na call para os outros (como o
// "entrance sound" do Discord). Cada tipo tem a sua pasta na mídia do perfil
// (fora da limpeza dos anexos) e a sua rota; os limites são os mesmos.
type SoundKind struct {
	// Dir: a pasta dentro da mídia do perfil e o caminho público do arquivo
	// (GET /api/<Dir>/:id).
	Dir string
	// route: POST/DELETE /users/me/<route>.
	route string
}

// EntranceSound toca para quem já está na call quando a pessoa entra.
var EntranceSound = SoundKind{Dir: "entrance-sounds", route: "entrance-sound"}

// ExitSound toca para quem continua na call quando a pessoa sai.
var ExitSound = SoundKind{Dir: "exit-sounds", route: "exit-sound"}

// LiveSound toca para quem está na call quando a pessoa abre transmissão.
var LiveSound = SoundKind{Dir: "live-sounds", route: "live-sound"}

const (
	// MaxProfileSoundBytes: 2 MB cabem 5 s até de WAV sem compressão.
	MaxProfileSoundBytes int64 = 2 << 20

	// Mesmo piso da mesa de áudio (0,1 s), teto bem menor: é um aviso, não um
	// áudio para ouvir.
	MinProfileSoundMs = 100
	MaxProfileSoundMs = 5_000
)

var ErrInvalidSoundDuration = errors.New("o som precisa ter entre 0,1 s e 5 s")

// parseSoundDuration confere a duração que o app mediu (como na mesa de
// áudio, o servidor não decodifica o áudio).
func parseSoundDuration(raw string) (int, error) {
	ms, err := strconv.Atoi(strings.TrimSpace(raw))
	if err != nil || ms < MinProfileSoundMs || ms > MaxProfileSoundMs {
		return 0, ErrInvalidSoundDuration
	}
	return ms, nil
}

// path é o prefixo da URL guardada no usuário.
func (k SoundKind) path() string { return "/api/" + k.Dir + "/" }

// url é a URL guardada na coluna do som.
func (k SoundKind) url(id string) string { return k.path() + id }

// parseSoundID aceita só UUID canônico (o nome do arquivo no disco).
func parseSoundID(raw string) (string, bool) {
	parsed, err := uuid.Parse(raw)
	if err != nil || parsed.String() != raw {
		return "", false
	}
	return raw, true
}

// idFromURL acha o arquivo de uma URL salva (para apagar na troca).
func (k SoundKind) idFromURL(url *string) (string, bool) {
	if url == nil {
		return "", false
	}
	raw, found := strings.CutPrefix(*url, k.path())
	if !found {
		return "", false
	}
	return parseSoundID(raw)
}
