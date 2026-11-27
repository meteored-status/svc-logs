# CODEMAP — `@mr/cli/src/`

> **El código vivía en `@mr/cli/src/mrpack/` hasta el 2026-09-04.** El nivel sobraba desde que
> `mrlang` se mudó a `@mr/core-i18n` y este `src/` quedó con un solo CLI dentro. Las rutas de
> este documento son ya las nuevas; si algo enlaza a la vieja, está caducado.

> Generado: 2026-06-26. Actualizar tras cambios significativos. Última revisión: 2026-07-17 (`mrpack devel`: nuevo flag `-w/--watch`; sin él los compiladores compilan una única vez y el proceso termina; añadido `.codex/` a la plantilla `IGNORE` de `init/ignore.ts` para que `mrpack init` lo incluya en el `.gitignore` del monorepo; nueva `initClaude()` en
`init/symlinks.ts`, que crea/corrige el symlink `CLAUDE.md` → `@mr/core/dev/CLAUDE.md`
—fichero que solo importa `@AGENTS.md`, ya que Claude Code no lee `AGENTS.md`
automáticamente—; extraído `initSymlinkFichero()` compartido por `initAgents`/`initClaude`;
nueva `initClaudeDir()` en `init/symlinks.ts`, con la misma forma que `initGithub()` (junction
en Windows, symlink relativo en Unix), que symlinkea el directorio completo `.claude` →
`@mr/core/dev/.claude` —declara el hook `Stop` de mantenimiento CODEMAP/CHANGELOG, ver
`@mr/core/dev/.claude/CODEMAP.md`—; nueva `migrarArchivosLocales()` que preserva
`.claude/settings.local.json` (excluido del envío del framework vía
`@mr/core/dev/.claude/.mr-ignore`) si `.claude` ya existía como directorio real, moviendo sus
entradas a `@mr/core/dev/.claude/` antes de sustituirlo por el symlink; añadido
`**/.claude/settings.local.json` a la plantilla `IGNORE` de `init/ignore.ts` para que
`mrpack init` lo excluya también del `.gitignore` del monorepo).
Última revisión: 2026-07-17 (rediseño de `config.workspaces.json`: las antiguas propiedades
planas `devel`/`packd` —`{available:string[], disabled:string[]}`— y `services` —mapa de
variables de entorno nunca consumido— se sustituyen por `workspaces`, que agrupa los
workspaces por `deploy.type` (`browser`/`cronjobs`/`jobs`/`services`, vía nueva
`grupoDeploy()` en `workspace/service.ts`) con un flag booleano `ejecutar`/`compilar` por
workspace (nueva `IWorkspaceFlags`/`IConfigWorkspaces`/`flagsWorkspace()`); `initConfig()`
(`init/config-workspaces.ts`) migra automáticamente tanto el formato antiguo (listas planas)
como el intermedio (`packd`/`devel` dentro de `workspaces`, usado brevemente antes de
renombrarlos) la primera vez que se regenera el fichero; `Service`/`gestionarLista`
(`config/workspaces.ts`) y `listarWorkspacesConInfo`/`leerCapacidades` (`config/datos.ts`)
actualizados para leer/escribir el nuevo esquema anidado). Migrada también la propiedad
`i18n: boolean` (a nivel raíz) a `workspaces.i18n` (nueva `IConfigWorkspacesI18n`, primera
propiedad de `workspaces`, solo presente si existe el workspace `i18n`), con dos flags:
`enabled` (equivalente al `i18n` antiguo; gatea si `devel.ts::ejecutarServices()` inicia el
paso de generación de i18n) y `watch` (nuevo; controla si el workspace `I18N` arranca en modo
observación, ahora desacoplado del flag `-w` global de `mrpack devel` — antes
`I18N.watch` heredaba siempre `ejecucion.watch`). Corregido además un bloqueo real de
`mrpack devel -c -w`: `I18N.initCompilar()` (`workspace/i18n.ts`) no resolvía su `Deferred`
si `mrlang generate` terminaba en modo no-watch sin escribir nada por stdout/stderr —
añadido un handler `.on("close", ...)` que lo resuelve igualmente (mismo patrón que
`Service.initCompilar()`).
Última revisión: 2026-07-17 (`mrpack config` → "Gestionar workspaces": rediseñado de un
submenú de 3 pantallas —Compilar/Ejecutar/Generar i18n, cada una con su propia lista— a una
única pantalla con `alternarMatriz()`, nueva primitiva de `config/menu.ts` que sustituye a
`alternarLista`/`IToggleItem` (eliminados, sin otros usos): cada fila puede tener un número
distinto de casillas —`i18n` con `enabled`/`watch`; el resto de workspaces, en orden
alfabético, con `compilar`/`ejecutar` según les aplique—, navegables con ←→ dentro de la fila
activa además de ↑↓ entre filas; `gestionarLista()`/`gestionarI18n()` (`config/workspaces.ts`)
eliminadas y fusionadas en la nueva `gestionarWorkspaces()`, que construye las filas y persiste
el resultado en una sola llamada a `guardarConfig()`).
Última revisión: 2026-07-17 (`patch` se traslada de nivel raíz a `framework.patch`, como
primera propiedad de `framework` —antes de `framework.updates`—: `IConfigServices.patch`
desaparece; `initConfig()` (`init/config-workspaces.ts`) migra automáticamente el `patch` raíz
legacy; `gestionarPatches()` (`config/frameworks.ts`) lee/borra `config.framework?.patch`. El
runner de patches, `@mr/core/dev/patches/index.mjs` —paquete framework aparte—, se actualiza en
paralelo: nueva `getPatchFromConfig(json)` acepta ambas ubicaciones y `writePatchCursor()`
reconstruye `framework` para que `patch` quede primero, ver el changelog de `@mr/core-dev`).
Última revisión: 2026-07-20 (corregida la alineación de casillas en `alternarMatriz()`
—`config/menu.ts`—: la fila `i18n` y las de workspace tienen casillas con etiquetas de
distinta longitud, por lo que la segunda casilla de cada fila arrancaba en una columna
distinta; se calcula un ancho fijo por columna, `anchoColumnas[j]`, y se aplica `padEnd()` a
cada etiqueta antes de colorearla).
Última revisión: 2026-10-19 (soporte de Pub/Sub local: nuevo módulo `mrpack pubsub` —`modulos/pubsub.ts`— y
nueva `clases/pubsub.ts`, que orquesta el motor de `@mr/core-dev/pubsub/*` (evaluar los `mrpack.pubsub.ts`,
fusionar, dar de alta/estado/purga/limpieza en el emulador, vigilarlo); `mrpack devel` gana `-p/--pubsub` y
`--solo=<ws>[,<ws>]` (`IConfigEjecucion.pubsub`/`.solo`; `Service` gana `IService.solo`, `setEntorno()`,
`setAntesDeReiniciar()` y `esEjecutable()`); `init/run.ts` genera además las acciones del IDE de Pub/Sub y
`init.ts` el script raíz `devel-pubsub`, solo si el monorepo tiene algún `mrpack.pubsub.ts`;
`init/config-workspaces.ts` conserva el bloque `pubsub` de `config.workspaces.json`; nueva etiqueta de log
`Log.label_pubsub`).

---

## Árbol de directorios

