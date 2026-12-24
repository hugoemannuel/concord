// Package mcp é o servidor MCP da Salinha: a pessoa liga a conta a uma IA e faz
// por ela o que faz no app. Cada ferramenta vira um ou mais pedidos à própria
// API, por dentro do processo, com a credencial da pessoa (ADR 0130).
package mcp

import (
	"encoding/base64"
	"encoding/json"
	"net/http"
	"slices"
	"strings"
)

// As revisões atendidas. A moderna leva a versão em cada pedido (_meta e
// cabeçalho) e não tem sessão; as antigas começam com initialize.
const modernVersion = "2026-07-28"

var (
	legacyVersions = []string{"2025-11-25", "2025-06-18", "2025-03-26"}
	allVersions    = append([]string{modernVersion}, legacyVersions...)
)

// assumedVersion: a de quem não manda o cabeçalho (ele nasceu na 2025-06-18).
const assumedVersion = "2025-03-26"

// Códigos do JSON-RPC e os que o MCP reservou.
const (
	codeParse              = -32700
	codeInvalidRequest     = -32600
	codeMethodNotFound     = -32601
	codeInvalidParams      = -32602
	codeHeaderMismatch     = -32020
	codeUnsupportedVersion = -32022
)

const (
	metaVersion      = "io.modelcontextprotocol/protocolVersion"
	metaCapabilities = "io.modelcontextprotocol/clientCapabilities"
	metaServerInfo   = "io.modelcontextprotocol/serverInfo"
)

// request é uma mensagem JSON-RPC do programa. Sem id, é uma notificação.
type request struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Method  string          `json:"method"`
	Params  params          `json:"params"`
}

type params struct {
	Name            string                     `json:"name"`
	URI             string                     `json:"uri"`
	Arguments       map[string]any             `json:"arguments"`
	ProtocolVersion string                     `json:"protocolVersion"`
	Meta            map[string]json.RawMessage `json:"_meta"`
}

func (r request) notification() bool { return len(r.ID) == 0 }

// metaVersion: a versão que o corpo declara ("" = não declara).
func (r request) metaVersion() string {
	var v string
	_ = json.Unmarshal(r.Params.Meta[metaVersion], &v)
	return v
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	Data    any    `json:"data,omitempty"`
}

type response struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Result  any             `json:"result,omitempty"`
	Error   *rpcError       `json:"error,omitempty"`
}

// reply é uma resposta com o status HTTP dela.
type reply struct {
	status int
	body   response
}

func fail(req request, status, code int, message string) *reply {
	return &reply{status: status, body: response{JSONRPC: "2.0", ID: req.ID, Error: &rpcError{Code: code, Message: message}}}
}

func succeed(req request, result any) *reply {
	return &reply{status: http.StatusOK, body: response{JSONRPC: "2.0", ID: req.ID, Result: result}}
}

// isModern: o pedido segue a revisão sem sessão. Versão que ninguém conhece cai
// aqui também, para receber a lista das que valem.
func isModern(req request, header string) bool {
	return notLegacy(req.metaVersion()) || (req.Method != "initialize" && notLegacy(header))
}

func notLegacy(version string) bool {
	return version != "" && !slices.Contains(legacyVersions, version)
}

// checkVersion recusa a versão que não atendemos; nil = pode seguir.
func checkVersion(req request, version string) *reply {
	if slices.Contains(allVersions, version) {
		return nil
	}
	r := fail(req, http.StatusBadRequest, codeUnsupportedVersion, "Unsupported protocol version")
	r.body.Error.Data = map[string]any{"supported": allVersions, "requested": version}
	return r
}

// checkModern confere os cabeçalhos contra o corpo: quem fica no meio do
// caminho decide pelo cabeçalho, e os dois não podem dizer coisas diferentes.
func checkModern(req request, h http.Header) *reply {
	header, body := h.Get("MCP-Protocol-Version"), req.metaVersion()
	if body == "" {
		if refusal := checkVersion(req, header); refusal != nil {
			return refusal
		}
		return fail(req, http.StatusBadRequest, codeInvalidParams, "falta "+metaVersion+" em params._meta")
	}
	if refusal := checkVersion(req, body); refusal != nil {
		return refusal
	}
	if header != body {
		return mismatch(req, "MCP-Protocol-Version", header, body)
	}
	if h.Get("Mcp-Method") != req.Method {
		return mismatch(req, "Mcp-Method", h.Get("Mcp-Method"), req.Method)
	}
	if req.Method == "tools/call" {
		if name := decodeHeader(h.Get("Mcp-Name")); name != req.Params.Name {
			return mismatch(req, "Mcp-Name", name, req.Params.Name)
		}
	}
	if capabilities := strings.TrimSpace(string(req.Params.Meta[metaCapabilities])); !strings.HasPrefix(capabilities, "{") {
		return fail(req, http.StatusBadRequest, codeInvalidParams, "falta "+metaCapabilities+" em params._meta")
	}
	return nil
}

func mismatch(req request, name, header, body string) *reply {
	return fail(req, http.StatusBadRequest, codeHeaderMismatch, "Header mismatch: "+name+" header value '"+header+"' does not match body value '"+body+"'")
}

// decodeHeader lê o valor em base64 que a especificação usa fora do ASCII.
func decodeHeader(value string) string {
	inner, ok := strings.CutPrefix(value, "=?base64?")
	if !ok {
		return value
	}
	inner, ok = strings.CutSuffix(inner, "?=")
	raw, err := base64.StdEncoding.DecodeString(inner)
	if !ok || err != nil {
		return value
	}
	return string(raw)
}

// negotiated: no initialize, a versão pedida se for uma das antigas; senão, a
// mais nova delas (o programa decide se continua).
func negotiated(asked string) string {
	if slices.Contains(legacyVersions, asked) {
		return asked
	}
	return legacyVersions[0]
}
