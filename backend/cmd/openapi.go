package main

import (
	"io"

	"gin-quickstart/backend/internal/apidoc"
)

// printOpenAPI escreve o documento que vai para site/dev/openapi.json.
func printOpenAPI(w io.Writer) error {
	doc, err := apidoc.JSON()
	if err != nil {
		return err
	}
	_, err = w.Write(doc)
	return err
}
