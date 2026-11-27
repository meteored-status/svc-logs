/**
 * Editor: Bixus
 * Fecha: Fri, 27 Nov 2026 09:44:29 GMT
 * Hash: 73a22d31917d81d712af56f20cc67bd4
 * Versión: 2026.11.27+3-bixus
 * Anterior: 2026.11.27+2-bixus
 * Proyecto: https://github.com/alpred/meteored-web-sitemap.git
 */

import {CssExtractRspackPlugin, type ModuleOptions} from "@rspack/core";
import {createRequire} from 'node:module';

import {type ManifestBuildComponentes, ManifestBuildComponentesCSS} from "@mr/core-dev/manifest/build/bundle/componentes"

const require = createRequire(import.meta.url);

/**
 * Configuración de los loaders de rspack.
 *
 * @property componentes - Configuración de componentes (CSS, Pug, etc.).
 * @property desarrollo  - `true` en entorno de desarrollo (activa salidas más legibles).
 * @property test        - `true` en entornos de desarrollo y test (activa source maps de CSS).
 * @property rules       - Ruta opcional a un fichero `rules.js` con reglas adicionales del workspace.
 * @property legacyDecorators - Si `true`, swc compila los decoradores con la semántica legacy de TypeScript
 *   (`experimentalDecorators`); si no, con la del estándar (`2023-11`). Viene de `mrpack.json → build.legacyDecorators`.
 */
interface IModuleConfig {
    componentes: ManifestBuildComponentes;
    desarrollo: boolean;
    test: boolean;
    rules?: string;
    legacyDecorators: boolean;
}

/**
 * Genera la sección `module` (loaders) de la configuración de rspack.
 *
 * Loaders incluidos según la configuración de `componentes`:
 *
 * - **Pug** (`pug3-loader`) — si `componentes.pug === true`.
 * - **Imágenes/fuentes** — si CSS está activo: `asset/inline` para CSS crítico, `asset/resource` para el resto.
 * - **CSS** (`css-loader` + `style-loader` o `CssExtractRspackPlugin.loader`).
 * - **SCSS/SASS** (`sass-loader` con implementación `dart-sass` + `css-loader` + loader de salida).
 * - **TypeScript** (`builtin:swc-loader` — integrado en rspack, sin dependencia externa).
 * - **Reglas adicionales** del workspace cargadas desde `rules.js` si existe.
 *
 * @param config - Configuración de loaders.
 * @returns Opciones de módulo con todas las reglas configuradas.
 */
export function Module({componentes, desarrollo, test, rules, legacyDecorators}: IModuleConfig): ModuleOptions {
    const ruleSet: NonNullable<ModuleOptions["rules"]> = [];

    if (componentes.pug) {
        ruleSet.push({
            test: /\.pug$/,
            use: [
                {
                    loader: require.resolve("pug3-loader"),
                    options: {
                        pretty: desarrollo,
                    },
                },
            ],
        });
    }

    if (componentes.css !== ManifestBuildComponentesCSS.DESACTIVADO) {
        ruleSet.push({
            test: /\.(png|jpe?g|gif|svg|eot|ttf|woff)$/i,
            type: componentes.css === ManifestBuildComponentesCSS.CRITICAL ? "asset/inline" : "asset/resource",
        });

        const cssOutputLoader = componentes.css === ManifestBuildComponentesCSS.INYECTADO
            ? require.resolve("style-loader")
            : CssExtractRspackPlugin.loader;

        ruleSet.push({
            test: /\.css$/,
            use: [
                {loader: cssOutputLoader},
                {
                    loader: require.resolve("css-loader"),
                    options: {sourceMap: test},
                },
            ],
        });

        ruleSet.push({
            test: /\.s[ac]ss$/i,
            use: [
                ...(componentes.css === ManifestBuildComponentesCSS.STRING
                    ? [{loader: require.resolve("to-string-loader")}]
                    : [{loader: cssOutputLoader}]
                ),
                {
                    loader: require.resolve("css-loader"),
                    options: {sourceMap: test},
                },
                {
                    loader: require.resolve("sass-loader"),
                    options: {
                        implementation: require.resolve("sass-embedded"),
                        api: "modern-compiler",
                        sassOptions: {
                            outputStyle: componentes.css === ManifestBuildComponentesCSS.CRITICAL || !desarrollo
                                ? "compressed"
                                : "expanded",
                        },
                        sourceMap: test,
                    },
                },
            ],
            type: "javascript/auto",
        });
    }

    ruleSet.push({
        test: /\.([cm]?ts|tsx)$/,
        exclude: [/node_modules/],
        loader: "builtin:swc-loader",
        options: {
            detectSyntax: 'auto',
            jsc: {
                parser: {
                    syntax: "typescript",
                    decorators: true,
                },
                transform: legacyDecorators ? {
                    legacyDecorator: true,
                    decoratorMetadata: true,
                    decoratorVersion: "2021-12",
                } : {
                    decoratorMetadata: true,
                    decoratorVersion: "2023-11",
                },
            },
        },
        type: "javascript/auto",
    });

    if (rules !== undefined) {
        // DD-IGNORE[non-literal-require] — ruta validada por isFileSync en rspack.config.ts
        ruleSet.push(...require(rules));
    }

    return {rules: ruleSet};
}
