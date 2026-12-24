package botrules

import _ "embed"

// Schema é o esquema JSON da lista de regras, para uma IA ou um editor conferir
// antes de mandar. É servido sem login e copiado para a documentação.
//
//go:embed regras.schema.json
var Schema []byte