```
mrpack/
├── main.ts                          Entrypoint: instala source-maps y llama MRPack.run()
├── mrpack.ts                        Clase MRPack — punto de entrada CLI
│                                    (la clase base Modulo vive en @mr/core-cli/modulo)
│
├── modulos/
│   ├── auto-doc.ts                  ModuloAutoDoc   — `mrpack autodoc`
│   ├── config.ts                    ModuloConfig    — `mrpack config`
│   ├── deploy.ts                    ModuloDeploy    — `mrpack deploy`
│   ├── devel.ts                     ModuloDevel     — `mrpack devel`
│   ├── framework.ts                 ModuloFramework — `mrpack framework`
│   ├── init.ts                      ModuloInit      — `mrpack init`
│   ├── pubsub.ts                    ModuloPubSub    — `mrpack pubsub`
│   └── update.ts                    ModuloUpdate    — `mrpack update`
│
├── clases/
│   ├── auto-doc/                    run() — genera docs OpenAPI via TypeScript (type checker) + MySQL/ficheros
│   │   ├── index.ts                 E/S: lista servicios, aislamiento por servicio, --out/--dry-run/--strict, MySQL
│   │   ├── almacen.ts               guardarDocumentos(): MySQL `doc` (openapi_service/openapi_version), versiones por hash, bajas
│   │   ├── topologia.ts             leerTopologia()/calcularTopologia(): hosts públicos, Service interno y alone de cada deployment, del clon de kustomize
│   │   ├── departamento.ts          leerDepartamento()/calcularDepartamento()/departamentoDeLambda()/escribirDepartamento(): `dpto` de cada deployment (kustomize o `deploy.lambda.labels`) → openapi_service.dpto
│   │   ├── canonico.ts              forma canónica + hash, necesitaVersion(), calcularBajas(), normalizarRepositorio(), aplicarSocket()
│   │   ├── mapping/                 ddl-create.sql (+ alter/ddl-alter-NNNN.sql, 0001: topology/topology_at, 0002: dpto): tablas de la base `doc`
│   │   ├── programa.ts              crearPrograma(): programa TS con el tsconfig del servicio (falla con extends roto o sin RouteGroup)
│   │   ├── literal.ts               tsToJSON()/tsToString(): evalúa literales y constantes del AST
│   │   ├── rutas.ts                 extraerRutas(): RouteGroup → grupos/operaciones (+ avisos); separarQuery() (query string del resumen)
│   │   ├── ast.ts                   buscarPropiedad()/resolverExpresion(): utilidades de AST comunes
│   │   ├── contrato.ts              leerContrato(): `Contract<T>()` → tipos (type checker) + errors/description/envelope
│   │   ├── esquema.ts               GeneradorEsquemas: tipo TS → JSON Schema (components.schemas + $ref)
│   │   ├── jsdoc.ts                 LectorJSDoc: description/@property/@deprecated de tipos y propiedades
│   │   ├── openapi.ts               construirOpenAPI(): modelo → IOpenAPI
│   │   ├── visibilidad.ts           esPrivada() (criterio de `public` de doc-backend), compararParaNombres() (orden de reparto de nombres)
│   │   ├── validar.ts               validarOpenAPI(): coherencia ($ref, paths, parámetros)
│   │   ├── avisos.ts                IAviso, ubicacionDe(), formatearAviso()
│   │   └── modelo.ts                tipos del modelo intermedio
│   ├── comando.ts                   Comando() — ejecuta proceso y captura stdout/stderr
│   ├── deploy.ts                    run() — compila todos los workspaces para producción
│   ├── devel.ts                     run() — arranca modo desarrollo (compilar+ejecutar)
│   ├── init.ts                      init() — inicializa/normaliza todo el monorepo
│   ├── log.ts                       Log — helpers info/error con timestamp
│   ├── packagejson.ts               IPackageJson, IPackageJsonLegacy — tipos de package.json
│   ├── patches.ts                   aplicarPatches() — lanza `yarn run patch:apply`
│   ├── pubsub.ts                    alta/estado/reset/limpiar/preparar/vigilar — orquesta @mr/core-dev/pubsub/*
│   ├── update.ts                    init() — init + framework update + patch:apply + yarn update
│   ├── workspace.ts                 Workspace — clase base con watcher chokidar
│   ├── yarn.ts                      install(), update() — operaciones Yarn (install/dedupe/upgrade)
│   │
│   ├── config/
│   │   ├── index.ts                 gestionar() — menú principal de `mrpack config`
│   │   ├── menu.ts                  seleccionar/elegirUno/alternarMatriz — primitivas TUI readline
│   │   │                            (Render y helpers TTY importados de utiles/tty.ts)
│   │   ├── datos.ts                 cargarConfig/guardarConfig/listarWorkspacesConInfo/existeI18n
│   │   ├── workspaces.ts            gestionarWorkspaces() — pantalla única (matriz i18n + workspaces)
│   │   └── frameworks.ts            gestionarFrameworks() — submenú autoupdates/patches
│   │
│   ├── framework/
│   │   ├── index.ts                 Re-exporta todo desde cliente.ts y gestor/index.ts
│   │   ├── cliente.ts               add/remove/checkCliente/recompilarCliente/getAutor/pullPackage/…
│   │   └── gestor/
│   │       ├── index.ts             gestionar/actualizarTodo/enviarTodo/resetearTodo
│   │       ├── acciones.ts          ejecutarAcciones() — aplica la lista de Accion[]
│   │       ├── borrados.ts          gestionarBorrados() — `framework --borrados`: resucitar y recuperar rutas
│   │       ├── datos.ts             construirInfoPaquetes/listarNombresGCS — enum Accion, IPaqueteGestion
│   │       ├── logs.ts              escribirLog/escribirLogPush/actualizarIndiceLogs
│   │       ├── pagina.ts            alturaPagina() — pageSize de inquirer que quepa en la consola
│   │       └── tabla.ts             GestorTabla — TUI interactiva (tabla/lista/diff)
│   │                                (Render de utiles/tty.ts; LCS de utiles/diff.ts)
│   │
│   ├── init/                        Plantillas de fichero generadas por init()
│   │   ├── app.ts                   APP(config) → string — plantilla app.js
│   │   ├── attributes.ts            ATTRIBUTES — .gitattributes
│   │   ├── datadog.ts               DATADOG — static-analysis.datadog.yml
│   │   ├── devel.ts                 DEVEL — devel.js
│   │   ├── dockerfile.ts            parchearCorepack() — Yarn preparado con `corepack install` en los
│   │   │                            Dockerfile propios, como en deployment/std (pruebas en spec/init/)
│   │   │                            parchearArranque() / lineaArranque() — run.sh con `exec node <yarnPath>`,
│   │   │                            para que SIGTERM llegue a Node
│   │   ├── instrumentation.ts       comprobarInstrumentation() — `instrumentation.ts` de los workspaces Next.js (arranque del
│   │   │                            heartbeat de pods); decidirInstrumentation() (pura), dependenciasInstrumentation()
│   │   │                            (`@mr/core-workload` en devDependencies), aplicaInstrumentation(); pruebas en spec/init/
│   │   ├── editorconfig.ts          EDITORCONFIG — .editorconfig
│   │   ├── ignore.ts                IGNORE — .gitignore
│   │   ├── node.ts                  NODE_VERSION — versión mayor de Node que escribe en .node-version
│   │   ├── lint.ts                  checkLint() — devDependencies, scripts `lint`/`lint:fix` y
│   │   │                            eslint.config.mjs de la raíz, a partir de @mr/core-lint
│   │   ├── run.ts                   initRun() — acciones del IDE (.run/*.run.xml), también las de Pub/Sub
│   │   └── workspace-deps.ts        checkWorkspaceDeps() — `workspace:*` en las devDependencies
│   │                                que apuntan a otro workspace del monorepo; workspacesDelMonorepo()
│   │
│   ├── manifest/
│   │   ├── index.ts                 ManifestLoader<T,K> — cargador base abstracto de mrpack.json
│   │   ├── root/
│   │   │   ├── index.ts             ManifestRootLoader — carga mrpack.json raíz del monorepo
│   │   │   └── deploy/
│   │   │       ├── index.ts         ManifestRootDeploy — sección deploy del manifest raíz
│   │   │       ├── build.ts         ManifestRootDeployBuild — config build del deploy raíz
│   │   │       └── run.ts           ManifestRootDeployRun — config run del deploy raíz
│   │   └── workspace/
│   │       ├── index.ts             ManifestWorkspaceLoader — carga mrpack.json de workspace
│   │       ├── legacy.ts            IManifestLegacy — estructura legacy de mrpack en package.json
│   │       ├── development.ts       ManifestWorkspaceDevelopment — sección development
│   │       ├── build/
│   │       │   ├── index.ts         ManifestWorkspaceBuild — sección build
│   │       │   ├── database.ts      ManifestWorkspaceBuildDatabase — config DB
│   │       │   └── bundle/
│   │       │       ├── index.ts     ManifestWorkspaceBuildBundle — config bundle
│   │       │       ├── base.ts      ManifestWorkspaceBuildBundleBase
│   │       │       └── componentes.ts ManifestWorkspaceBuildBundleComponentes
│   │       └── deployment/
│   │           ├── index.ts         ManifestWorkspaceDeployment — sección deployment
│   │           ├── credenciales.ts  ManifestWorkspaceDeploymentCredenciales
│   │           ├── kustomize.ts     ManifestWorkspaceDeploymentKustomize
│   │           ├── imagen/
│   │           │   ├── index.ts     ManifestWorkspaceDeploymentImagen
│   │           │   └── entorno.ts   ManifestWorkspaceDeploymentImagenEntorno
│   │           ├── lambda/
│   │           │   └── index.ts     ManifestWorkspaceDeploymentLambda
│   │           └── storage/
│   │               ├── index.ts     ManifestWorkspaceDeploymentStorage
│   │               └── buckets.ts   ManifestWorkspaceDeploymentStorageBuckets
│   │
│   ├── paquete/
│   │   ├── index.ts                 Paquete — ciclo de vida GCS (pull/push/reset/checkUpdate/…)
│   │   │                            + subirLogHtml() — sube el log HTML del último push
│   │   ├── autoria.ts               stripAutoria()/versionAutoria()/conAutoria() — bloque de
│   │   │                            autoría de los .ts, con LF o CRLF (pruebas en spec/paquete/)
│   │   ├── borrados.ts              borrados.json: rutas ya borradas (envío las frena, update limpia restos)
│   │   ├── bin.ts                   enviaBinMin()/compilarBinMin() — si el paquete envía bin/min
│   │   │                            y su recompilación en producción (escribe bin/hash.md5)
│   │   ├── directory.ts             PaqueteDirectory — árbol de directorios recursivo
│   │   ├── file.ts                  PaqueteFile — nodo hoja con hash MD5; reexporta stripAutoria()
│   │   ├── package-json.ts          packageJsonTrasUpdate() — package.json raíz tras un update:
│   │   │                            la mezcla con la versión remota, o el remoto si hay conflicto
│   │   ├── push-log.ts              IPushLogData/IArchivoConDiff — tipos y generador HTML del
│   │   │                            log de push; subirLogHtmlPush() — sube a GCS
│   │   │                            (LCS de utiles/diff.ts)
│   │   ├── root.ts                  PaqueteDirectoryRoot — directorio raíz con versión
│   │   └── storage.ts               PaqueteStorage — acceso GCS (stable.txt, ZIP upload/download)
│   │
│   └── workspace/
│       ├── build-id.ts              Previsión del BUILD_ID de Next sin compilar (PREVER_BUILD_ID, md5Fichero)
│       ├── compilar.ts              Compilar — compila/empaqueta un workspace (rspack/nextjs/…)
│       ├── i18n.ts                  I18N extends Workspace — lanza mrlang generate --watch
│       └── service.ts               Service extends Workspace — ejecuta/compila un servicio
│
└── utiles/
    ├── diff.ts                      calcularDiffOps/indicesConContexto — algoritmo LCS compartido
    ├── merge.ts                     merge3() — diff3 3-way merge con marcadores de conflicto
    ├── output-capture.ts            interceptarSalida() — redirige stdout/stderr durante TUI
    ├── tty.ts                       Render/prepararTTY/restaurarTTY — primitivas TTY compartidas
    └── version.ts                   parsearFechaVersion/compararVersiones/maquetarVersion/incrementarVersion
```

---

## Módulos raíz

### `main.ts`
```
Entrypoint. Instala source-map-support y delega en MRPack.run().
```

### `Modulo` — la clase base, ahora en `@mr/core-cli/modulo`

Salió de aquí el 2026-09-04, al separar `mrlang` en su propio workspace: la compartían las dos CLI.
Su firma y su comportamiento están en
[`@mr/core-cli/CODEMAP.md`](../../core/cli/CODEMAP.md). Los 8 módulos de `modulos/` la extienden
igual que antes, solo cambia de dónde se importa:

```ts
import {type IModulo, type IModuloConfig, Modulo} from "@mr/core-cli/modulo";
```

### `mrpack.ts`
```ts
export class MRPack<T extends IMRPackConfig> extends Modulo<T> {
    // Submódulos: "autodoc"|"config"|"devel"|"deploy"|"framework"|"init"|"pubsub"|"update"
    public static override run(): void
    protected override async run(): Promise<void>       // muestra versión del CLI
    protected override async parsePositionals(positionals: string[]): Promise<void>
    protected async parseParams(config: IMRPack, positionals: string[]): Promise<void>  // delega en ModuloXxx.run()
}
```

---

## Módulos CLI (`modulos/`)

| Fichero | Clase | Flags CLI | Delega en |
|---------|-------|-----------|-----------|
| `auto-doc.ts` | `ModuloAutoDoc` | `--env <string>`, `--out <dir>`, `--dry-run`, `--servicio <ws>`, `--strict` | `clases/auto-doc/index.ts → run()` |
| `config.ts` | `ModuloConfig` | _(ninguno extra)_ | `clases/config → gestionar()` |
| `deploy.ts` | `ModuloDeploy` | `--env produccion\|test` | `clases/deploy.ts → run()` |
| `devel.ts` | `ModuloDevel` | `-c/--compilar`, `-e/--ejecutar`, `-f/--forzar`, `-w/--watch`, `-p/--pubsub`, `--solo=<ws>[,<ws>]` | `clases/devel.ts → run()` |
| `framework.ts` | `ModuloFramework` | `-u/--update`, `-r/--reset`, `-s/--send`, `-y/--yes` | `clases/framework → actualizarTodo/resetearTodo/enviarTodo/gestionar` |
| `init.ts` | `ModuloInit` | _(ninguno extra)_ | `clases/init.ts → init()` |
| `pubsub.ts` | `ModuloPubSub` | `-u/--up`, `-s/--status`, `-r/--reset`, `-l/--limpiar` (una sola por llamada) | `clases/pubsub.ts → alta/estado/reset/limpiar` |
| `update.ts` | `ModuloUpdate` | _(ninguno extra)_ | `clases/update.ts → init()` |

