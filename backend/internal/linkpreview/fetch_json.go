package linkpreview

import (
	"context"
	"errors"
	"io"
	"mime"
	"net/http"
	"strconv"
	"strings"
	"time"
)

var (
	ErrNotJSON  = errors.New("a resposta não é JSON")
	ErrTooLarge = errors.New("a resposta é grande demais")
)

// FetchJSON busca um documento JSON com a regra do SafeClient e sem seguir
// redirecionamento: quem lê confia no documento por ele estar naquele endereço.
// maxAge é o Cache-Control da resposta (0 = não disse).
func (c *SafeClient) FetchJSON(ctx context.Context, raw string, limit int64) (body []byte, maxAge time.Duration, err error) {
	direct := *c.http
	direct.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	resp, err := (&SafeClient{http: &direct, ports: c.ports}).get(ctx, raw, "application/json")
	if err != nil {
		return nil, 0, err
	}
	defer resp.Body.Close()
	mt, _, err := mime.ParseMediaType(resp.Header.Get("Content-Type"))
	if err != nil || (mt != "application/json" && !strings.HasSuffix(mt, "+json")) {
		return nil, 0, ErrNotJSON
	}
	body, err = io.ReadAll(io.LimitReader(resp.Body, limit+1))
	if err != nil {
		return nil, 0, err
	}
	if int64(len(body)) > limit {
		return nil, 0, ErrTooLarge
	}
	return body, cacheAge(resp.Header.Get("Cache-Control")), nil
}

// cacheAge lê o max-age; no-store e no-cache valem 0.
func cacheAge(header string) time.Duration {
	age := time.Duration(0)
	for _, part := range strings.Split(strings.ToLower(header), ",") {
		name, value, _ := strings.Cut(strings.TrimSpace(part), "=")
		switch name {
		case "no-store", "no-cache":
			return 0
		case "max-age":
			if n, err := strconv.ParseUint(value, 10, 31); err == nil {
				age = time.Duration(n) * time.Second
			}
		}
	}
	return age
}
