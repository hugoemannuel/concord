package mcp

import (
	"context"
	"encoding/base64"
	"errors"
	"io"
	"net/http"
	"net/url"
	"path"
	"strings"
	"time"
)

const (
	// maxImage: o maior upload de imagem do app.
	maxImage     = 10 << 20
	imageTimeout = 15 * time.Second
)

// imageFetcher busca na internet com o cliente blindado contra a rede interna
// (linkpreview.SafeClient).
type imageFetcher interface {
	Open(ctx context.Context, raw string) (io.ReadCloser, error)
}

type image struct {
	name        string
	contentType string
	data        []byte
}

// imageParam: como a IA manda uma imagem para qualquer ferramenta.
func imageParam(name, desc string) param {
	return text(name, strings.TrimSpace(desc+" https ou data:image/png;base64,…"))
}

// sendImage busca a imagem e a entrega a use, com uma vaga na mão do começo ao
// fim: são até 10 MB na memória por imagem, numa máquina pequena.
func (c *caller) sendImage(ctx context.Context, raw string, use func(image) (any, error)) (any, error) {
	release, err := c.turns.image(ctx, c.cred.UserID)
	if err != nil {
		return nil, err
	}
	defer release()
	img, err := c.image(ctx, raw)
	if err != nil {
		return nil, err
	}
	return use(img)
}

// image busca a imagem que a pessoa apontou. O tipo sai dos bytes: a rota que
// recebe confere de novo.
func (c *caller) image(ctx context.Context, raw string) (image, error) {
	data, err := c.imageBytes(ctx, raw)
	if err != nil {
		return image{}, err
	}
	if len(data) == 0 || len(data) > maxImage {
		return image{}, errors.New("a imagem está vazia ou passa de 10 MB")
	}
	kind := http.DetectContentType(data)
	if !strings.HasPrefix(kind, "image/") {
		return image{}, errors.New("o endereço não é de uma imagem; mande o link direto do arquivo (png, jpg, gif ou webp)")
	}
	return image{name: imageName(raw, kind), contentType: kind, data: data}, nil
}

func (c *caller) imageBytes(ctx context.Context, raw string) ([]byte, error) {
	if rest, ok := strings.CutPrefix(raw, "data:"); ok {
		_, encoded, found := strings.Cut(rest, ";base64,")
		data, err := base64.StdEncoding.DecodeString(encoded)
		if !found || err != nil {
			return nil, errors.New("a imagem em data: precisa estar em base64 (data:image/png;base64,…)")
		}
		return data, nil
	}
	ctx, cancel := context.WithTimeout(ctx, imageTimeout)
	defer cancel()
	body, err := c.images.Open(ctx, raw)
	if err != nil {
		return nil, errors.New("não deu para baixar a imagem; confira se o endereço é público e abre sem login")
	}
	defer body.Close()
	data, err := io.ReadAll(io.LimitReader(body, maxImage+1))
	if err != nil {
		return nil, errors.New("a imagem parou de baixar no meio; tente de novo")
	}
	return data, nil
}

func imageName(raw, kind string) string {
	extension := strings.TrimPrefix(kind, "image/")
	if u, err := url.Parse(raw); err == nil && u.Scheme != "data" {
		if base := path.Base(u.Path); strings.Contains(base, ".") && len(base) <= 100 {
			return base
		}
	}
	return "imagem." + extension
}