---

## Clases principales

### `clases/workspace.ts` — `Workspace`
```ts
export interface IWorkspace { nombre: string; path?: string; root: string; watch: boolean; }

export class Workspace {
    public addHijo(ws: Workspace): void
    public async init(): Promise<void>      // run() + initWatcher() si watch; idempotente
    public parar(): void                   // cierra el FSWatcher
    public cambio(): void                  // notifica a hijos
    protected async run(): Promise<void>   // override para compilar
    protected initWatcher(): void
}
```

### `clases/workspace/service.ts` — `Service extends Workspace`
```ts
export const enum FrameworkUpdates { all="all", daily="daily", weekly="weekly" }
export function sanitizeFrameworkUpdates(value: unknown): FrameworkUpdates
export type GrupoWorkspace = "browser" | "cronjobs" | "jobs" | "services";
export function grupoDeploy(tipo: ManifestDeploymentKind): GrupoWorkspace|undefined  // deploy.type → grupo; undefined si no gestionable (p.ej. "worker")
export interface IWorkspaceFlags { ejecutar?:boolean; compilar?:boolean; }
export interface IConfigWorkspacesI18n { enabled?:boolean; watch?:boolean; }  // enabled: inicia el paso i18n al compilar; watch: i18n observa cambios (independiente del -w global)
export interface IConfigWorkspaces {
    i18n?: IConfigWorkspacesI18n;  // solo presente si existe el workspace i18n
    browser?: Record<string,IWorkspaceFlags>;
    cronjobs?: Record<string,IWorkspaceFlags>;
    jobs?: Record<string,IWorkspaceFlags>;
    services?: Record<string,IWorkspaceFlags>;
}
export function flagsWorkspace(workspaces: IConfigWorkspaces|undefined, nombre:string): IWorkspaceFlags  // busca por nombre en los 4 grupos deploy.type (no incluye i18n)
export interface IConfigServices {
    workspaces?: IConfigWorkspaces;
    framework?: {patch?:string; updates: FrameworkUpdates};  // patch: último RXXX aplicado por patch:apply, primera propiedad
    pubsub?: IConfigEmuladorParcial;                         // {host?, proyecto?, pushHost?} del emulador de Pub/Sub local (@mr/core-dev/pubsub/config)
}
export interface IService extends IWorkspace { pad; compilar; ejecutar; forzar; global: IConfigServices; solo?: string[]; }
// Service: lanza/reinicia el proceso del servicio con spawn; respeta config.workspaces.json
// (flags ejecutar/compilar resueltos vía flagsWorkspace(), sin importar en qué grupo esté)
export class Service extends Workspace {
    public updateGlobal(config: IConfigServices): void
    public setEntorno(entorno: Record<string,string>): void            // variables que se SUMAN al env del proceso de ejecución (no al de los compiladores); antes de init()
    public setAntesDeReiniciar(hook: () => Promise<void>): void        // se espera antes de cada reinicio automático (caída a los 30 s, cronjob a los 10 min); si falla se registra y se reinicia igual
    public async esEjecutable(): Promise<boolean>                      // por runtime (no browser/cfworker/php); false si el mrpack.json no carga
}
// checkEjecucion(): con `solo` definido el workspace se ejecuta si y solo si su nombre está en `solo`, SIN mirar el flag
// `ejecutar` de config.workspaces.json (sí -e, runtime, manifest.enabled y manifest.devel.enabled)
```

### `clases/workspace/compilar.ts` — `Compilar`
```ts
export class Compilar {
    public static async build(basedir:string, name:string, path:string): Promise<Compilar|null>
    public checkDependencias(compilaciones: Compilar[]): void
    public get dependiente(): boolean
    public async pack(env:string, manifest: ManifestRoot): Promise<void>
    public static async md5Deps(basedir:string): Promise<void>
}
```

En los workspaces Next, `pack()` prevé el `BUILD_ID` antes de compilar (`build-id.ts`: carga el
`next.config` con el cargador de Next y llama a `generateBuildId()`), calcula con él el hash de la
imagen (`hashServicio()`) y, si coincide con el desplegado, no lanza `next build`. `hashServicio()`
calcula el hash, `esNuevaVersion()` lo compara con el de `tags.json` y `registrarVersion()` escribe
`version.txt`, `hash.txt` y, si hay versión nueva, `nuevo.txt`. A los workspaces desactivados,
`mantenerVersion()` les escribe la versión desplegada: su `hash.txt` entra en el hash de los que
dependen de ellos. Sigue la misma regla (`getVersion()`) que `deployment/std/bin/mantener-version`.

### `clases/workspace/build-id.ts`
```ts
export const PREVER_BUILD_ID: string                 // script de `node -e` que escribe el BUILD_ID tras una marca
export function leerBuildId(salida: string): string|undefined
export function md5Fichero(ruta: string, contenido: string): string   // = md5Dir() de un fichero con ese contenido
```

### `clases/workspace/i18n.ts` — `I18N extends Workspace`
```ts
export class I18N extends Workspace {
    // this.compilar = global.workspaces?.i18n?.enabled ?? true (gatea si se lanza mrlang generate)
    // this.watch (heredado de Workspace) ahora lo fija devel.ts con workspaces?.i18n?.watch ?? false,
    // ya no con el flag -w/--watch global de `mrpack devel`
    // Lanza `mrlang generate` (con `--watch` solo si `this.watch`); se reinicia ante cambios .json
    // initCompilar() espera (deferred) a la 1ª línea de stdout/stderr del proceso para
    // considerarlo arrancado; el handler `close` (fix: antes ausente) también resuelve ese
    // deferred, necesario porque `Generate.run()` (mrlang/clases/generate.ts) no escribe NADA
    // por consola cuando corre sin --watch — sin el handler, `initCompilar()` (y quien espera
    // `i18n.init()`, es decir `devel.ts`) se quedaba bloqueado para siempre
    public updateGlobal(config: IConfigServices): void
}
```

### `clases/paquete/index.ts` — `Paquete`
```ts
export const enum PaqueteTipo { root="root", core="core", user="user", legacy="legacy" }
export const enum EstadoArchivo { Cambiado="cambiado", Nuevo="nuevo", Eliminado="eliminado" }
export const enum OrigenArchivo { Local="local", Remoto="remoto", Ambos="ambos" }
export function archivosConservados(entradas:IEntradaActualizacion[]): string[]   // rutas con estado "conservado"
export interface IArchivoCambiado { archivo:string; estado:EstadoArchivo; origen:OrigenArchivo; conflicto?:boolean; }
export interface IPackageFW extends IPackageJson { config: {bucket:string;subible:boolean;tipo:PaqueteTipo}; }

export class Paquete {
    // STATIC
    public static async build(basedir:string): Promise<Paquete>
    public static async loadAll(basedir:string, indexCli?:boolean): Promise<[Paquete,...Paquete[]]>
    public static buildVirtual(npmName:string, tipo:PaqueteTipo, bucket?:string): Paquete
    public static formatVersion(version:string): string
    public static setupConsolaParaUpdate(paquetes:Paquete[]): void
    // INSTANCE
    public readonly nombre: string
    public readonly logs: string[]
    public error: string|undefined                                  // mensaje/stack si applyUpdate lanzó una excepción
    public get versionPublica(): string
    public get esSubible(): boolean
    public invalidarCacheVersion(): void
    public async getVersionRemota(): Promise<string|undefined>
    public getVersionesRemota(): Promise<string[]>
    public async pull(actualizar:boolean): Promise<boolean>          // descarga y aplica última versión
    public async push(autor:string): Promise<boolean>                // empaqueta y sube a GCS; si envía bin/min lo recompila tras estampar autorías (error → this.error)
    public async reset(): Promise<void>                              // descarta cambios locales
    public async checkUpdate(): Promise<string|undefined>
    public async checkCambiosLocales(): Promise<boolean>
    public async applyUpdate(latest:string): Promise<{cambio:boolean;conflictos:boolean;entradas:{archivo:string;estado:"ok"|"error"|"conservado"|"resto"}[]}>
    public async getArchivosCambiados(): Promise<IArchivoCambiado[]|null>
    public async getArchivosModificadosPorUpdate(latest:string): Promise<IArchivoCambiado[]|null>
    public async getArchivosCambiadosCombinados(latest:string): Promise<IArchivoCambiado[]|null>
    public async getDiffFichero(relativePath:string): Promise<{original:string;nuevo:string;offsetOriginal:number;offsetNuevo:number;autor:string}|null>
    public async getDiffFicheroDesdeRemoto(relativePath:string, latest:string): Promise<{…}|null>
    public etiquetaUpdate(latest:string, {padding}?:{padding?:number}): string
    public async subirLogHtml(): Promise<void>   // sube el log HTML del último push a GCS
}
```

### `clases/paquete/push-log.ts`
```ts
export type TEstadoArchivoPush = "cambiado" | "nuevo" | "eliminado"
export interface IArchivoConDiff {
    archivo:string; estado:TEstadoArchivoPush;
    contenidoOriginal:string; contenidoNuevo:string;
}
export interface IPushLogData {
    autor:string; version:string; versionAnterior:string;
    npmName:string; proyecto:string; fecha:Date; archivos:IArchivoConDiff[];
}
export function generarHtmlPush(data:IPushLogData): string   // HTML auto-contenido
export async function subirLogHtmlPush(bucket:string, data:IPushLogData): Promise<void>
// Ruta GCS: logs/{framework}/{version}.html
// Helpers internos: pad2, formatearFechaLocal (hora local + TZ), CSS_HTML_PUSH (constante)
// bin/min/* excluidos de diffs; header sticky con modo compacto (IntersectionObserver)
```

### `clases/paquete/storage.ts` — `PaqueteStorage`
```ts
export class PaqueteStorage {
    public invalidarCache(): void
    public async getLatest(): Promise<string|undefined>      // lee stable.txt de GCS
    public async getListaCache(): Promise<string[]>          // historial de stable.txt
    public async getZIP(nombre:string): Promise<PaqueteDirectoryRootFiles>
    public async subirPaquete(version:string, status:PaqueteDirectoryRoot): Promise<void>
    public async subirLatest(version:string): Promise<void>
    public async getBorrados(): Promise<TBorrados>             // borrados.json ({} si no hay)
    public getBorradosConGeneracion(): Promise<IBorradosRemotos>   // + generación de GCS (0 si no hay)
    public async subirBorrados(borrados:TBorrados, generacion): Promise<void>  // ifGenerationMatch; 412 → Error
    public async listarVersiones(): Promise<string[]>          // de los stable-*.zip del bucket
}
```

