import fs from "node:fs/promises";
import path from "node:path";

import {createWorkspaceRule, SKIP_DIRS} from "../rule-factory.mjs";

/**
 * Codigo inmediatamente anterior a una cadena que la convierte en especificador de modulo: `from`,
 * `import` (de efecto lateral), `import(` o `require(`.
 */
const ANTES_DE_ESPECIFICADOR_RE = /(?:\bfrom|\bimport|\bimport\s*\(|\brequire\s*\()\s*$/;

/** Nombre del paquete de un especificador `@mr/<paquete>[/<ruta>]`. */
const PAQUETE_MR_RE = /^(@mr\/[\w-]+)(?:\/|$)/;

/**
 * Especificadores de modulo de un fichero: las cadenas que van justo detras de `from`, `import`,
 * `import(` o `require(` **en el codigo**. Recorre el fichero separando codigo, cadenas, plantillas y
 * comentarios, porque mirar linea a linea no basta: antes bastaba con que una linea empezase por
 * `export` para que cualquier `@mr/...` de ella contase, y `export const RUTA = "@mr/core/workload/..."`
 * declaraba el paquete `@mr/core`, que no existe, y dejaba `yarn install` roto. Tampoco cuenta el
 * codigo escrito dentro de una plantilla (el contenido que genera `mrpack init`, los casos de un
 * test…), salvo lo que va en sus `${...}`, que si es codigo.
 *
 * No entiende las expresiones regulares literales: una con comillas dentro podria desordenar el
 * recorrido. La regla solo declara paquetes que existen como workspace, asi que un error ahi no puede
 * dejar el monorepo sin instalar.
 *
 * @param {string} content - Contenido del fichero .ts.
 * @returns {string[]}
 */
export function especificadores(content) {
    const salida = [];
    const n = content.length;
    let i = 0;

    /**
     * Recorre codigo desde `i`. Dentro de un `${...}` (`enExpresion`) termina en la `}` que lo cierra.
     *
     * @param {boolean} enExpresion
     */
    function codigo(enExpresion) {
        let previo = "";
        let llaves = 0;
        while (i < n) {
            const c = content[i];
            const d = content[i + 1];
            if (c === "/" && d === "/") {
                const fin = content.indexOf("\n", i);
                i = fin < 0 ? n : fin;
                continue;
            }
            if (c === "/" && d === "*") {
                const fin = content.indexOf("*/", i + 2);
                i = fin < 0 ? n : fin + 2;
                previo += " ";
                continue;
            }
            if (c === "\"" || c === "'") {
                let valor = "";
                i++;
                while (i < n && content[i] !== c && content[i] !== "\n") {
                    if (content[i] === "\\") {
                        i++;
                    }
                    valor += content[i] ?? "";
                    i++;
                }
                i++;
                if (ANTES_DE_ESPECIFICADOR_RE.test(previo)) {
                    salida.push(valor);
                }
                previo = "";
                continue;
            }
            if (c === "`") {
                i++;
                plantilla();
                previo = "";
                continue;
            }
            if (enExpresion) {
                if (c === "{") {
                    llaves++;
                } else if (c === "}") {
                    if (llaves === 0) {
                        i++;
                        return;
                    }
                    llaves--;
                }
            }
            previo = (previo + c).slice(-40);
            i++;
        }
    }

    /** Recorre el texto de una plantilla desde `i` hasta su comilla de cierre. */
    function plantilla() {
        while (i < n) {
            const c = content[i];
            if (c === "\\") {
                i += 2;
            } else if (c === "`") {
                i++;
                return;
            } else if (c === "$" && content[i + 1] === "{") {
                i += 2;
                codigo(true);
            } else {
                i++;
            }
        }
    }

    codigo(false);
    return salida;
}

/**
 * Paquetes `@mr/*` que importa un fichero.
 *
 * @param {string} content - Contenido del fichero .ts.
 * @returns {Set<string>}
 */
export function paquetesMrImportados(content) {
    const found = new Set();
    for (const especificador of especificadores(content)) {
        const m = PAQUETE_MR_RE.exec(especificador);
        if (m !== null) {
            found.add(m[1]);
        }
    }
    return found;
}

// ─── Utilidades ────────────────────────────────────────────────────────────────

/**
 * Recorre recursivamente un directorio y acumula en `out` las rutas absolutas
 * de todos los ficheros .ts que no sean .d.ts.
 *
 * @param {string} dir
 * @param {string[]} out
 */
async function walkTs(dir, out) {
    const entries = await fs.readdir(dir, {withFileTypes: true}).catch(() => []);
    for (const entry of entries) {
        const absolute = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            if (SKIP_DIRS.has(entry.name)) {
                continue;
            }
            await walkTs(absolute, out);
        } else if (entry.isFile() && entry.name.endsWith(".ts") && !entry.name.endsWith(".d.ts")) {
            out.push(absolute);
        }
    }
}

/**
 * Lee todos los ficheros .ts de un workspace y devuelve el conjunto de
 * paquetes `@mr/<scope>` que se importan, excluyendo el propio paquete.
 *
 * @param {string} workspaceDir
 * @param {string} ownName - Nombre npm del workspace (para auto-excluirse).
 * @returns {Promise<Set<string>>}
 */
async function collectMrImports(workspaceDir, ownName) {
    const files = [];
    await walkTs(workspaceDir, files);

    const found = new Set();
    for (const file of files) {
        const content = await fs.readFile(file, "utf8").catch(() => "");
        for (const pkg of paquetesMrImportados(content)) {
            if (pkg !== ownName) {
                found.add(pkg);
            }
        }
    }
    return found;
}

/**
 * Expande los patrones de workspaces del package.json raiz y devuelve las
 * rutas absolutas de cada directorio workspace.
 *
 * Soporta patrones simples (`dir` y `parent/*`); no requiere globbing completo
 * porque los patrones del monorepo son todos de esa forma.
 *
 * @param {string} rootDir
 * @returns {Promise<string[]>}
 */
async function findWorkspaceDirs(rootDir) {
    const rawPkg = await fs.readFile(path.join(rootDir, "package.json"), "utf8").catch(() => "{}");
    const rootPkg = JSON.parse(rawPkg);
    const patterns = rootPkg.workspaces ?? [];
    const dirs = [];

    for (const pattern of patterns) {
        if (pattern.endsWith("/*")) {
            const parent = path.join(rootDir, pattern.slice(0, -2));
            const entries = await fs.readdir(parent, {withFileTypes: true}).catch(() => []);
            for (const entry of entries) {
                if (entry.isDirectory()) {
                    dirs.push(path.join(parent, entry.name));
                }
            }
        } else {
            dirs.push(path.join(rootDir, pattern));
        }
    }
    return dirs;
}

// ─── Regla ─────────────────────────────────────────────────────────────────────

/**
 * Regla WS001: sincroniza las devDependencies de cada workspace.
 *
 * Para cada workspace del monorepo:
 *  1. Escanea todos sus ficheros .ts en busca de imports `@mr/<scope>`.
 *  2. Compara los paquetes encontrados con `dependencies`, `devDependencies`,
 *     `peerDependencies` y `optionalDependencies` del package.json.
 *  3. Añade como `devDependencies` (con version `"workspace:*"`) cualquier
 *     paquete `@mr/*` que no estuviera declarado **y que sea un workspace del
 *     monorepo**. Un `@mr/*` que no existe no se declara nunca: con
 *     `workspace:*` deja `yarn install` roto en todo el monorepo.
 *
 * Se ejecuta siempre que haya algun patch de fichero pendiente, por lo que
 * actua como guardia automatico de consistencia tras cualquier migracion.
 */
export const syncMrDevDepsRule = createWorkspaceRule({
    id: "WS001-sync-mr-devdeps",
    summary: "Sincroniza @mr/* en devDependencies segun imports .ts de cada workspace",
    async run(rootDir) {
        const workspaceDirs = await findWorkspaceDirs(rootDir);
        const paquetes = [];
        for (const wsDir of workspaceDirs) {
            const pkgPath = path.join(wsDir, "package.json");
            const raw = await fs.readFile(pkgPath, "utf8").catch(() => null);
            if (raw === null) {
                continue;
            }
            try {
                paquetes.push({wsDir, pkgPath, pkg: JSON.parse(raw)});
            } catch {
                continue;
            }
        }
        const existentes = new Set(paquetes.map(({pkg}) => pkg.name).filter((name) => typeof name === "string"));
        let changed = 0;

        for (const {wsDir, pkgPath, pkg} of paquetes) {

            const ownName = typeof pkg.name === "string" ? pkg.name : "";
            const mrImports = await collectMrImports(wsDir, ownName);
            if (mrImports.size === 0) {
                continue;
            }

            // Union de todas las secciones de dependencias para detectar
            // si el paquete ya está declarado en cualquiera de ellas.
            const allDeclared = {
                ...(pkg.dependencies ?? {}),
                ...(pkg.devDependencies ?? {}),
                ...(pkg.peerDependencies ?? {}),
                ...(pkg.optionalDependencies ?? {}),
            };

            const missing = [...mrImports]
                .filter((dep) => existentes.has(dep) && !allDeclared[dep])
                .sort((a, b) => a.localeCompare(b));

            if (missing.length === 0) {
                continue;
            }

            const updatedDev = {...(pkg.devDependencies ?? {})};
            for (const dep of missing) {
                updatedDev[dep] = "workspace:*";
            }

            // Ordenar devDependencies alfabeticamente.
            pkg.devDependencies = Object.fromEntries(
                Object.entries(updatedDev).sort(([a], [b]) => a.localeCompare(b)),
            );

            await fs.writeFile(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
            changed += missing.length;
        }

        return {changed};
    },
});

