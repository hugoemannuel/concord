package mcp

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"mime/multipart"
	"net/http"
	"net/textproto"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"time"

	"gin-quickstart/backend/internal/apiaccess"
	"gin-quickstart/backend/internal/apicredential"
)

const (
	// maxAPIResponse: uma resposta da API maior que isso não vai para a IA.
	maxAPIResponse = 8 << 20
	// Limite de pedidos: espera curta a ferramenta faz sozinha, até este total.
	maxSingleWait = 6 * time.Second
	maxTotalWait  = 60 * time.Second
)

// caller faz os pedidos de uma chamada de ferramenta, sempre como a pessoa: a
// credencial vai no contexto (apiaccess.WithPrincipal) e passa pela mesma tabela
// de rotas, pelos mesmos escopos e pelos mesmos limites do app.
type caller struct {
	engine http.Handler
	images imageFetcher
	// base: o endereço público, para os que a pessoa vai copiar.
	base string
	cred apicredential.Credential
	// current confere a credencial de novo antes de cada pedido (do cache): quem
	// desliga a IA no meio de uma ferramenta comprida a para ali.
	current func(context.Context) (apicredential.Credential, error)
	turns   *turns
	// origin é o pedido que chegou pela rede: o endereço de quem chama vai junto.
	origin *http.Request
	sleep  func(context.Context, time.Duration) error
	waited time.Duration
	// routes: as que a ferramenta declarou; slash, as que o gin tem com barra no fim.
	routes []string
	slash  map[string]bool
}

// apiError é a recusa da API, com o que ela disse.
type apiError struct {
	Status int
	Code   string
	Text   string
	Fields map[string]any
}

func (e *apiError) Error() string { return strconv.Itoa(e.Status) + " " + e.Code + " " + e.Text }

func isStatus(err error, status int) bool {
	var refusal *apiError
	return errors.As(err, &refusal) && refusal.Status == status
}

func isCode(err error, code string) bool {
	var refusal *apiError
	return errors.As(err, &refusal) && refusal.Code == code
}

// get lê uma rota declarada pela ferramenta.
func (c *caller) get(ctx context.Context, route string, a args, query url.Values) (map[string]any, error) {
	value, err := c.api(ctx, "GET "+route, a, query, nil)
	return obj(value), err
}

// list lê uma rota que devolve uma lista crua.
func (c *caller) list(ctx context.Context, route string, a args, query url.Values) ([]any, error) {
	value, err := c.api(ctx, "GET "+route, a, query, nil)
	return items(value), err
}

// resolve confere que a rota está na lista da ferramenta (é dela que saem os
// escopos) e monta o caminho.
func (c *caller) resolve(route string, a args) (method, path string, err error) {
	if !slices.Contains(c.routes, route) {
		return "", "", errors.New("rota não declarada: " + route)
	}
	method, template, _ := strings.Cut(route, " ")
	path, _, err = fill(template, a)
	if c.slash[normalized(route)] {
		path += "/"
	}
	return method, path, err
}

// api faz um pedido JSON a uma rota da ferramenta. body nil = sem corpo.
func (c *caller) api(ctx context.Context, route string, a args, query url.Values, body any) (any, error) {
	method, path, err := c.resolve(route, a)
	if err != nil {
		return nil, err
	}
	var raw []byte
	if body != nil {
		var err error
		if raw, err = json.Marshal(body); err != nil {
			return nil, err
		}
	}
	return c.retry(ctx, method, path, query, "application/json", raw)
}

// upload manda um arquivo por multipart, com os campos extras.
func (c *caller) upload(ctx context.Context, route string, a args, query url.Values, file image, fields map[string]string) (any, error) {
	_, path, err := c.resolve(route, a)
	if err != nil {
		return nil, err
	}
	var buf bytes.Buffer
	form := multipart.NewWriter(&buf)
	for name, value := range fields {
		if err := form.WriteField(name, value); err != nil {
			return nil, err
		}
	}
	header := textproto.MIMEHeader{}
	header.Set("Content-Disposition", multipart.FileContentDisposition("file", file.name))
	header.Set("Content-Type", file.contentType)
	part, err := form.CreatePart(header)
	if err != nil {
		return nil, err
	}
	if _, err := part.Write(file.data); err != nil {
		return nil, err
	}
	if err := form.Close(); err != nil {
		return nil, err
	}
	return c.retry(ctx, http.MethodPost, path, query, form.FormDataContentType(), buf.Bytes())
}