### `clases/paquete/borrados.ts` — rutas que el paquete ya ha borrado
```ts
export interface IBorrado { hashes:string[]; version:string }
export type TBorrados = Record<string, IBorrado>          // ruta relativa al paquete → hashes de nodo
export const enum EHuerfano { Borrar="borrar", Avisar="avisar" }
export function registrarBorrados(borrados, antes, despues, version): {borrados:TBorrados; cambio:boolean}
export function resucitados(borrados, antes, despues, permitidas:Set<string>): string[]
export function huerfano(borrados, ruta, hash): EHuerfano|undefined
export function hayBorradosBajo(borrados, dir): boolean
export function sinBinarios(ficheros, binarios:string[]): Record<string,string>
export function estaPermitida(ruta, permitidas:Set<string>): boolean   // `dir/` cubre su directorio
export function validarBorrados(valor:unknown): TBorrados               // lanza si la forma no es la esperada
export const enum EEstadoLocal { Ausente="ausente", Publicado="publicado", Distinto="distinto" }
export function quitarRutas(borrados, rutas:string[]): TBorrados
export function expandirSeleccion(borrados, seleccion:string[]): string[] // `dir/` → todo lo que cuelga
export function agruparPorDirectorio(rutas:string[]): IGrupoBorrados[]
export function versionesAnteriores(versiones:string[], version:string): string[] // de la más nueva a la más vieja
export function expuestasAlUpdate(rutas, estados, recuperados): string[]   // en disco con lo publicado: el update las borraría
```
Lógica pura: solo importa `compararVersiones` de `utiles/version.ts`, que no importa nada (por eso tiene
pruebas en `spec/paquete/borrados.spec.ts`). `Paquete.push()`
llama a `comprobarBorrados()`: con una ruta de la lista que vuelve como nueva y no está en
`--resucitar` (`Paquete.setResucitar()`, desde `modulos/framework.ts`) no envía; si no, sube la lista
nueva tras el ZIP y antes de `stable.txt`. Compara con `antiguo` clonado (`calcularHashCambiado()`
reescanea el disco sobre `status`) y con los binarios de las dos versiones (`binariosDelZip()`). El
update usa `borradosParaUpdate()`: sin las rutas de `--resucitar`, y sin lista si no se puede leer.
`applyUpdate()` y `pull()` pasan la lista a `actualizarVersion(..., {borrados})`, que la deja en
`IUpdateTracker.borrados`: `PaqueteFile.checkCambios()` borra o avisa los ficheros que no son del paquete
en ninguna versión y `PaqueteDirectory.limpiarHuerfanos()` baja a los directorios así.
Los restos que borra el update salen con estado `"resto"` (`archivosRestos()`); lo que borra un envío
queda en `Paquete.borradosEnvio`, y el gestor avisa de las dos cosas (`avisarConservados()` y
`avisarBorradosEnvio()` en `acciones.ts`).

`framework --borrados` (`gestor/borrados.ts`, `gestionarBorrados()`) usa `Paquete.leerBorrados()`,
`estadoBorrados()` (hash de nodo del fichero local frente a los de la lista), `resucitarBorrados()`
(reescribe la lista sin esas rutas, con la precondición de la lectura) y `recuperarPublicado()` (busca la
ruta en los ZIP de `versionesAnteriores()` a la que la borró y la escribe en local). Primero recupera
(solo disco) y después pregunta si sacar las rutas de la lista; `subirBorrados(borrados, generacion)`
recibe la generación de la lectura, no la saca de la caché. El alto de las listas (`pageSize`) sale de
`alturaPagina()` (`gestor/pagina.ts`): si el prompt no cabe en la consola, el terminal hace scroll e inquirer
no puede repintar. Esc o ← (`conEscape()`, que cancela el prompt con su `AbortSignal`) vuelve de la lista de rutas
a la de frameworks y, en esta, sale.

### `clases/paquete/root.ts` — `PaqueteDirectoryRoot`
```ts
export interface IPaqueteDirectoryRoot extends IPaqueteDirectory { version: string; }
export interface PaqueteDirectoryRootFiles {
    status?: PaqueteDirectoryRoot;
    files: {[key:string]: JSZip.JSZipObject};
}
export class PaqueteDirectoryRoot extends PaqueteDirectory {
    public version: string
    public static build(nombre:string, basedir:string): PaqueteDirectoryRoot
    public clone(): PaqueteDirectoryRoot
    public async actualizarVersion(nuevo:PaqueteDirectoryRootFiles, antiguo:PaqueteDirectoryRootFiles): Promise<{actualizado:boolean;conflicto:boolean;entradas:{archivo:string;estado:"ok"|"error"|"conservado"|"resto"}[]}>
    public async resetearVersion(nuevo:PaqueteDirectoryRootFiles): Promise<void>
    public async crearVersion(autor:string): Promise<boolean>
    public async update(basedir:string, autor:string): Promise<boolean>
    public actualizarAutor(versionBase:string, autor:string): void
    public async prepararParaPush(autor:string): Promise<void>
    public getArchivosCambiados(): string[]
    public listarRutas(): string[]
    public getAutorArchivo(ruta:string): string
}
```

### `clases/paquete/directory.ts` — `PaqueteDirectory extends PaqueteFile`
```ts
export interface IPaqueteDirectory extends IPaqueteFile { hijos: Record<string,IPaqueteFile|IPaqueteDirectory>; }
export class PaqueteDirectory extends PaqueteFile {
    // Operaciones recursivas de hash, actualización y reset sobre árbol de directorios
}
```

Un directorio que la versión nueva borra y no está igual que en la anterior pasa por
`borrarConCambios()`: baja a cada hijo como si la versión nueva no lo tuviera (borra los intactos),
anota como `"conservado"` lo que queda y borra el directorio si se ha quedado vacío. Los hijos que lista
su `.mr-bin` se tratan como binarios (en un directorio binario lo que la versión nueva borra se borra
siempre: es salida de compilación). Si la versión nueva quita el `.mr-bin` de un directorio que sigue,
`_procesarExistentes()` lo trata como cualquier fichero borrado.

### `clases/paquete/file.ts` — `PaqueteFile`
```ts
export {stripAutoria} from "./autoria"                     // elimina bloque de autoría de .ts (LF o CRLF)
export interface IEntradaActualizacion { archivo: string; estado: "ok"|"error"|"conservado"|"resto"; conflictos?: IConflictoBloque[] }
export class PaqueteFile {
    // nodo hoja con hash MD5 y métodos de actualización/reset individual
}
```

`"conservado"`: la versión nueva lo borra pero se queda en local por no estar como en la anterior.
`archivosConservados()` (`paquete/index.ts`) los saca de las entradas; con alguno, `applyUpdate()` y
`pull()` pintan `[CONFLICTO]`, el gestor avisa (`avisarConservados()` en `acciones.ts`) y no envía en
`actualizar+enviar`, y el `.pull.md` los lista en `## Conservados`.

---

## Framework (GCS) — `clases/framework/`

### `cliente.ts` (re-exportado desde `index.ts`)
```ts
export async function add(basedir:string, frameworks:string[], visitados?:Set<string>): Promise<boolean>
export async function remove(basedir:string, frameworks:string[]): Promise<boolean>
export async function checkCliente(basedir:string): Promise<string|undefined>   // hash local vs MD5
export async function recompilarCliente(basedir:string, hash:string, config?:{reiniciar?:boolean;skipInstall?:boolean}): Promise<void>
export async function checkMrlang(basedir:string): Promise<void>   // recompila mrlang si bin/versiones o bin/hash.md5 no cuadran
export async function getAutor(): Promise<string>              // git config user.name
export async function getClienteHash(basedir:string): Promise<string>
export async function getClienteMD5(basedir:string): Promise<string>
export async function pullPackage(dir:string, forzar:boolean): Promise<boolean>
export async function leerDepsMrFramework(localDir:string): Promise<string[]>
export async function encontrarWorkspacesConDep(basedir:string, npmName:string): Promise<string[]>
export async function limpiarDevDepsConsumidores(basedir:string, npmNames:string[]): Promise<void>
```

**`checkMrlang()` decide por las versiones de las fuentes, no solo por el md5 del bundle.**
`herramientaDesactualizada()` compara dos sellos de `@mr/core/i18n/bin/`:
- `versiones`: el `version` de `@mr/core-i18n` y de sus workspace `@mr/*` bundleados, que calcula
  `getHerramientaVersiones()` recorriendo las `devDependencies` con `leerDepsMrFramework()`. Es local:
  lo ignoran el `.gitignore` y el `.mr-ignore`.
- `hash.md5`: el md5 de `bin/min/`.

Con solo el md5, un envío que cambiaba el generador sin tocar `bin/` no se detectaba. Si la compilación
falla, `recompilarHerramienta()` no anota nada: `Comando()` resuelve también con `status` distinto de 0.

### `gestor/datos.ts`
```ts
export const enum Accion {
    Nada="nada", Instalar="instalar", Actualizar="actualizar",
    Resetear="resetear", Desinstalar="desinstalar",
    Enviar="enviar", EnviarConUpdate="enviarConUpdate"
}
export interface IPaqueteGestion {
    tipo:""|"core"|"user"|"legacy"; nombre:string; npmName:string; localDir:string;
    paquete:Paquete; instalado:boolean; tieneUpdate:boolean;
    versionLocal:string|undefined; versionLatest:string|undefined;
    esCli:boolean; esLegacy:boolean; tieneCambiosLocales:boolean; versionesRemota:string[];
}
export async function listarNombresGCS(subdir:string, config?:{bucket?:string}): Promise<string[]>
export async function construirInfoPaquetes(basedir:string, config?:{checkCambios?:boolean;bucket?:string;soloInstalados?:boolean}): Promise<IPaqueteGestion[]>
```

### `gestor/index.ts`
```ts
export async function gestionar(basedir:string, config?:{reiniciar?:boolean}): Promise<boolean>
export async function actualizarTodo(basedir:string, config?:{forzar?:boolean;reiniciar?:boolean;frameworkUpdates?:FrameworkUpdates}): Promise<boolean>
export async function enviarTodo(basedir:string, config?:{forzar?:boolean;reiniciar?:boolean}): Promise<boolean>
export async function resetearTodo(basedir:string, config?:{forzar?:boolean;reiniciar?:boolean}): Promise<boolean>
```

### `gestor/acciones.ts`
```ts
export async function ejecutarAcciones(basedir:string, infos:IPaqueteGestion[], accionesArr:Accion[], config?:{reiniciar?:boolean}): Promise<boolean>
// Flujo: instalar → actualizar → resetear → desinstalar → add deps transitivas → install → patches → recompilarCliente → enviar (push + subirLogHtml) → enviarConUpdate (update → push + subirLogHtml); si push deja paquete.error (p. ej. no compila bin/min) no se envía y se avisa → gestionar conflictos
```

