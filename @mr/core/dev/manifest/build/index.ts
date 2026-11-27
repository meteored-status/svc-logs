/**
 * Editor: Bixus
 * Fecha: Fri, 27 Nov 2026 09:44:29 GMT
 * Hash: f0a314a10415c02e6e68a1c323f604e7
 * Versión: 2026.11.27+3-bixus
 * Anterior: 2026.10.20+3-miguel
 * Proyecto: https://github.com/alpred/meteored-web-sitemap.git
 */

import {type IManifestBuildBundle, ManifestBuildBundle} from "./bundle/index";
import {type IManifestBuildDatabase, ManifestBuildDatabase} from "./database";

/**
 * Framework de compilación del workspace.
 * Determina qué herramienta usa `mrpack` para generar el bundle de producción.
 *
 * - `meteored` — framework propio Meteored (rspack).
 * - `nextjs` — Next.js.
 */
export type BuildFW = "meteored" | "nextjs";

export const BuildFW: {
    readonly meteored: BuildFW;
    readonly nextjs: BuildFW;
    // readonly astro: BuildFW;
} = {
    meteored: "meteored",
    nextjs: "nextjs",
    // astro: "astro",
};

/**
 * Bundler de compilación del workspace.
 *
 * - `rspack` — bundler rspack de `@mr/core-dev`.
 * - `esbuild` — bundler esbuild.
 * - `none` — sin fase de bundling.
 */
export type BuildBundler = "rspack" | "esbuild" | "none";

export const BuildBundler: {
    readonly rspack: BuildBundler;
    readonly esbuild: BuildBundler;
    readonly none: BuildBundler;
} = {
    rspack: "rspack",
    esbuild: "esbuild",
    none: "none",
};

/**
 * Configuración de compilación de un workspace (`build` en `mrpack.json`).
 *
 * @property framework - Framework de compilación ({@link BuildFW}).
 * @property bundler - Bundler efectivo de compilación ({@link BuildBundler}).
 * @property deps - Workspaces del monorepo requeridos en tiempo de build. Por defecto `[]`.
 * @property database - Nombre de la BD MySQL por entorno. Omitir si el workspace no usa BD.
 * @property bundle - Configuración del empaquetado de assets (entries, componentes, prefijos…).
 * @property legacyDecorators - Si `true`, rspack compila los decoradores con la semántica legacy de TypeScript
 *   (`experimentalDecorators`) en vez de la del estándar (`2023-11`). Solo afecta a `bundler: "rspack"`
 *   (esbuild lo toma del `experimentalDecorators` del tsconfig). Por defecto `false`.
 */
export interface IManifestBuild {
    deps?: string[];
    framework: BuildFW;
    bundler: BuildBundler;
    database?: IManifestBuildDatabase;
    bundle?: IManifestBuildBundle;
    legacyDecorators?: boolean;
}

/**
 * Modelo de la sección `build` de `mrpack.json`.
 */
export class ManifestBuild implements IManifestBuild {
    /* STATIC */
    public static build(build: IManifestBuild): ManifestBuild {
        return new this(build);
    }

    /* INSTANCE */
    public bundler: BuildBundler;
    public deps: string[];
    public framework: BuildFW;
    public database?: ManifestBuildDatabase;
    public bundle: ManifestBuildBundle;
    public legacyDecorators: boolean;

    protected constructor(build: IManifestBuild) {
        this.bundler = build.bundler;
        this.deps = build.deps ?? [];
        this.framework = build.framework;
        this.database = ManifestBuildDatabase.build(build.database);
        this.bundle = ManifestBuildBundle.build(build.bundle);
        this.legacyDecorators = build.legacyDecorators ?? false;
    }

    public toJSON(): IManifestBuild {
        return {
            bundler: this.bundler,
            deps: this.deps.length>0 ? this.deps : undefined,
            framework: this.framework,
            database: this.database?.toJSON(),
            bundle: this.bundle?.toJSON(),
            legacyDecorators: this.legacyDecorators ? true : undefined,
        };
    }
}
