/**
 * Editor: Bixus
 * Fecha: Tue, 24 Nov 2026 15:40:16 GMT
 * Hash: baaa449962de35b9e13563bd431aa040
 * Versión: 2026.11.24+1-bixus
 * Proyecto: https://github.com/meteored-status/svc-status.git
 */

import {describe, it} from "node:test";
import assert from "node:assert/strict";

import {agruparPorDirectorio, EEstadoLocal, EHuerfano, expandirSeleccion, expuestasAlUpdate, hayBorradosBajo, huerfano, quitarRutas, registrarBorrados, resucitados, sinBinarios, type TBorrados, validarBorrados, versionesAnteriores} from "../../src/clases/paquete/borrados";

describe("borrados: registrarBorrados", () => {
    it("añade lo que estaba antes y ya no está, con su hash y la versión que lo borra", () => {
        const {borrados, cambio} = registrarBorrados({}, {"a.md": "h1", "b.md": "h2"}, {"a.md": "h1"}, "2026.11.24+1-x");
        assert.equal(cambio, true);
        assert.deepEqual(borrados, {"b.md": {hashes: ["h2"], version: "2026.11.24+1-x"}});
    });

    it("una ruta borrada dos veces con distinto contenido guarda los dos hashes", () => {
        const previo: TBorrados = {"b.md": {hashes: ["h2"], version: "v1"}};
        const {borrados} = registrarBorrados(previo, {"b.md": "h3"}, {}, "v3");
        assert.deepEqual(borrados["b.md"], {hashes: ["h2", "h3"], version: "v3"});
        assert.deepEqual(previo["b.md"].hashes, ["h2"], "no muta la lista de entrada");
    });

    it("una ruta que vuelve a enviarse sale de la lista", () => {
        const {borrados, cambio} = registrarBorrados({"b.md": {hashes: ["h2"], version: "v1"}}, {}, {"b.md": "h9"}, "v2");
        assert.equal(cambio, true);
        assert.deepEqual(borrados, {});
    });

    it("sin borrados ni resucitados no cambia", () => {
        const {cambio} = registrarBorrados({"z.md": {hashes: ["h"], version: "v"}}, {"a.md": "h1"}, {"a.md": "h1b"}, "v2");
        assert.equal(cambio, false);
    });
});

describe("borrados: resucitados", () => {
    const lista: TBorrados = {"manifest/workspace/index.md": {hashes: ["h1"], version: "v"}};

    it("detecta una ruta borrada que el envío trae como nueva, sea cual sea su contenido", () => {
        assert.deepEqual(resucitados(lista, {}, {"manifest/workspace/index.md": "otro"}, new Set()), ["manifest/workspace/index.md"]);
    });

    it("no la cuenta si ya estaba en la versión anterior o si se ha pedido resucitarla", () => {
        assert.deepEqual(resucitados(lista, {"manifest/workspace/index.md": "h1"}, {"manifest/workspace/index.md": "h1"}, new Set()), []);
        assert.deepEqual(resucitados(lista, {}, {"manifest/workspace/index.md": "h1"}, new Set(["manifest/workspace/index.md"])), []);
    });

    it("--resucitar con un directorio (acabado en /) cubre lo que cuelga de él, y solo eso", () => {
        assert.deepEqual(resucitados(lista, {}, {"manifest/workspace/index.md": "h1"}, new Set(["manifest/"])), []);
        assert.deepEqual(resucitados(lista, {}, {"manifest/workspace/index.md": "h1"}, new Set(["manifest"])), ["manifest/workspace/index.md"]);
    });
});

describe("borrados: huerfano y hayBorradosBajo", () => {
    const lista: TBorrados = {"src/mrlang/CODEMAP.md": {hashes: ["h1", "h2"], version: "v"}};

    it("borrar si el contenido es uno de los publicados, avisar si es otro, nada si la ruta nunca se borró", () => {
        assert.equal(huerfano(lista, "src/mrlang/CODEMAP.md", "h2"), EHuerfano.Borrar);
        assert.equal(huerfano(lista, "src/mrlang/CODEMAP.md", "h9"), EHuerfano.Avisar);
        assert.equal(huerfano(lista, "src/otro.md", "h1"), undefined);
    });

    it("hayBorradosBajo mira el directorio completo, no un prefijo de nombre", () => {
        assert.equal(hayBorradosBajo(lista, "src/mrlang"), true);
        assert.equal(hayBorradosBajo(lista, "src"), true);
        assert.equal(hayBorradosBajo(lista, "src/mr"), false);
    });
});