### `gestor/tabla.ts` — `GestorTabla`
```ts
export type GestorModo = "todos"|"update"|"reset"|"send"

export class GestorTabla {
    public constructor(infos:IPaqueteGestion[], config?:{modo?:GestorModo;frameworkUpdates?:FrameworkUpdates;defaultAcciones?:Accion[]})
    public static tieneEnviar(info:IPaqueteGestion): boolean
    public static tieneEnviarConUpdate(info:IPaqueteGestion): boolean
    public async run(config?:{autoConfirmMs?:number}): Promise<Accion[]|null>
    // Vistas: "tabla" (navegar ↑↓, cambiar acción ←→) | "lista" (ficheros cambiados) | "diff" (side-by-side)
    // Teclas: ↑↓ navegar, ←→ cambiar acción, n nada, a actualizar todos, r resetear todos, e enviar todos, d ver cambios, Intro confirmar, Esc cancelar
    // Render: Render de utiles/tty.ts; LCS: calcularDiffOps de utiles/diff.ts
}
```

### `gestor/logs.ts`
```ts
export async function escribirLog(basedir:string, info:IPaqueteGestion, entradas:{archivo:string;estado:"ok"|"error"|"conservado"|"resto"}[], logsRaw:string[], error?:string): Promise<string>
export async function escribirLogPush(basedir:string, info:IPaqueteGestion, archivos:string[]): Promise<string>
export async function actualizarIndiceLogs(logDir:string): Promise<void>
// Escribe en tmp/log/{nombre}.pull.md y tmp/log/{nombre}.push.md
```

---

## Config (`config.workspaces.json`) — `clases/config/`

### `index.ts`
```ts
export async function gestionar(basedir:string): Promise<void>
// Menú principal de `mrpack config`. Opciones: "Framework" → gestionarFrameworks()
//                                              · "Workspaces" → gestionarWorkspaces()
```

### `workspaces.ts`
```ts
export async function gestionarWorkspaces(basedir:string): Promise<void>
// Pantalla única (sin submenús), vía alternarMatriz() de menu.ts: fila "i18n" primero
// (casillas enabled/watch, solo si existe el workspace i18n) y a continuación el resto de
// workspaces en orden alfabético, cada uno con las casillas compilar/ejecutar que le
// apliquen según compilable/ejecutable. Persiste workspaces.i18n.{enabled,watch} y
// workspaces.<grupo>.<nombre>.{compilar,ejecutar} en un solo guardarConfig().
```

### `frameworks.ts`
```ts
export async function gestionarFrameworks(basedir:string): Promise<void>
// Submenú: Autoupdates (elegirUno de framework.updates: all/daily/weekly)
//          · Patches (elimina framework.patch para forzar reaplicación)
```

### `datos.ts`
```ts
export const GRUPOS = ["cronjobs","jobs","scripts","services"] as const;  // directorios físicos donde se descubren workspaces
export interface IInfoWorkspace { nombre:string; compilable:boolean; ejecutable:boolean; grupo:GrupoWorkspace }
export async function cargarConfig(basedir:string): Promise<IConfigServices>           // lee con defaults ({workspaces:{}, i18n:true})
export async function guardarConfig(basedir:string, config:IConfigServices): Promise<void>  // safeWrite directo (sin normalización de listas)
export async function listarWorkspacesConInfo(basedir:string): Promise<IInfoWorkspace[]>    // lee mrpack.json de cada workspace; excluye los sin grupo gestionable
// compilable = runtime !== "php" | ejecutable = framework === "meteored" && runtime === "node"
// grupo = grupoDeploy(deploy.type) — grupo de config.workspaces.json, independiente del directorio físico (GRUPOS)
export async function existeI18n(basedir:string): Promise<boolean>
```

### `menu.ts` — primitivas TUI readline
```ts
export interface IMenuOpcion<T> { label:string; value:T; descripcion?:string; disabled?:boolean }
export interface ICheckbox { key:string; label:string; checked:boolean }
export interface IFilaMatriz { label:string; checkboxes:ICheckbox[] }
export async function seleccionar<T>(titulo:string, opciones:IMenuOpcion<T>[], config?:{inicial?:number}): Promise<T|null>
export async function elegirUno<T>(titulo:string, opciones:IMenuOpcion<T>[], config?:{inicial?:number}): Promise<T|null>
export async function alternarMatriz(titulo:string, filas:IFilaMatriz[]): Promise<Record<string,boolean>[]|null>
// Render, prepararTTY, restaurarTTY importados de utiles/tty.ts
// Modo raw + redibujado con Colors.up; ↑↓ navegar fila, ←→ navegar casilla de la fila activa
// (número de casillas variable por fila), Espacio alternar, a/n marcar/desmarcar todas,
// Intro confirmar, Esc cancelar
// anchoColumnas[j] = máximo cb.label.length en la columna j entre todas las filas —
// las etiquetas se rellenan con padEnd() a ese ancho para que las casillas de filas con
// distinto contenido (p.ej. i18n "enabled"/"watch" vs workspace "compilar"/"ejecutar")
// queden alineadas verticalmente
```

---

## Clases de init

### `clases/init.ts`
```ts
export interface IPackageJson extends IPackageJsonBase { config?: IManifestLegacy; }
export async function init(basedir:string): Promise<boolean>
// Flujo: checkCliente → initBase → deleteFiles → limpiarLegacy → corregirGITs
//        → initWorkspaces → checkWorkspaceDeps → initConfig → initRun → initYarnRC → mrlang init (si existe i18n)
// Retorna true si hubo cambios que requieren reinstalar
```

`initBase()` reescribe `scripts` del `package.json` raíz y añade `devel-pubsub` (`yarn mrpack devel -e -p`) solo si
`buscarDeclaraciones()` (`@mr/core-dev/pubsub/descubrir`) encuentra algún `mrpack.pubsub.ts`.

### `clases/init/run.ts`
```ts
export async function initRun(basedir: string, workspaces: IWorkspaces[]): Promise<void>
export function alcanzaDeclaracion(nombre: string, grafo: ReadonlyMap<string, readonly string[]>, conDeclaracion: ReadonlySet<string>): boolean
// Lo llama init() después de initConfig().
```

Genera en `.run/` una acción `{type}-{service}.run.xml` por cada workspace service/cronjob/job habilitado con framework
`meteored`. Si el monorepo tiene algún `mrpack.pubsub.ts` genera además `{type}-{service}.pubsub.run.xml`
(`devel -e -p --solo={service}`) para los que alcanzan una declaración, y cuatro acciones de la raíz
(`mrpack-pubsub-ejecutar|compilar-ejecutar|estado|reset.run.xml`). «Alcanza» (`alcanzaDeclaracion`, pura, tolera ciclos): la
clausura de sus `dependencies`/`devDependencies` con protocolo `workspace:`, él incluido, contiene un workspace con
declaración (`grafoDependencias()` lee los `package.json` de `workspacesDelMonorepo()`). La limpieza (`REGEX_FICHERO`) cubre
`service|cronjob|job-*.run.xml` y `mrpack-pubsub-*.run.xml`, así que un repo que se queda sin declaraciones pierde los de Pub/Sub; un
repo que nunca tuvo no recibe ninguno. `.run.xml` ajenos no se tocan.

`checkCliente()` añade `@mr/core/dev`, `@mr/core/i18n`, `@mr/core/lint` y `@mr/core/network` si faltan
(`framework/cliente.ts → add()`), así que `@mr/core-lint` llega a cualquier monorepo con el primer
`init`.

### `clases/init/instrumentation.ts`
```ts
export async function comprobarInstrumentation(disco: IDiscoInstrumentation): Promise<IDecisionInstrumentation>
export function decidirInstrumentation(existentes: IInstrumentationExistente[]): IDecisionInstrumentation
export function aplicaInstrumentation(config: {framework: string; runtime: string}): boolean
export function dependenciasInstrumentation(devDependencies: Record<string, string>): void
// `checkFiles()` (init.ts) llama a comprobarInstrumentation() en los workspaces node + nextjs; `checkDependencies()` a dependenciasInstrumentation().
```

Genera `instrumentation.ts` (`CONTENIDO_INSTRUMENTATION`: el `register()` que llama a `iniciarHeartbeatNext()` de
`@mr/core-workload/heartbeat/next`, solo con `NEXT_RUNTIME === "nodejs"`) si no existe **ningún** `instrumentation.*` (raíz o `src/`,
cualquier extensión). Nunca reescribe ni pisa uno existente: si hay uno que no contiene `iniciarHeartbeatNext`, solo avisa. El
acceso a disco va inyectado (`IDiscoInstrumentation`) para poder probarlo con un disco real sin cargar `@mr/core-cli`.

### `clases/init/workspace-deps.ts`
```ts
export async function checkWorkspaceDeps(basedir: string): Promise<boolean>
// Lo llama init() después de initWorkspaces(); si devuelve true, init() reinstala.
```

Pone `workspace:*` en cualquier `devDependency` que apunte a otro workspace del monorepo y no use ya el
protocolo `workspace:` (en la práctica, `"*"`). Con `"*"`, Yarn resuelve el local solo mientras nombre y
versión casen; si no, va a npm, y un paquete público con el nombre de uno nuestro entraría sin que nadie
lo pidiera. Recorre **todos** los workspaces de los globs de la raíz, no solo los que normaliza
`initWorkspace()`: los casos estaban sobre todo en `packages/` y `framework/`. Va después de
`initWorkspaces()` porque esa reescribe los `package.json` de los servicios.

### `clases/init/lint.ts`
```ts
export async function checkLint(basedir: string, paquete: IPackageJson): Promise<void>
// Lo llama initBase() sobre el package.json raíz, en el sitio donde antes se borraban sus
// devDependencies.
```

Las `devDependencies` de la raíz **se fijan, no se completan**: quedan exactamente `eslint` (con la
versión que declara `@mr/core/lint/package.json`, el único sitio donde se cambia) y
`@mr/core-lint: workspace:*`. Además escribe los scripts `lint`/`lint:fix` y un `eslint.config.mjs` de
una línea que reexporta `@mr/core-lint/config`. Es un fichero y no un enlace simbólico porque, con PnP,
un enlace a `@mr/core/dev` importaría como `@mr/core-dev`, que no declara `@mr/core-lint`.

Si `@mr/core/lint` no está, deja la raíz como estaba antes del linter: sin `devDependencies`, sin los
scripts y sin el config. `initBase()` vuelve a instalar cuando las `devDependencies` cambian, porque si
no el `yarn.lock` no las tendría y el siguiente `yarn lint` no encontraría `eslint`.

> **Un `init` con un `mrpack` compilado anterior a esto borra las `devDependencies` de la raíz**: es lo
> que hacía antes. Pasó al probarlo, con el bundle de `bin/min/` sin recompilar. Se arregla solo en
> cuanto `checkCliente()` recompila el cliente, que es lo que hace un `update`.

### `clases/update.ts`
```ts
export async function init(basedir:string): Promise<void>
// Flujo: initWS → actualizarTodo(forzar=true) → [si cambio: aplicarPatches + initWS] → update(yarn)
```

