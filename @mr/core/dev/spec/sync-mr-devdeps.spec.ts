/**
 * Editor: Bixus
 * Fecha: Tue, 24 Nov 2026 09:42:41 GMT
 * Hash: d6da9e0c7d1cf7f8870b981a61c44533
 * Versión: 2026.11.24+1-bixus
 * Proyecto: https://github.com/meteored-status/svc-status.git
 */

import assert from "node:assert/strict";
import {mkdir, mkdtemp, readFile, rm, writeFile} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {after, before, describe, it} from "node:test";
import {pathToFileURL} from "node:url";

/**
 * Lo que se usa de `patches/rules/sync-mr-devdeps.mjs`, que es JavaScript sin tipos.
 *
 * @property paquetesMrImportados - Paquetes `@mr/*` que importa un fichero.
 * @property syncMrDevDepsRule    - La regla WS001.
 */
interface IModulo {
    paquetesMrImportados: (content: string) => Set<string>;
    syncMrDevDepsRule: {run: (rootDir: string) => Promise<{changed: number}>};
}

/**
 * Se importa por ruta en tiempo de ejecución: el `.mjs` no tiene declaración de tipos y el spec se
 * compila a `tmp/spec/`, así que la ruta se resuelve desde la raíz del workspace, que es donde corre
 * el script `test`.
 */
const modulo = await import(pathToFileURL(path.resolve("patches/rules/sync-mr-devdeps.mjs")).href) as IModulo;

/**
 * Los paquetes de `content` ordenados, para comparar.
 *
 * @param content - Contenido de un fichero .ts.
 * @returns Los nombres, en orden alfabético.
 */
function importados(content: string): string[] {
    return [...modulo.paquetesMrImportados(content)].sort();
}

describe("WS001: paquetesMrImportados", () => {
    it("una constante exportada con una ruta @mr no es un import", () => {
        assert.deepEqual(importados(`export const RUTA = "@mr/core/workload/heartbeat/next/index.ts";`), []);
    });

    it("saca el paquete del especificador, no la ruta interna", () => {
        assert.deepEqual(importados(`import {Route} from "@mr/core-network/route";`), ["@mr/core-network"]);
        assert.deepEqual(importados(`import type {IConfig} from '@mr/core-utils/config';`), ["@mr/core-utils"]);
    });

    it("reconoce el cierre de un import multilínea, el de efecto lateral, el dinámico, require y export ... from", () => {
        const content = [
            "import {",
            "    a,",
            "} from \"@mr/core-cli/fs\";",
            "import \"@mr/core-log/registro\";",
            "const m = await import(\"@mr/core-i18n/langs\");",
            "const x = require(\"@mr/core-dev/manifest\");",
            "export * from \"@mr/core-templates\";",
        ].join("\n");
        assert.deepEqual(importados(content), ["@mr/core-cli", "@mr/core-dev", "@mr/core-i18n", "@mr/core-log", "@mr/core-templates"]);
    });

    it("el código escrito dentro de una plantilla o una cadena no cuenta, salvo el de ${...}", () => {
        const content = [
            "export const CONTENIDO = `export async function register(): Promise<void> {",
            "        (await import(\"@mr/core-workload/heartbeat/next\")).iniciar();",
            "}`;",
            "const CONFIG = `export {default} from \"@mr/core-lint/config\";\\n`;",
            "const TEXTO = 'import {a} from \"@mr/core-utils/a\"';",
            "const EXPR = `${(await import(\"@mr/core-log/registro\")).nombre}`;",
        ].join("\n");
        assert.deepEqual(importados(content), ["@mr/core-log"]);
    });

    it("ignora los comentarios", () => {
        assert.deepEqual(importados(`// import {a} from "@mr/core-network/route";\n/**\n * import {b} from "@mr/core-cli/fs";\n */`), []);
    });
});

describe("WS001: syncMrDevDepsRule", () => {
    let raiz: string;

    before(async () => {
        raiz = await mkdtemp(path.join(os.tmpdir(), "ws001-"));
        await writeFile(path.join(raiz, "package.json"), JSON.stringify({workspaces: ["@mr/core/*", "services/*"]}));
        await mkdir(path.join(raiz, "@mr/core/cli"), {recursive: true});
        await writeFile(path.join(raiz, "@mr/core/cli/package.json"), JSON.stringify({name: "@mr/core-cli"}));
        await mkdir(path.join(raiz, "services/web/src"), {recursive: true});
        await writeFile(path.join(raiz, "services/web/package.json"), JSON.stringify({name: "web", devDependencies: {typescript: "^6.0.0"}}));
        await writeFile(path.join(raiz, "services/web/src/index.ts"), [
            "import {isFile} from \"@mr/core-cli/fs\";",
            "import {Fantasma} from \"@mr/no-existe/modulo\";",
            "export const RUTA = \"@mr/core/workload/heartbeat/next/index.ts\";",
        ].join("\n"));
    });

    after(async () => {
        await rm(raiz, {recursive: true, force: true});
    });

    it("declara solo los @mr/* importados que son workspaces del monorepo", async () => {
        const {changed} = await modulo.syncMrDevDepsRule.run(raiz);
        const {devDependencies} = JSON.parse(await readFile(path.join(raiz, "services/web/package.json"), "utf8")) as {devDependencies: Record<string, string>};
        assert.equal(changed, 1);
        assert.deepEqual(devDependencies, {"@mr/core-cli": "workspace:*", "typescript": "^6.0.0"});
    });
});
