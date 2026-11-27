/**
 * Editor: Bixus
 * Fecha: Tue, 24 Nov 2026 15:56:45 GMT
 * Hash: fa43b13b49a94705157ce491094c425b
 * Versión: 2026.11.24+2-bixus
 * Proyecto: https://github.com/meteored-status/svc-status.git
 */

import {describe, it} from "node:test";
import assert from "node:assert/strict";

import {alturaPagina} from "../../src/clases/framework/gestor/pagina";

describe("alturaPagina", () => {
    it("en una consola de sobra deja el máximo", () => {
        assert.equal(alturaPagina({filas: 60, columnas: 120, mensaje: "Framework", maximo: 25}), 25);
    });

    it("en una consola baja la lista más el mensaje y la ayuda caben en las filas", () => {
        // 15 filas: 1 de mensaje, 1 de ayuda y 1 de error → 12 para la lista.
        assert.equal(alturaPagina({filas: 15, columnas: 120, mensaje: "Framework", maximo: 25}), 12);
    });

    it("cuenta las líneas que ocupa un mensaje largo y la ayuda en una consola estrecha", () => {
        // 40 columnas: "? " + 50 caracteres = 2 líneas, la ayuda (60) = 2 líneas, más 1 → 5 reservadas.
        assert.equal(alturaPagina({filas: 20, columnas: 40, mensaje: "x".repeat(50), maximo: 25}), 15);
    });

    it("no cuenta los códigos de color como ancho", () => {
        const color = `\x1b[36m${"x".repeat(30)}\x1b[0m`;
        assert.equal(alturaPagina({filas: 20, columnas: 40, mensaje: color, maximo: 25}), 16);
    });

    it("nunca baja de 3, y sin TTY (sin filas) deja el máximo", () => {
        assert.equal(alturaPagina({filas: 4, columnas: 80, mensaje: "Framework", maximo: 25}), 3);
        assert.equal(alturaPagina({mensaje: "Framework", maximo: 25}), 25);
    });
});