### `clases/patches.ts`
```ts
export function aplicarPatches(basedir:string): Promise<void>
// Spawn `yarn run patch:apply` con stdio:"inherit"
```

---

## Clases de deploy

### `clases/deploy.ts`
```ts
export function run(basedir:string, env:string): void
// Carga ManifestRoot → sin generar (deploy.build.enabled a false) termina sin hacer nada
// → Compilar.build para cronjobs/services/jobs → i18n generate (si hay i18n/)
// → Compilar.md5Deps + compilar en paralelo filtrando dependientes
// Sin generar, en Cloud Build la versión desplegada la escribe deployment/std/bin/mantener-version
// (compilar.sh), sin arrancar mrpack.
```

### `clases/devel.ts`
```ts
export interface IConfigEjecucion { compilar:boolean; ejecutar:boolean; forzar:boolean; watch:boolean; pubsub:boolean; solo?:string[]; }
export function run(basedir:string, config:IConfigEjecucion): void
// Si compilar: init + actualizarTodo + install
// Siempre: ejecutarWorkspaces(@mr/core,@mr/user,framework,packages) → ejecutarServices(cronjobs,jobs,scripts,services)
// watch=false (por defecto): no se registra ningún FSWatcher; el proceso termina al acabar los compiladores
// watch=true: Watcher sobre config.workspaces.json para recargar en caliente + watchers de cada Workspace/Service
// I18N es la excepción: su propio watch NO usa `config.watch` (el -w/--watch global), sino
// `config_global.workspaces?.i18n?.watch ?? false`, fijado una sola vez al construir la instancia
// ejecutarServices(): entre la fase 2 (inicializarDeps) y la 3 (init + lanzar), cuando ya existen todos los Service y
// no se ha lanzado nada, comprueba lo que pidió el usuario y, si no se puede cumplir, `process.exitCode = 1`, devuelve
// false y NO se lanza nada:
//   - `--solo`: algún nombre que no sea un workspace ejecutable → error con la lista de los disponibles
//   - `-p` sin `-e` → aviso, se ignora; `-p` con `-e` → clases/pubsub.ts::prepararEjecucion() (fail-closed: sin
//     declaraciones, emulador caído o declaración inválida → no se lanza nada, nunca contra Google Cloud)
```

### `clases/pubsub.ts` — Pub/Sub local
```ts
export const MENSAJE_SIN_DECLARACIONES: string
export interface ISesionPubSub { emulador; topologia; entorno; repo; workspaces; firmas }
export interface IVigilancia { parar(): void; reponer(): Promise<void> }     // reponer() no rechaza nunca; comparte la pasada en curso
export interface IServicioPubSub { setEntorno(...); setAntesDeReiniciar(...) } // lo que necesita de un Service
export function mensajeError(err: unknown): string
export async function hayDeclaraciones(basedir: string): Promise<boolean>
export async function preparar(basedir: string): Promise<ISesionPubSub>      // declaraciones → emulador → evaluar → fusionar → aplicar(arranque)
export async function alta(basedir: string): Promise<void>                   // -u
export async function estado(basedir: string): Promise<void>                 // -s (+ comprobarPush(): GET localhost:<puerto>/admin/pubsub/)
export async function reset(basedir: string): Promise<void>                  // -r (aplicar + purgar)
export async function limpiar(basedir: string): Promise<void>                // -l
export function vigilar(basedir: string, sesion: ISesionPubSub): IVigilancia // cada 15 s (timer unref)
export async function prepararEjecucion(basedir: string, servicios: IServicioPubSub[]): Promise<boolean>  // devel -p
```

Orquesta, sin tocar HTTP ni formato: el motor vive en `@mr/core-dev/pubsub/*` (`buscarDeclaraciones`, `fusionar`,
`EmuladorPubSub`, `resolverConfigEmulador`/`leerConfigEmulador`). Lo propio de aquí: evaluar las declaraciones **fuera de proceso**
(`Comando("yarn", ["workspace","@mr/core-dev","node","pubsub/evaluar.mjs", basedir, ...ws])`), el `repo` (`path.basename(basedir)`),
el log (`Log.label_pubsub`, una línea por recurso) y la vigilancia: `Vigilancia` recarga las declaraciones si cambia el `mtime` de
alguna (o aparece/desaparece una; si falla la evaluación, lo registra y sigue con la anterior), y `aplicar(…, {modo: "vigilancia"})`
solo crea lo que falta — registra `topología restaurada` (o `recurso nuevo dado de alta` si es nuevo) y avisa una vez de cada
diferencia y una vez de que el emulador no responde. Sin declaraciones, `alta/estado/reset/limpiar` lo dicen y terminan sin error y
sin comprobar el emulador. Documentación de uso: `README.md` → `pubsub`.

---

## Clases de auto-doc

### `clases/auto-doc/` (`index.ts`)
```ts
export interface IConfigEjecucion { env?:string; out?:string; dryRun?:boolean; servicio?:string; strict?:boolean; }
export async function run(basedir:string, config:IConfigEjecucion): Promise<void>
// Por cada service de services/ (con main.ts, habilitado, runtime node, framework meteored):
//   crearPrograma(tsconfig del servicio) → extraerRutas() → construirOpenAPI() por deployment (kustomize) → validarOpenAPI()
// Cada servicio se aísla: los correctos se guardan (MySQL "doc".openapi_service/openapi_version o <out>/<deployment>.openapi.json),
// los fallidos se informan y run() rechaza (exit 1). Los avisos solo fallan con --strict.
// Los módulos internos solo importan `typescript` e `import type` (testables en spec/auto-doc/).
// Visibilidad: se documenta todo salvo documentable:false (bloque o super()) y la lista por nombre
// (RouteGroupError, Admin, Favicon); las rutas internal:true salen con `x-internal: true`.
// Contrato (`Contract<T>({errors, description, envelope})` de @mr/core-network, campo `contract` del bloque o de
//   la expresión; el de la expresión gana): leerContrato() pide al checker el tipo de la expresión (propiedad
//   fantasma `types`) y GeneradorEsquemas lo convierte a JSON Schema. Interfaces/alias/enums con nombre y sin
//   genéricos → components.schemas + $ref (los ciclos terminan; colisiones de nombre con sufijo de ruta); lo
//   demás en línea; lo no representable (bigint, Buffer, getters...) → {} con aviso; un tipo sin resolver → error.
//   openapi.ts: requestBody desde `post`, parámetros desde `query`/`headers`, 200 envuelto en RespuestaOK_<Nombre>
//   ({ok, expiracion, data}) y un RespuestaKO por código de `errors`; `envelope:false` = respuesta cruda.
//   El contrato manda sobre los spec literales (post/query/headers/response); sin contrato la ruta no cambia.
//   Sin `response` en el contrato, el `response` literal es el `data`. El envoltorio se nombra por el tipo de
//   `data` (RespuestaOK_<Nombre>[_opcional], o RespuestaOK_<hash> si va en línea); RespuestaKO/RespuestaOK* reservados.
//   `Authorization` (contrato o literal) → components.securitySchemes.IdToken + `security` en la operación;
//   `Accept`/`Content-Type` se omiten con aviso. `resumen` con `?k=v` → path sin query + parámetros `query`.
//   validarOpenAPI(doc, ubicaciones) sitúa sus errores con la ubicación de la operación y comprueba los `security`.
//   El manifest se carga dentro del aislamiento por servicio.
// Almacén (almacen.ts, `guardarDocumentos()`): una transacción por deployment (SELECT ... FOR UPDATE en openapi_service);
//   inserta openapi_version solo si hash (canonico.ts: SHA-256 del documento canónico) != hash de la versión vigente;
//   después marca removed_at en los deployments del repository que ya no están en ningún mrpack.json (listarDeployments
//   en index.ts; sin bajas si un manifest no se lee o con --servicio). Funciones puras en canonico.ts: canonico(),
//   hashDocumento(), necesitaVersion(), calcularBajas(), normalizarRepositorio(), aplicarSocket() (MYSQL_SOCKET).
//   DDL en mapping/ddl-create.sql (se aplica a mano en la base `doc` de cada proyecto). La tabla `openapi` ya no se escribe.
// Topología (topologia.ts, BAK-1810 «Probar»): con --env test|produccion y un clon de kustomize en <basedir>/kustomizar, por cada
//   deploy.kustomize[] {name, dir} de un workspace target k8s, leerTopologia() lee SOLO (ruta validada con ^[a-z0-9-]+$, sin
//   enlaces simbólicos, ≤64 KiB, contenido nunca registrado) _all/kustomization(.tmpl).yaml, <env>/kustomization.yaml y, si se aplica
//   Y _all declara router.yaml (D17′), <env>/router.json. Nunca tmp/, credenciales/ ni Secret (y `tmp`/`credenciales` se rechazan como dir y name).
//   calcularTopologia() es pura; descarta hosts con sufijo interno (.svc, .cluster.local, .internal, .local, .localhost), etiquetas 0x… o que new URL
//   vuelva IP, y su aviso solo lleva cuántos descartó, nunca su contenido.
//   JSON (openapi_service.topology): {v:1, entorno, kustomizer, publico:{hosts, aplicaRouter, tieneRouter},
//   interno:{servicio:"(proxy|switch)-servicio-<deployment>", namespace, puerto:80}, alone, soloZona}; topology_at = NOW().
//   almacen.ts la escribe en la misma transacción que el documento, fuera del hash. Sin columnas/GRANT (esTopologiaNoSoportada)
//   o sin clon: aviso y sin topología, sin romper la documentación. `run()` registra «N de M deployments con topología».
//   soloZona sale de entornos.json[0].resourceLabels.zona (<basedir>/entornos.json o /root/entornos.json).
// Departamento (departamento.ts, BAK-1810, restricción por departamento de lo privado en API Docs): openapi_service.dpto
//   (VARCHAR(32) NULL, alter 0002). Con --env test|produccion y el clon de kustomize, por cada deploy.kustomize[] {name, dir} de un
//   workspace target k8s, leerDepartamento() sigue la cadena REAL de kustomizations: <dir>/<name>/<env> → `resources` (`../_all`) →
//   los `resources`/`components` que sean directorios (el componente del kustomizer `<kustomizer>/_componentes/deployment`, que
//   aplica deployment.json con un add de labels/dpto, y los componentes base). El kustomizer NO determina el dpto: `tiempo-web/widget-legacy`
//   usa `services/_componentes/deployment` → backoffice. Orden de kustomize: primero los resources, luego los patches propios, gana el
//   último (el servicio sobrescribe en `_all/deployment.json` con un replace). Un parche con `target.kind` sin pods (HPA, VirtualService) ni se lee.
//   Ruta validada igual que la topología pero para todo el clon (sin enlaces simbólicos en ningún tramo, sin tmp/ ni credenciales/, ≤64 KiB,
//   ≤5 niveles, ≤40 nodos, sin ciclos); el contenido de los ficheros (hay parches con secretos) nunca se registra.
//   Valor válido: ^[a-z0-9-]{1,32}$ (sin `_`, sin mayúsculas; el mismo formato que tendrán DPTO_REGEX de services-comun-meteored y el CHECK de department.id con BAK-1810, duplicado aquí porque @mr/cli no depende del framework). Ante CUALQUIER duda → dpto null con aviso: valor inválido, remove/move/copy o add/replace sobre la
//   etiqueta o sus padres, dos recursos con valores distintos, labels/commonLabels con dpto, patchesStrategicMerge/patchesJson6902/
//   replacements/transformers, parche no JSON6902 que mencione dpto, target con selectores, recurso o parche ilegible, falta el overlay del
//   entorno (los cronjobs/jobs no lo tienen: salen null). calcularDepartamento() es pura (recibe INodoKustomize ya leído).
//   Lambdas (target lambda): departamentoDeLambda() con `deploy.lambda.labels.dpto` del mrpack.json; falta o inválido → null.
//   Semántica de escritura (escribirDepartamento(), misma transacción que el documento y la topología, UPDATE aparte): dpto ausente =
//   no se intentó (sin --env o sin clon k8s) → no se toca; null = se intentó y no se sabe → se escribe NULL (cierra el acceso, no
//   conserva el departamento viejo); valor → se escribe. Sin columna/GRANT (esDepartamentoNoSoportado): aviso y sigue sin dpto.
//   No hay relleno de servicios ya documentados: cada uno coge su dpto en su próximo despliegue.
// programa.ts: crearPrograma() falla si parseado.errors trae algo (extends roto) o si el programa no incluye el fichero de RouteGroup.
// esquema.ts: la pila de recursión sin nombre se aparta al entrar en un componente con nombre (IMenu[] → IMenu → IMenu[] termina en $ref).
// Nombres y alcance `public` (BAK-1814): lo que se reparte por orden de llegada (nombre limpio de un esquema frente a sus
//   homónimos, operationId sin `_2`, description de IdToken) se reparte en el orden de visibilidad.ts::compararParaNombres:
//   públicas antes que privadas (esPrivada: internal o path /private[/...], el mismo criterio que doc-backend) y, dentro de cada
//   lado, por path y método. rutas.ts deja los contratos pendientes (IPendiente) y los lee al final en ese orden; openapi.ts
//   construye las operaciones en ese orden y las coloca en el del código. Así el documento filtrado a `public` no cambia al
//   añadir, quitar o mover operaciones privadas, ni con el orden en que TypeScript descubre los ficheros.
//   esquema.ts::union convierte las alternativas no literales en el orden de su declaración (claveDeOrden), no en el de
//   `tipo.types` (id interno del checker, que cambia con lo que se resolvió antes, privado incluido). La clave incluye,
//   recursivamente, las de los argumentos de tipo: si no, `IA[] | IB[]` con IA/IB homónimos empatarían.
//   openapi.ts ordena `tags` por nombre (el orden de los grupos sigue al de los ficheros). rutas.ts::leerInternal: un
//   `internal` que no evalúa a booleano se documenta como interno, con aviso (nunca público por defecto).
```

