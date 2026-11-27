/**
 * Editor: Bixus
 * Fecha: Fri, 27 Nov 2026 09:44:29 GMT
 * Hash: 0001b1959ab6de8ea2b2e09c717dd49e
 * Versión: 2026.11.27+3-bixus
 * Anterior: 2026.7.17+1-josantoniojimnez
 * Proyecto: https://github.com/alpred/meteored-web-sitemap.git
 */

import {type Configuration} from "@rspack/core";

import type {BuildFW} from "@mr/core-dev/manifest/build";
import type {Runtime} from "@mr/core-dev/manifest/deployment";
import type {ManifestBuildBundleBase} from "@mr/core-dev/manifest/build/bundle/base";
import {ManifestBuildComponentesCSS} from "@mr/core-dev/manifest/build/bundle/componentes";

import {Devtool} from "./devtool.ts";
import {Entry} from "./entry.ts";
import {Externals} from "./externals.ts";
import {Module} from "./module.ts";
import {Optimization} from "./optimization.ts";
import {Output} from "./output.ts";
import {Target} from "./target.ts";
import plugins from "./plugins.ts";

/**
 * Parámetros para construir una configuración de rspack.
 *
 * @property basedir      - Directorio raíz del workspace.
 * @property bundle       - Configuración del bundle (`mrpack.json → build.bundle`).
 * @property dependencies - Dependencias del `package.json` del workspace.
 * @property entorno      - Nombre del entorno activo (`"desarrollo"`, `"test"`, `"produccion"`…).
 * @property watch        - Si `true`, activa el modo watch de rspack. Por defecto compila una única vez.
 * @property framework    - Framework de compilación (`meteored`, `nextjs`).
 * @property runtime      - Runtime del bundle (`node`, `browser`…).
 * @property database     - Nombre de la BD activa para el entorno (inyectado como `DATABASE`).
 * @property rules        - Ruta a un fichero `rules.js` con reglas de loader adicionales.
 * @property legacyDecorators - Decoradores con semántica legacy de TypeScript (`mrpack.json → build.legacyDecorators`).
 */
interface IConfiguracionConfig {
    basedir: string;
    bundle: ManifestBuildBundleBase;
    dependencies: Record<string, string>;
    entorno: string;
    watch: boolean;
    framework: BuildFW;
    runtime: Runtime;
    database?: string;
    rules?: string;
    legacyDecorators: boolean;
}

/**
 * Construye la configuración completa de rspack para un bundle individual.
 *
 * - Si `watch` está activo en modo **desarrollo**, activa `watch` con un `aggregateTimeout` de 1
 *   segundo e ignora los directorios que no contienen código TypeScript.
 * - Las variables globales (`PRODUCCION`, `TEST`, `DESARROLLO`, etc.) se inyectan
 *   mediante `DefinePlugin` (ver `plugins.ts`).
 *
 * @param config - Parámetros del bundle.
 * @returns Configuración de rspack lista para exportar desde `rspack.config.ts`.
 */
export default ({basedir, bundle, dependencies, entorno, watch, framework, runtime, database, rules, legacyDecorators}: IConfiguracionConfig): Configuration => {
    const desarrollo = !["produccion", "test"].includes(entorno);
    const test = ["desarrollo", "test"].includes(entorno);
    const mode = desarrollo ? "development" : "production";

    const salida: Configuration = {
        cache: true,
        entry: Entry(runtime, framework, {
            basedir,
            entries: bundle.entries,
        }),
        output: Output.build(runtime, {
            basedir,
            desarrollo,
            cssCritico: bundle.componentes.css === ManifestBuildComponentesCSS.CRITICAL,
        }),
        mode,
        optimization: bundle.componentes.optimizar ? Optimization(runtime, desarrollo) : {},
        resolve: {
            extensions: [".ts", ".js", ".tsx", ".jsx"],
            extensionAlias: {
                ".js":  [".js", ".ts"],
                ".cjs": [".cjs", ".cts"],
                ".mjs": [".mjs", ".mts"],
            },
        },
        devtool: Devtool(runtime, bundle.source_map ?? ["desarrollo", "test"], entorno),
        module: Module({
            componentes: bundle.componentes,
            desarrollo,
            test,
            rules,
            legacyDecorators,
        }),
        plugins: plugins(runtime, framework, {
            basedir,
            entorno,
            desarrollo,
            database,
            prefix: bundle.prefix,
            css: bundle.componentes.css !== ManifestBuildComponentesCSS.DESACTIVADO,
        }),
        stats: "minimal",
        externals: Externals(runtime, dependencies),
        target: Target(runtime),
    };

    if (desarrollo && watch) {
        salida.watch = true;
        salida.watchOptions = {
            aggregateTimeout: 1000,
            ignored: [
                ".yarn/*",
                ".yarn/**/*",
                "@mr/cli/**/*",
                "assets/*",
                "assets/**/*",
                "files/*",
                "files/**/*",
                "mapping/*",
                "mapping/**/*",
                "output/*",
                "output/**/*",
                "**/.yarn/*",
                "**/.yarn/**/*",
                "**/@mr/cli/**/*",
                "**/assets/*",
                "**/assets/**/*",
                "**/files/*",
                "**/files/**/*",
                "**/mapping/*",
                "**/mapping/**/*",
                "**/output/*",
                "**/output/**/*",
            ],
        };
    }

    return salida;
};
