package stripe

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
)

// qrMaxBytes: o QR do Pix tem uns 1 KB (PNG 480x480, 1 bit); bem mais que
// isso não é o QR.
const qrMaxBytes = 256 << 10

var pngMagic = []byte("\x89PNG\r\n\x1a\n")

// QRCodePNG baixa a imagem do QR do Pix (image_url_png) uma vez, para o
// servidor entregar ao app (que não carrega imagem de host de fora). Só
// aceita https num host do Stripe e só devolve PNG. A chave não vai junto:
// a imagem é pública.
func (c *Client) QRCodePNG(ctx context.Context, raw string) ([]byte, error) {
	u, err := url.Parse(raw)
	if err != nil || !c.qrURLOK(u) {
		return nil, errors.New("stripe: endereço do QR fora do Stripe")
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u.String(), nil)
	if err != nil {
		return nil, fmt.Errorf("stripe: QR: %w", err)
	}
	res, err := c.http.Do(req)
	if err != nil {
		return nil, fmt.Errorf("stripe: QR: %w", err)
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("stripe: QR: HTTP %d", res.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, qrMaxBytes+1))
	switch {
	case err != nil:
		return nil, fmt.Errorf("stripe: QR: %w", err)
	case len(body) > qrMaxBytes:
		return nil, errors.New("stripe: QR grande demais")
	case !bytes.HasPrefix(body, pngMagic):
		return nil, errors.New("stripe: QR não é PNG")
	}
	return body, nil
}

// qrURLOK: https num host do Stripe (stripe.com ou *.stripe.com), ou o
// mesmo endereço da API configurada (o servidor falso dos testes).
func (c *Client) qrURLOK(u *url.URL) bool {
	if base, err := url.Parse(c.base); err == nil && u.Scheme == base.Scheme && u.Host == base.Host {
		return true
	}
	host := u.Hostname()
	return u.Scheme == "https" && (host == "stripe.com" || strings.HasSuffix(host, ".stripe.com"))
}