---

## Manifest (`clases/manifest/`)

### `index.ts` — `ManifestLoader<T,K>`
```ts
export abstract class ManifestLoader<T, K extends ManifestRoot<T>> {
    public static getFile(basedir:string): string
    public manifest: K
    public abstract check(manifest?:Partial<T>, paquete?:IPackageJsonLegacy): T
    public async load(env?:boolean, paquete?:IPackageJsonLegacy): Promise<ManifestLoader<T,K>>
    public async save(): Promise<void>
    public fromLegacy(legacy:IManifestLegacy, paquete?:IPackageJsonLegacy): ManifestLoader<T,K>
}
```

### Loaders concretos
| Clase | Fichero | `mrpack.json` que carga |
|-------|---------|------------------------|
| `ManifestRootLoader` | `root/index.ts` | Raíz del monorepo |
| `ManifestWorkspaceLoader` | `workspace/index.ts` | Workspace individual (service/job/…) |

---

## Yarn (`clases/yarn.ts`)
```ts
export async function install(basedir:string, config?:{verbose?:boolean;install?:boolean;optimize?:boolean}): Promise<void>
// yarn install + yarn dedupe --strategy highest
export async function update(basedir:string, doInstall:boolean): Promise<void>
// yarn set version latest + (opcional) install + yarn upgrade-interactive + install
```

---

## Utilidades (`utiles/`)

### `Colors` — ahora en `@mr/core-cli`

Los dos ficheros de colores salieron de aquí el 2026-09-04: las constantes ANSI están en
`@mr/core-cli/colors/base` y la paleta cíclica de 21 combinaciones —la que da a cada workspace su
color en `mrpack devel`— en `@mr/core-cli/colors`. Firmas en
[`@mr/core-cli/CODEMAP.md`](../../core/cli/CODEMAP.md).

`utiles/tty.ts` es el único consumidor de la base que queda en `mrpack`; el resto usa la cíclica.

### `diff.ts` — algoritmo LCS compartido
```ts
export interface IDiffRawOp { tipo:"equal"|"add"|"remove"; linea:string; }
export const DIFF_CONTEXTO: number        // líneas de contexto por defecto (3)
export function calcularDiffOps(aLines:string[], bLines:string[], maxLineas:number): IDiffRawOp[]|null
export function indicesConContexto(ops:IDiffRawOp[], contexto?:number): Set<number>
// Usado por: GestorTabla (tabla.ts) y generarHtmlPush (push-log.ts)
```

### `tty.ts` — primitivas TTY compartidas
```ts
export class Render {
    public dibujar(lineas:string[]): void   // redibuja bloque, borrando el anterior
    public limpiar(): void                 // borra todas las líneas dibujadas
}
export function prepararTTY(): void        // raw mode + keypress + ocultar cursor
export function restaurarTTY(): void       // restaurar modo normal + mostrar cursor
// Usado por: menu.ts (config) y GestorTabla (tabla.ts)
```

### `version.ts`
```ts
export function parsearFechaVersion(version:string): Date
export function compararVersiones(a:string, b:string): number  // -1/0/1
export function maquetarVersion(version:string): string        // "YYYY.MM.DD+N" → 13 chars
export function incrementarVersion(version:string, autor:string): string
```

### `merge.ts`
```ts
export default function merge3(base:string, version1:string, version2:string, filename:string): {text:string; conflict:boolean}
// diff3 3-way merge; conflictos marcados con <<<<<<< LOCAL / >>>>>>> REMOTE
```

### `output-capture.ts`
```ts
export function interceptarSalida(esCli:()=>boolean, logs:string[]): ()=>void
// Intercepta stdout/stderr: si esCli() pasa directo, si no acumula en logs[]
```

---

## Grafo de dependencias (simplificado)

```
MRPack
  └─→ ModuloDevel   → clases/devel    → init, actualizarTodo, Workspace, Service, I18N, yarn.install
  └─→ ModuleDeploy  → clases/deploy   → Compilar, ManifestRootLoader, Comando
  └─→ ModuloConfig  → clases/config   → gestionar → gestionarWorkspaces (menu TUI + datos config.workspaces.json)
  └─→ ModuloFramework → clases/framework → gestionar/actualizarTodo/enviarTodo/resetearTodo
                          └─→ gestor/datos      → Paquete, GCS (Storage)
                          └─→ gestor/acciones   → Paquete.applyUpdate/push/reset/subirLogHtml, aplicarPatches, recompilarCliente
                          └─→ gestor/tabla      → GestorTabla (TUI readline + Render de utiles/tty + LCS de utiles/diff)
                          └─→ gestor/logs       → tmp/log/*.md
  └─→ ModuloInit    → clases/init     → checkCliente, initBase, initWorkspaces, ManifestWorkspaceLoader, yarn.install
                          └─→ init/run → buscarDeclaraciones (@mr/core-dev/pubsub), workspacesDelMonorepo
  └─→ ModuloPubSub  → clases/pubsub   → @mr/core-dev/pubsub/*, Comando (evaluar.mjs), Log
  clases/devel → clases/pubsub (prepararEjecucion) → Service.setEntorno/setAntesDeReiniciar
  └─→ ModuloUpdate  → clases/update   → init(clases/init), actualizarTodo, aplicarPatches, yarn.update
  └─→ ModuloAutoDoc → clases/auto-doc → TypeScript API, ManifestWorkspaceLoader, MySQL

Paquete → PaqueteStorage → GCS
Paquete → PaqueteDirectoryRoot → PaqueteDirectory → PaqueteFile
Paquete → push-log → subirLogHtmlPush → GCS (logs/{framework}/{fecha}/*.html)

utiles/diff  ← GestorTabla (tabla.ts), push-log.ts
utiles/tty   ← menu.ts (config/), GestorTabla (tabla.ts)
```

---

## Notas de convención

- Todas las funciones de módulo (`init`, `run`, `update`) reciben `basedir: string` como primer argumento (raíz absoluta del monorepo).
- Los flags de los módulos CLI se mapean 1:1 a sus interfaces `IDevel`, `IDeploy`, `IFramework`, etc.
- `actualizarTodo/enviarTodo/resetearTodo` retornan `Promise<boolean>` indicando si hubo cambios efectivos.
- La consola de progreso usa `Colors.up(N)` para sobreescribir líneas; `interceptarSalida` protege la TUI durante operaciones paralelas.
- Los logs de operaciones GCS se escriben en `{basedir}/tmp/log/` como ficheros Markdown.
- Los logs HTML de push se suben a GCS en `logs/{framework}/{version}.html` (nombre del framework sanitizado, `+` → `_` en la versión).
- El algoritmo LCS para diffs está centralizado en `utiles/diff.ts`; los consumidores solo añaden el formato de salida (ANSI o HTML).
- Las primitivas TTY (`Render`, `prepararTTY`, `restaurarTTY`) están centralizadas en `utiles/tty.ts`.
- Los ficheros `bin/min/*` se excluyen de los diffs HTML (mismo criterio que `GestorTabla.esDiffable` en `tabla.ts`).

## Refactorización 2026-07-03

