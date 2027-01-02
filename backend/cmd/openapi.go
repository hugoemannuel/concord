package main

import (
	"fmt"
	"io"

	"gin-quickstart/backend/internal/apidoc"
	"gin-quickstart/backend/internal/platform/lifecycle"
)

// offline atende os subcomandos que só escrevem algo, sem banco nem porta. done
// falso: não é um deles.
func offline(args []string, out io.Writer) (done bool, err error) {
	switch {
	// `concord-server capabilities`: o que este binário sabe fazer. O deploy procura
	// a marca no arquivo (sem executá-lo) para não instalar, com o socket do systemd
	// ativo, um binário que não sabe usá-lo.
	case isSubcommand(args, "capabilities"):
		_, err = fmt.Fprintln(out, lifecycle.SocketActivationCapability)
		return true, err
	// `go run ./cmd openapi`: a referência da API pública, que vai para
	// site/dev/openapi.json.
	case isSubcommand(args, "openapi"):
		doc, err := apidoc.JSON()
		if err != nil {
			return true, err
		}
		_, err = out.Write(doc)
		return true, err
	case isSubcommand(args, "clean-media"):
		return true, cleanMedia(args[2:], out)
	}
	return false, nil
}