describe("borrados: sinBinarios", () => {
    it("quita lo que cuelga de un directorio binario y deja lo que solo empieza igual", () => {
        const ficheros = {"bin/min/334-run.js": "a", "bin/minimo.md": "b", "bin/.mr-bin": "c"};
        assert.deepEqual(sinBinarios(ficheros, ["bin/min"]), {"bin/minimo.md": "b", "bin/.mr-bin": "c"});
    });
});

describe("borrados: validarBorrados", () => {
    it("acepta la forma esperada", () => {
        assert.deepEqual(validarBorrados({"a.md": {hashes: ["h"], version: "v"}}), {"a.md": {hashes: ["h"], version: "v"}});
    });

    it("rechaza lo que no es un objeto de rutas con hashes y versión", () => {
        assert.throws(() => validarBorrados([]));
        assert.throws(() => validarBorrados({"a.md": {version: "v"}}), /a\.md/);
        assert.throws(() => validarBorrados({"a.md": {hashes: [1], version: "v"}}));
    });
});

describe("borrados: gestión (--borrados)", () => {
    const lista: TBorrados = {
        "manifest/workspace/index.md": {hashes: ["h1"], version: "2026.11.2+3-bixus"},
        "manifest/workspace/deployment/index.ts": {hashes: ["h2"], version: "2026.11.2+3-bixus"},
        "suelto.md": {hashes: ["h3"], version: "2026.6.24+1-x"},
    };

    it("expandirSeleccion: un directorio cubre todo lo que cuelga de él, también en subdirectorios", () => {
        assert.deepEqual(expandirSeleccion(lista, ["manifest/workspace/"]), ["manifest/workspace/deployment/index.ts", "manifest/workspace/index.md"]);
        assert.deepEqual(expandirSeleccion(lista, ["suelto.md", "suelto.md"]), ["suelto.md"]);
        assert.deepEqual(expandirSeleccion(lista, ["no/existe.md"]), []);
    });

    it("quitarRutas: deja el resto intacto y no muta la lista", () => {
        assert.deepEqual(Object.keys(quitarRutas(lista, ["suelto.md"])), ["manifest/workspace/index.md", "manifest/workspace/deployment/index.ts"]);
        assert.equal(Object.keys(lista).length, 3);
    });

    it("agruparPorDirectorio: por directorio inmediato, con la raíz como \"\"", () => {
        assert.deepEqual(agruparPorDirectorio(Object.keys(lista)), [
            {dir: "", rutas: ["suelto.md"]},
            {dir: "manifest/workspace", rutas: ["manifest/workspace/index.md"]},
            {dir: "manifest/workspace/deployment", rutas: ["manifest/workspace/deployment/index.ts"]},
        ]);
    });

    it("expuestasAlUpdate: las recuperadas y los restos que ya estaban; no las de otro contenido ni las que siguen sin estar", () => {
        const estados = {"a.md": EEstadoLocal.Ausente, "b.md": EEstadoLocal.Ausente, "c.md": EEstadoLocal.Publicado, "d.md": EEstadoLocal.Distinto};
        assert.deepEqual(expuestasAlUpdate(["a.md", "b.md", "c.md", "d.md"], estados, ["a.md"]), ["a.md", "c.md"]);
    });

    it("versionesAnteriores: solo las anteriores, de la más reciente a la más vieja, con +N numérico", () => {
        const versiones = ["2026.11.2+10-a", "2026.11.2+3-bixus", "2026.11.2+2-bixus", "2026.10.29+3-juanmi", "2026.11.2+9-b"];
        assert.deepEqual(versionesAnteriores(versiones, "2026.11.2+3-bixus"), ["2026.11.2+2-bixus", "2026.10.29+3-juanmi"]);
    });
});
