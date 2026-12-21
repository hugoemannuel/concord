package serverprofile

import (
	"os"
	"path"
	"strings"
)

// O banner pode ser GIF ou WEBP animado (ADR 0114). Quem diz que ele anima é o
// servidor: há um quadro parado guardado com o mesmo id. A URL é a mesma de uma
// imagem comum, então o app antigo mostra o banner (animando sempre).

// animatedPrefix: como o upload do avatar marca o que anima (user.ProfileHandler).
const animatedPrefix = "a_"

// StillLookup: a imagem com esse id tem quadro parado (= ela anima).
type StillLookup func(id string) bool

// StillFiles confere na pasta dos quadros parados.
func StillFiles(files interface {
	Open(id string) (*os.File, error)
}) StillLookup {
	return func(id string) bool {
		f, err := files.Open(id)
		if err != nil {
			return false
		}
		f.Close()
		return true
	}
}

// uploadedImage separa o id e se anima da URL que o upload gerou.
func uploadedImage(url string) (id string, animated bool) {
	return strings.CutPrefix(path.Base(url), animatedPrefix)
}

// SetStills liga a conferência dos quadros parados (no boot).
func (s *Service) SetStills(stills StillLookup) { s.stills = stills }

func (s *Service) animates(image string) bool {
	return image != "" && s.stills != nil && s.stills(path.Base(image))
}

// markAnimated põe em Banner.Animated o que o servidor sabe (o que veio do app
// não conta) e recusa imagem animada na faixa e no fundo.
func (s *Service) markAnimated(patch Patch) (Patch, error) {
	if patch.Strip != nil && s.animates(patch.Strip.Image) {
		return patch, invalid("a faixa não aceita imagem animada")
	}
	if patch.Theme != nil && s.animates(patch.Theme.Image) {
		return patch, invalid("o fundo não aceita imagem animada")
	}
	if patch.Banner != nil {
		banner := *patch.Banner
		banner.Animated = s.animates(banner.Image)
		patch.Banner = &banner
	}
	return patch, nil
}