- Eliminado código muerto confirmado: `clases/plugin/manager.ts`, `clases/plugin/template.ts` y `remove()` de `framework/cliente.ts` (ninguno tenía referencias en el resto de `@mr/cli/src`).
- Corregido bug de tipos real en `manifest/workspace/deployment/index.ts`: `Exclude<IManifestDeployment, "kustomize">` no elimina la propiedad de un tipo objeto (`Exclude` opera sobre uniones); sustituido por `Omit`.
- Corregidos nombres de parámetros copy-paste: `database.ts` usaba `imagen` como nombre de parámetro, `root/deploy/build.ts`/`run.ts` usaban `devel`.
- `mrpack.ts`: los módulos CLI (`autodoc`, `config`, `devel`, ...) ahora se definen en una única lista de metadatos (`MRPack.MODULOS: IModuloMeta[]`) en vez de estar duplicados en un array, un `switch` y el texto de ayuda por separado.
- Sustituidos los `new Promise(...)` por `Deferred<T>` en `config/menu.ts`, `workspace/i18n.ts` y `workspace/service.ts`.
- Extraído `Workspace.detenerProceso()` (en `clases/workspace.ts`) para eliminar la lógica duplicada de "spawn + timeout + `tree-kill`" que existía por separado en `I18N.stopCompilar`, `Service.stopCompilar` y `Service.stopEjecutar`.
- `devel.ts` reutiliza ahora `cargarConfig`/`GRUPOS` de `config/datos.ts` en vez de reimplementar la carga de `config.workspaces.json` y la lista de grupos; `deploy.ts` también usa `GRUPOS`, corrigiendo que antes no incluía el grupo `scripts`.
- Migrados los mensajes de progreso/error de `console.log`/`console.error` a la clase `Log` (`clases/log.ts`) en: `mrpack.ts` (solo el fatal-handler de `modulo.ts`, que se deja como excepción del propio runner), `manifest/index.ts`, `devel.ts`, `deploy.ts`, `patches.ts`, `yarn.ts`, `workspace/compilar.ts`, `init.ts`, `config/frameworks.ts`, `config/workspaces.ts`, `framework/cliente.ts`, `framework/gestor/index.ts`, `framework/gestor/acciones.ts`, `auto-doc.ts`. Se han respetado como excepción legítima los banners/ayuda de `mrpack.ts`/`modulos/*.ts`, los menús TUI de `config/menu.ts` y `framework/gestor/tabla.ts`, y el renderizado de progreso con control de cursor de `paquete/index.ts`.
- `Promise.reject()` sin `Error` sustituido por `throw new Error(...)` con contexto en `workspace/compilar.ts` (rspack/esbuild/next) y `framework/cliente.ts` (`getAutor`).
- Añadidas llaves faltantes en `if`/`for` sin bloque en `paquete/index.ts` y `paquete/file.ts`; eliminada una doble línea en blanco en `gestor/acciones.ts`; sustituidas comparaciones `==`/`!=` por `===`/`!==` en `framework/cliente.ts`.
- Catches silenciosos ahora loguean el error: `JSON.parse` en `gestor/acciones.ts`, `subirLogHtml()` en `gestor/acciones.ts`, `save()` en `manifest/index.ts`.

## Refactorización 2026-07-03 (fase 2 — deduplicación y división de módulos grandes)

- `framework/gestor/index.ts`: extraída la función `ejecutarTablaInteractiva()` compartida por `actualizarTodo`, `enviarTodo` y `resetearTodo` (mostrar `GestorTabla`, traducir el resultado indexado sobre `filtrados` de vuelta a un array indexado sobre `infos`, y loguear cancelación), eliminando ~30 líneas duplicadas 3 veces.
- `paquete/storage.ts`: extraído `ejecutarConLoginRetry<T>()`, que encapsula el patrón "ejecutar operación → si falla por auth reintentar tras `gcloud login` → si falla por 'No such object' devolver valor por defecto" antes duplicado entre `_fetchListaConLogin` y `getZIP()`.
- `auto-doc.ts`: eliminados todos los `any` explícitos (`querySchema`, `tsToJSON`, `resolveIdentifier`, `buildParameters`, `buildSchemaFromResponseObject`, ...), sustituidos por un tipo `JSONValue` y una interfaz `IEsquemaCampo`/`IEsquema` que modelan la forma real de los esquemas de validación de `services-comun`.
- `init.ts` (1141 → 498 líneas): dividido en 8 submódulos cohesivos bajo `clases/init/`: `git.ts` (`corregirGITs`/`corregirGIT`), `legacy.ts` (`limpiarLegacy`), `bundler.ts` → movido a `clases/bundler.ts` (compartido, ver más abajo), `scripts.ts` (`checkScripts`), `dependencias.ts` (`checkDependencies`, `resolverDepsTransitivas`, `versionMasReciente`, `mrNombreADir`), `symlinks.ts` (`initGithub`/`initAgents`), `yarnrc.ts` (`initYarnRC`/`IYarnRC`), `config-workspaces.ts` (`initConfig`/`IWorkspaces`/`sanitizePatch`). `init.ts` conserva solo la orquestación (`init`, `checkCliente`, `initBase`, `checkFiles`, `loadConfig`, `initWorkspace(s)`).
- **Dedup real encontrada durante la división**: `workspace/service.ts` tenía su propia copia (ligeramente distinta, sin chequeo de `reflect-metadata`) de `getBundlerCoherente`/`getBundlerNormalizado`, duplicada con la de `init.ts`. Unificadas en `clases/bundler.ts` (parámetro `dependencies` opcional), usado ahora por `init/scripts.ts`, `init.ts` y `workspace/service.ts`.
- `workspace/service.ts` (766 → 686 líneas): extraídas a `workspace/service-log-utils.ts` las funciones puras de formateo/parsing usadas para el log markdown de compilación: `horaLocal`, `fechaHoraLocal`, `extractFileRefs`. Al extraer `extractFileRefs` se corrigió un bug real de bucle infinito potencial: en la rama `rawPath.includes("node_modules")` se hacía `continue` sin haber avanzado `match = patron.exec(text)`, dejando el `while` en el mismo match para siempre.
- `framework/gestor/tabla.ts` (1280 → 1028 líneas): extraídas a `framework/gestor/diff-render.ts` (258 líneas) todas las funciones estáticas puras de cálculo/renderizado de diff, sin dependencia del estado de `GestorTabla`: `panelMagenta`, `lcsOps`, `alinearOps`, `renderCeldaDiff`, `calcularDiffSideBySide`, `calcularDiff`, `esDiffable`.
- No se ha dividido más `Service` ni `GestorTabla`: el resto de su lógica (spawn/timeout/watchers de procesos; navegación/dibujado interactivo del TUI) está fuertemente acoplada a estado de instancia mutable y es difícil de verificar sin pruebas manuales interactivas; se ha priorizado extraer solo las partes puras y de bajo riesgo.

## Refactorización 2026-07-03 (fase 3 — `Log` sin indentación de `console.group` y etiquetas anidadas)

- `clases/log.ts`: `Log.info`/`Log.error` escriben ahora directamente vía `process.stdout.write`/`process.stderr.write` (con `util.format`) en vez de `console.info`/`console.error`, para no heredar la indentación que añade `console.group()`/`console.groupEnd()` a cualquier llamada de `console.*` (mezclaba mal con el prefijo `[hora][tipo][label]` propio de `Log`).
- Se añade una pila de etiquetas (`pilaEtiquetas`) y una función `etiquetaCompuesta()`: en vez de indentar visualmente los bloques anidados, la propia etiqueta compone el camino de anidamiento, p.ej. `[init]` → `[init cliente]` → `[init cliente yarn]`. Si la etiqueta del grupo más interno coincide con la etiqueta de la llamada actual (caso típico: varias líneas seguidas dentro de la misma sección, como en `yarn.ts`), no se duplica (no aparece `"yarn yarn"`). Los corchetes `[ ]` del prefijo se colorean en morado (`Colors.FgMagenta`) para diferenciarlos visualmente del contenido.
- Nuevos métodos `Log.group(cfg, ...txt)` (loguea igual que `Log.info` con la etiqueta compuesta y apila `cfg.label`) y `Log.groupEnd()` (desapila). Sustituyen al patrón previo `Log.info(cfg, msg); console.group(); ...; console.groupEnd();` en los puntos donde `Log` delimitaba secciones anidadas: `init.ts`, `init/git.ts`, `init/legacy.ts`, `init/yarnrc.ts`, `init/config-workspaces.ts`, `yarn.ts` y los dos `console.groupEnd()` "huérfanos" de `framework/cliente.ts` (cierran un grupo abierto por `init.ts::checkCliente()` antes de `process.exit()`/de lanzar un error).
- No se ha tocado `console.group()`/`console.groupEnd()` en `mrpack.ts` ni en `modulos/*.ts`: ahí se usa solo para indentar texto de ayuda (`console.log` directo), sin relación con `Log`.

## Refactorización 2026-07-13 (limpieza de imports/`type` y división de `paquete/index.ts`)

- Revisión con `tsc --noEmit --noUnusedLocals --noUnusedParameters --isolatedModules --verbatimModuleSyntax` sobre todo `mrpack/`: eliminados imports no usados (`legacy.ts`) y convertidos a `import type`/especificador `type` varios imports usados solo como tipo (`deployment/imagen/index.ts`, `deployment/lambda/index.ts`, `modulos/auto-doc.ts`); renombrados parámetros no usados con el prefijo `_` (`modulo.ts::parsePositionals`, `mrpack.ts::parseParams`); eliminado el campo muerto `consolaEscribiendo` de `Paquete` (se asignaba pero nunca se leía).
- `clases/log.ts` / `clases/workspace/service-log-utils.ts`: `horaLocal`/`fechaHoraLocal` estaban duplicadas entre ambos ficheros; extraídas a `utiles/fecha.ts` (nuevo) y reexportadas donde hacía falta.
- `clases/workspace/i18n.ts`: eliminado un bloque de código comentado muerto (`// this.compilador.on("close", ...)`).
- `paquete/index.ts` (1073 → 847 líneas): dividido en 3 piezas cohesivas, siguiendo el mismo criterio de "extraer solo lo puro/de bajo acoplamiento" usado en la fase 2 con `Service`/`GestorTabla`:
  - `paquete/consola.ts` (nuevo): `ConsolaEstado`, `STATUS`, `IConsola` y la clase `PaqueteConsola`, que encapsula el estado de renderizado de la consola de progreso (antes 7 campos sueltos `consola*` en `Paquete`) con métodos `ajustarPadding()`, `configurarPosicion()`, `render()`, `formatVersionNueva()` y el getter `actual`.
  - `paquete/archivos-cambiados.ts` (nuevo): `EstadoArchivo`, `OrigenArchivo`, `IArchivoCambiado` y la función pura `combinarArchivosCambiados(locales, remotos)`, extraída de `getArchivosCambiadosCombinados()`. `paquete/index.ts` reexporta estos tres símbolos para no romper a los consumidores externos (`framework/gestor/tabla.ts`, `framework/gestor/diff-render.ts`), que siguen importándolos desde `"../../paquete"`.
  - `paquete/push-log.ts`: se le añade la función exportada `capturarDatosPush(...)`, movida tal cual desde el método privado `Paquete.capturarDatosPush` (solo usaba `this.basedir`/`this.nombre` del estado de instancia, por lo que era casi una función pura; encaja mejor junto al resto de lógica de `IPushLogData`).
  - No se ha tocado el resto de `Paquete` (`pull`, `push`, `reset`, `applyUpdate`, ciclo de vida de actualización): sigue fuertemente acoplado a estado mutable y E/S real (GCS, npm, disco), igual que se decidió para `Service`/`GestorTabla`.