// retry espera e tenta de novo quando a API pede para ir mais devagar e a
// espera é curta (montar um servidor são dezenas de pedidos).
func (c *caller) retry(ctx context.Context, method, path string, query url.Values, contentType string, body []byte) (any, error) {
	for {
		value, err := c.once(ctx, method, path, query, contentType, body)
		wait, slow := retryAfter(err)
		if !slow || wait > maxSingleWait || c.waited+wait > maxTotalWait {
			return value, err
		}
		c.waited += wait
		if err := c.sleep(ctx, wait); err != nil {
			return nil, err
		}
	}
}

func retryAfter(err error) (time.Duration, bool) {
	if !isCode(err, "rate_limited") && !isCode(err, "slowmode") {
		return 0, false
	}
	var refusal *apiError
	errors.As(err, &refusal)
	seconds, ok := refusal.Fields["retry_after"].(float64)
	return time.Duration(seconds * float64(time.Second)), ok
}

func (c *caller) once(ctx context.Context, method, path string, query url.Values, contentType string, body []byte) (any, error) {
	status, header, data, err := c.raw(ctx, method, path, query, contentType, body)
	if err != nil {
		return nil, err
	}
	var value any
	if len(data) > 0 && json.Unmarshal(data, &value) != nil {
		value = nil
	}
	if status >= 400 {
		return nil, newAPIError(status, header, value)
	}
	return value, nil
}

func newAPIError(status int, header http.Header, value any) *apiError {
	fields, _ := value.(map[string]any)
	e := &apiError{Status: status, Fields: fields, Text: str(fields, "error"), Code: str(fields, "code")}
	if after, err := strconv.Atoi(header.Get("Retry-After")); err == nil && fields["retry_after"] == nil {
		if e.Fields == nil {
			e.Fields = map[string]any{}
		}
		e.Fields["retry_after"] = float64(after)
	}
	return e
}

func (c *caller) raw(ctx context.Context, method, path string, query url.Values, contentType string, body []byte) (int, http.Header, []byte, error) {
	target := path
	if len(query) > 0 {
		target += "?" + query.Encode()
	}
	cred, err := c.current(ctx)
	if err != nil {
		return 0, nil, nil, err
	}
	req, err := http.NewRequestWithContext(apiaccess.WithPrincipal(ctx, cred), method, target, bytes.NewReader(body))
	if err != nil {
		return 0, nil, nil, err
	}
	req.Header.Set("Content-Type", contentType)
	req.Header.Set("User-Agent", "Salinha-MCP")
	req.Host, req.RemoteAddr = c.origin.Host, c.origin.RemoteAddr
	if forwarded := c.origin.Header.Values("X-Forwarded-For"); len(forwarded) > 0 {
		req.Header["X-Forwarded-For"] = forwarded
	}
	rec := &recorder{header: http.Header{}, status: http.StatusOK}
	c.engine.ServeHTTP(rec, req)
	if err := ctx.Err(); err != nil {
		return 0, nil, nil, err
	}
	if rec.overflow {
		return 0, nil, nil, errors.New("a resposta é grande demais; peça menos itens")
	}
	return rec.status, rec.header, rec.body.Bytes(), nil
}

// recorder guarda a resposta do motor do gin.
type recorder struct {
	header   http.Header
	body     bytes.Buffer
	status   int
	wrote    bool
	overflow bool
}

func (r *recorder) Header() http.Header { return r.header }

func (r *recorder) WriteHeader(status int) {
	if !r.wrote {
		r.status, r.wrote = status, true
	}
}

func (r *recorder) Write(p []byte) (int, error) {
	r.wrote = true
	if r.body.Len()+len(p) > maxAPIResponse {
		r.overflow = true
		return 0, io.ErrShortWrite
	}
	return r.body.Write(p)
}

// Flush existe porque alguns handlers pedem.
func (r *recorder) Flush() {}

func sleepFor(ctx context.Context, d time.Duration) error {
	timer := time.NewTimer(d)
	defer timer.Stop()
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-timer.C:
		return nil
	}
}
