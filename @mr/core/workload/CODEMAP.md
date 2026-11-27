# CODEMAP - `@mr/core-workload`

Mapa tecnico del workspace `@mr/core/workload/`.

## Arbol

```text
@mr/core/workload/
├─ config/
│  ├─ index.ts        — Configuracion base + IConfiguracion (pod/env); cargar() sobreescribe defecto con files/config.json
│  ├─ pod.ts          — creacion de IPodInfo; `aplanarBuckets()` aplana `deploy.buckets` (string / string[] / {buckets, basePath?}) en `buckets: Record<string, string|string[]>` + `bucketsBasePath?: Record<string, string>`
│  ├─ net.ts          — ConfiguracionNet + IConfiguracionNet (config de red)
│  └─ pubsub.ts       — comprobarEmuladorPubSub (guarda de arranque) + modoPubSub (modo de Pub/Sub del proceso)
├─ engine/
│  ├─ index.ts       — Engine base (build, ciclo de vida, abort, métricas)
│  ├─ server.ts      — Engine HTTP (initWebServer/S, shutdown watcher, prebuild)
│  ├─ sidecar.ts     — `pararSidecar({puerto?, maxMs?})`: `POST /quitquitquit` al agente de Istio con tope de `PARADA_SIDECAR_MAX_MS` (2 s); nunca rechaza
│  ├─ lock.ts        — `borrarLockApagado()` (lo llama `Main` una vez por pod, antes de forkear) y el margen de endpoints: `MARGEN_ENDPOINTS_MS`, `calcularMargenPendiente()` (pura), `margenPendienteMs()` (mira el mtime del lock), `esperaMargenMs()` (lo que espera de verdad `antesDeCerrar`: descuenta el stat y deja `HOLGURA_PRESUPUESTO_MS` bajo el presupuesto)
│  ├─ apagado.ts     — `atenderSenal()` / `instalarApagado()` (devuelve el desinstalador): SIGTERM/SIGINT de un proceso que no es el primario de un cluster (señal repetida → `128+n`; servidor HTTP; cronjob: en producción no sale, en desarrollo sí; sin HTTP)
│  └─ apagado-unico.ts — `ApagadoUnico`: ejecuta el `shutdown()` del engine una sola vez; nunca rechaza
├─ heartbeat/
│  ├─ interface.ts   — contrato único del mensaje (`IHeartbeat`, `IHeartbeatEjecucion`, `TCargaPod`, `TEstadoPod`, `TCausaDrenado`, ruta/método/cabecera); solo tipos y constantes, sin Node
│  ├─ estado.ts      — `calcularEstado`, `agregarEstados` (cluster); puras
│  ├─ workers.ts     — `RegistroWorkers` (primario; `rss()` suma la de los workers vivos) + mensaje IPC `IMensajeHeartbeatWorker` (con `rss`) + `metricasConWorkers`
│  ├─ config.ts      — `decidirHeartbeat` (cuándo emite y con qué: servicios, cronjobs y jobs de k8s; las cargas finitas solo en modo simple), `construirUrl`, `tokenConFormato`
│  ├─ carga.ts       — cargas finitas (cronjob/job): `cargaDePod`, `esCargaFinita`, `leerEntornoCron` (`CRON_*`, `POD_JOB*`), `horaProgramadaDeJob`, `construirEjecucion`; puras
│  ├─ finita.ts      — `terminarEjecucionFinita` (despedida → sidecar → salir con 0), `resultadoDeError` (solo `err.name`)
│  ├─ metadatos.ts   — cluster/proyecto/ubicación del servidor de metadatos de GKE (+ `HEARTBEAT_*`); reintento con backoff en producción
│  ├─ contexto.ts    — `resolverContexto`: `info` al resolver, `warning` y sin emitir si falla
│  ├─ metricas.ts    — `MedidorMetricas` (RSS, retraso del event loop, uptime)
│  ├─ payload.ts     — `construirContexto`, `construirHeartbeat`, `revisionDePod`; puras
│  ├─ sonda.ts       — `Sonda`: estado de este proceso (started/ready/señal/preStop); en modo `finita`, `listo` en cuanto hay engine
│  ├─ vuelo.ts       — `UnSoloVuelo`: un envío en vuelo, gana la última petición
│  ├─ emisor.ts      — `Heartbeat`: emisor por WebSocket (pod simple / primario de cluster) + despedida (espera acotada al vuelo, `parado` construido una vez)
│  ├─ despedida.ts   — `despedirConfirmado()`: la despedida con acuse y un reintento por un pool nuevo; pura (pools, reloj y fábrica inyectados), `IPoolHeartbeat`
│  ├─ pool.ts        — `adaptarPool(WSPool)`: lo que el emisor usa de `WSPool`; `get()` distingue `ok:false` de los fallos
│  ├─ informante.ts  — `InformanteWorker`: informe por IPC de un worker al primario (estado y RSS)
│  ├─ registro.ts    — `heartbeatActual()` / `registrarHeartbeat()`, `IInstanciaHeartbeat`, `IServidorCierre`
│  ├─ cierre-primario.ts — `cerrarPrimario`, `instalarCierrePrimario`: SIGTERM/SIGINT del primario de un cluster (con o sin heartbeat), `despedirAcotado`
│  ├─ crear.ts       — `iniciarHeartbeat()`: lo que llama `Main` al empezar `start()`, tras `crearPodInfo()` y antes de cargar la configuración y del sidecar
│  └─ next/          — el heartbeat de un servicio Next.js (sin `Main` ni `Engine`), desde `instrumentation.ts`
│     ├─ index.ts        — `iniciarHeartbeatNext()` (`@mr/core-workload/heartbeat/next`): síncrono, nunca lanza, con las dependencias reales
│     ├─ iniciar-next.ts — `iniciarHeartbeatNextCon()` / `montarHeartbeatNext()`: guarda en `globalThis`, enlaza adaptador y cierre al emisor; deshabilitado no instala nada
│     ├─ sonda-next.ts   — `AdaptadorNext` (autosondeo de `/admin/started` y `/admin/ready` sin barra final, vigilante de `shutdown.lock`), `consultarHttp`, `respuestaBuena`
│     └─ cierre-next.ts  — `ServidorCierreNext`: SIGTERM/SIGINT y envoltorio de `process.exit` (despedida ≤ 1 s y mismo código)
├─ spec/             — pruebas `node:test` (`yarn workspace @mr/core-workload test`) + `stubs/`
├─ handlers/
│  ├─ admin.ts       — rutas /admin/* (healthchecks, doc, metrics Prometheus, pubsub)
│  ├─ error.ts       — handler de error HTTP por defecto (404 / JSON)
│  └─ favicon.ts     — handler /favicon.ico
├─ index.ts          — Main, IEngine, IMainConfig
├─ CODEMAP.md
├─ CHANGELOG.md
├─ package.json
├─ tsconfig.json
└─ tsconfig.spec.json
```

## Superficie publica

### `index.ts`

- `interface IEngine<T extends Configuracion = Configuracion>`
  - `build(configuracion, unix)` → `Promise<Engine<T>>` — factoría del engine; `unix` es el `Date.now()` de arranque
- `interface IConfiguracionLoader`
  - `load()` → `Promise<Configuracion>` — carga la configuración una única vez; tras la primera llamada, `Main` sobreescribe esta propiedad
- `interface IMainConfig`
  - `minimo_hilos?: number` (por defecto `1`)
- `class Main`
  - Metodo estatico publico: `ejecutar(engine, configLoader, cfg?)`
  - Constructor recibe `engine`, `configLoader` y `cfg`; `unix` se inicializa internamente
  - Modo de ejecucion unificado:
    - `minimo_hilos === 1`: modo simple
    - `minimo_hilos !== 1`: modo cluster
  - Metodos de ciclo de vida:
    - `checkSidecar()` — sondeo a `GET /healthz/ready`
    - `startSidecar(pod)` — reintentos progresivos hasta 10 × `intento×100ms`
    - `stopSidecar({pod?})` — `pararSidecar()` (`engine/sidecar.ts`): `POST /quitquitquit`, como mucho 2 s, errores de red silenciados
    - `pararSidecarSiFinita()` — en el `catch` de `ejecutar`, antes del `exit(1)`: para el sidecar si el manifiesto es de un cronjob/job que falló antes de declararse (solo el proceso del pod)
    - `addSlave()` — levanta un worker en modo cluster
    - `startMaster(configuracion, hilos)` — proceso primario en cluster
    - `startSlave(configuracion)` — proceso worker en cluster
    - `modoHeartbeat` *(getter privado)* — `simple`, `primario` o `worker` según `minimo_hilos` y `cluster.isPrimary`
    - `workersParaCierre()` *(privado)* — los workers como los necesita `cierre-primario.ts`; `start()` instala ahí el manejador de señales del primario, con o sin heartbeat
    - `start()` instala `instalarApagado` (modo simple y workers) al inicio y guarda `engineActual` / `ejecucionFinitaPendiente` (cronjob/job con `master()`/`ejecutar()` en marcha, desde justo tras el `build`: en producción la señal no hace salir el proceso)
    - `addSlave()` además da de alta el worker en el `RegistroWorkers`, atiende `cmd: "heartbeat"` y lo da de baja al `exit`
    - `start()` — lee `crearPodInfo()` y llama a `iniciarHeartbeat()` **antes** de `configLoader.load()` y del sidecar (un proceso que muere ahí deja su `arrancando`) y, después de construir el engine, le pasa la instancia (`setEngine`) y marca `marcarEjecutado()` al resolver `ejecutar()`. Ciclo completo: guarda de Pub/Sub → heartbeat (`arrancando`) → load → sidecar → cluster/simple → cronjob cleanup. La guarda (`comprobarEmuladorPubSub`) aborta el arranque si un bundle de test/producción tiene `PUBSUB_EMULATOR_HOST`; si el proceso corre contra el emulador, `info("Pub/Sub: emulador <host> (<proyecto>)")` (solo el primario en cluster)

### `engine/index.ts`

- `type TAbort = (motivo?: string) => void`
- `class Engine<T extends Configuracion = Configuracion>`
  - Metodo estatico publico: `build(configuracion, unix)` (tipado polimorfico por subclase)
  - Metodos estaticos internos:
    - `syncCredenciales()`
    - `prebuild(...)`
    - `construir(...)`
  - Propiedades/estado:
    - `configuracion`
    - `inicio`
    - `abortSignal`
  - Ciclo de vida:
    - `master()` -> `initMaster()`
    - `ejecutar()` -> `init()`
  - Utilidades:
    - `abort(...)`
    - `usoMemoria()`
    - `usoTiempo()`

### `engine/index.ts`

- `type TAbort = (motivo?: string) => void` — firma de la función de cancelación del engine
- `class Engine<T extends Configuracion = Configuracion>`
  - Flujo estático:
    - `build(configuracion, unix)` → `Promise<TEngine>` — polimórfico; ejecuta `syncCredenciales → prebuild → construir`
    - `syncCredenciales()` *(privado)* — crea symlinks planos en `files/credenciales/` desde `files/.credenciales/<dir>/`
    - `prebuild(configuracion)` *(protegido, hook)* — no-op en la base; las subclases lo sobreescriben
    - `construir(configuracion, unix)` *(protegido)* — `new this(config, unix)`
  - Propiedades de instancia:
    - `configuracion: T` (protected readonly)
    - `inicio: number` (public readonly) — timestamp de arranque en ms
    - `abortSignal: AbortSignal` (getter público) — observado por operaciones cancelables
  - Métodos de ciclo de vida:
    - `master()` → `initMaster()` — proceso primario en cluster
    - `ejecutar()` → `init()` — arranque estándar (modo simple o worker)
    - `initMaster()` *(hook protegido)* — no-op en la base
    - `init()` *(hook protegido)* — no-op en la base; **debe sobreescribirse**
  - Utilidades:
    - `abort(motivo?)` — activa el `AbortController` interno
    - `solicitarApagado(motivo)` — aborta (si no estaba) y ejecuta `shutdown()` una sola vez (`ApagadoUnico`); nunca rechaza
    - `apagadoPorServidor` (getter) — `false` en la base; en el Engine HTTP, `server.gestionaSenales()`
    - `shutdown()` *(protegido, hook)* — no-op; se sobreescribe con `override`; se espera con presupuesto
    - `usoMemoria()` *(protegido)* — imprime heap/buffers/rss en el log
    - `usoTiempo()` *(protegido)* — imprime tiempo transcurrido desde `inicio`

### `engine/server.ts`

Extiende `Engine` añadiendo el ciclo de vida HTTP/HTTPS, watcher de shutdown y los
hooks de salud que los handlers de admin necesitan.

- `interface IConfig`
  - `error?: RouteGroupError` — handler de error personalizado (por defecto `ErrorHandler`)
  - `idiomas?: IIdiomas`     — configuración i18n del servidor
  - `cache?: NetCache`       — implementación de caché (por defecto `NetCacheDisk`)
- `abstract class Engine<T extends ConfiguracionNet> extends EngineBase<T>`
  - Propiedades de instancia:
    - `handlers: RouteGroup[]` (privado) — lista de grupos activos; consultada por `okAll`
    - `ultimoReady` / `preStopSolicitado` (getters públicos) y `registrarReady(ok)` — lo que lee la sonda del heartbeat; `iniciar()` engancha el heartbeat al cierre por señal del servidor (`alIniciarCierre`, `antesDeSalir`)
    - `routes?: Routes` (público) — tabla de rutas; disponible tras `initWebServer/S`
  - Hook estático sobreescribible:
    - `prebuild(configuracion)` — fija `Respuesta.setContextoDefecto(service/pod/version/zona)`
  - Hook de ciclo de vida:
    - `init()` — monta el watcher de `chokidar` sobre `files/tmp/admin/shutdown.lock`
  - Métodos de arranque (protegidos):
    - `initWebServer(handlers, net, config?)` — HTTP; añade Admin+Favicon, crea Routes, arranca
      HTTP+WS pasando también los descriptores de upgrade a `server.iniciarHTTP`
    - `initWebServerS(handlers, net, config?)` — HTTPS fire-and-forget; idéntico con TLS SNI
  - Métodos privados:
    - `iniciar(handlers, config)` → `IHandlersAuxiliares {webSockets, upgrades}` *(interno, no
      exportado)* — lógica compartida de inicialización: i18n, Admin, Favicon, caché, recoge los
      `IWSHandler` (`getWSHandlers()`) y los `IUpgradeHandler` (`getUpgradeHandlers()`) de todos
      los grupos. Avisa por `warning` si un servicio declara ambos a la vez (ver
      `Server.crearListenerUpgrade` en `@mr/core-network`)
  - Hooks de salud sobreescribibles:
    - `started()` — probe de arranque (`/admin/started/`); delega en `ok()`
    - `ready()` — probe de disponibilidad de tráfico (`/admin/ready/`); delega en `ok()`
    - `okAll()` — liveness probe (`/admin/live/`); verifica `handler.ok` de todos los grupos + `ok()`
    - `ok()` *(protegido)* — comprobación genérica personalizable; no-op en la base
    - `shutdown()` *(protegido, `override`)* — apagado graceful al detectar `shutdown.lock` o recibir la señal; lo llama `solicitarApagado()` una vez; no-op en la base
    - `iniciar()` registra, una vez por proceso, `server.antesDeCerrar` (margen de endpoints) y `server.duranteCierre` (`solicitarApagado`) y enlaza el heartbeat (`servidorEnlazado`)

### `config/index.ts`

- `interface IConfiguracion extends IConfigGenerico` (de `@mr/core-utils/config`)
  - `pod?: IPodInfo` — se rellena automáticamente en `cargar()`; se puede omitir en el fichero de configuración
- `class Configuracion<T extends IConfiguracion = IConfiguracion> extends ConfigGenerico<T>`
  - Propiedad: `pod: IPodInfo` (readonly)
  - `protected static async cargar<S>(defecto: S)` → `Promise<Configuracion<S>>`
    - En paralelo: `crearPodInfo()` + lectura de `files/config.json` (si existe; si no, `{}`)
    - `files/config.json` **no es autocontenido**: solo sobreescribe campo a campo el
      `defecto` que cada subclase define en su propio `load()` (`new this(defecto, cfg)`,
      merge `user ?? defecto` en el constructor de la subclase)

### `config/net.ts`

- `interface IConfiguracionNet`
  - `net?: INet`
- `class ConfiguracionNet<T extends IConfiguracionNet = IConfiguracionNet> extends Configuracion<T>`
  - Propiedad: `net: Net`
  - Resuelve `defecto.net` desde `services.configuracion(this.pod.servicio)` cuando no se define en config.

> **Migración:** `ConfiguracionNet` se movio desde
> `@mr/core-network/server/http/config/config.ts` a `@mr/core-workload/config/net.ts`.

### `config/pubsub.ts`

- `comprobarEmuladorPubSub({produccion, env})` → `void` — lanza `Error` si `produccion` y `env.PUBSUB_EMULATOR_HOST` está definida (vacía ≡ no definida)
- `modoPubSub(env)` → `IModoPubSub {emulador: string|null; proyecto: string|null}` — `PUBSUB_EMULATOR_HOST` / `PUBSUB_PROJECT_ID`, `null` si ausentes o vacías
- Sin exports en `package.json`: se importa por ruta (`@mr/core-workload/config/pubsub`); `index.ts` y `handlers/admin.ts` lo usan.

### `handlers/admin.ts`

Factory: `(config: Configuracion, engine: Engine) => Admin`

Grupo de rutas de administración interna. Ninguna aparece en la documentación pública.

| Ruta | Descripción |
|------|-------------|
| `GET /admin/started/` | `engine.started()` — ¿ha arrancado el servicio? |
| `GET /admin/ready/` | `engine.ready()` — ¿listo para tráfico? (503 durante drain) |
| `GET /admin/live/` | `engine.okAll()` — liveness probe |
| `GET /admin/check/` | Alias de `/admin/live/` |
| `GET /admin/doc/` | Lista de rutas documentables en JSON |
| `GET /admin/metrics/` | Métricas en formato Prometheus (`text/plain; version=0.0.4`) |
| `POST /admin/debug-handoff/` | Solo fuera de producción: `server.cederPuertoParaDebug()` — cede el puerto HTTP a una sesión de depuración. 404 en producción. |
| `GET /admin/pubsub/` | Solo fuera de producción: `data: modoPubSub(process.env)` (`{emulador, proyecto}`). 404 en producción. |

```ts
import Admin from "@mr/core-workload/handlers/admin";

const routes = new Routes(
    [Admin(config, engine), Favicon(config), miGrupo],
    ErrorH(config),
);
```

### `handlers/error.ts`

Factory: `(config: Configuracion) => HttpErrorHandler`

Implementa `IErrorHandler` (`RouteGroupError`). Responde con `404` a cualquier URL
no reconocida. En producción omite `extra` de la respuesta para no filtrar información interna.

```ts
import ErrorH from "@mr/core-workload/handlers/error";

const routes = new Routes([...grupos], ErrorH(config));
```

### `handlers/favicon.ts`

Factory: `(config: Configuracion) => Favicon`

| Ruta | Descripción |
### `handlers/admin.ts`
```

### `package.json`

- Sin bloque `exports` explicito.

## Flujo

### Main base

```text
Main.ejecutar(...)
  -> instancia Main(engine, configLoader, cfg)
  -> start()
     -> comprobarEmuladorPubSub(...) (lanza → catch de ejecutar: error + exit(1)); info si hay emulador
     -> crearPodInfo() + iniciarHeartbeat(...) (si HEARTBEAT: `arrancando` ya sale; sin él no hace nada)
     -> this.configLoader.load() (single-shot)
     -> startSidecar(...)
      -> si minimo_hilos !== 1:
           -> cluster.isPrimary ? startMaster(...) : startSlave(...)
      -> si minimo_hilos === 1:
           -> this.engine.build(...)
           -> engine.master()
           -> engine.ejecutar()
           -> cronjob: stopSidecar + process.exit()
```

### Engine HTTP (server.ts)

```text
Engine.build(config, unix)         ← hereda de Engine base
  -> syncCredenciales()
  -> prebuild()                    ← fija Respuesta.setContextoDefecto(service/pod/version/zona)
  -> construir(config, unix)

engine.init()
  -> monta watcher chokidar en files/tmp/admin/
     si aparece shutdown.lock → this.solicitarApagado() (abort + shutdown() una vez)

engine.initWebServer(handlers, net, config?)
  -> iniciar(handlers, config)     ← añade Admin + Favicon, setCache, recoge WSHandlers + upgrades
  -> Routes(handlers, errorHandler)
  -> server.iniciarHTTP(routes, net, upgrades)
  -> si hay WSHandlers: webSocket(http, ws)
```

## Dependencias destacadas

- Node: `node:cluster`, `node:events`, `node:fs`, `node:http`, `node:os`
- `services-comun/modules/utiles/config`
- `services-comun/modules/utiles/log`
- `services-comun/modules/utiles/promise`
- `services-comun/modules/utiles/fs`
- `services-comun/modules/net/cache`, `services-comun/modules/net/cache/disk`
- `@mr/core-network/server/http/*`
- `@mr/core-network/server/websocket`
- `chokidar`

### `heartbeat/`

Ver el apartado «Heartbeat» del `README.md`. API pública:

- `interface.ts` (importable como `@mr/core-workload/heartbeat/interface`): `IHeartbeat` (v1, con `revision`, `carga?` y `ejecucion?` para las cargas finitas: `TCargaPod`, `IHeartbeatEjecucion` —con `indice?` de un Job Indexed—, `TResultadoEjecucion`, `TConcurrenciaCron`), `IHeartbeatProcesos`, `IHeartbeatMetricas`, `TEstadoPod`, `TCausaDrenado`, `RUTA_HEARTBEAT`, `METODO_HEARTBEAT` (sin respuesta), `METODO_HEARTBEAT_CONFIRMADO` y `IConfirmacionHeartbeat` (la despedida, con respuesta), `CABECERA_HEARTBEAT`.
- `estado.ts`: `calcularEstado(entrada)`, `agregarEstados(workers, ahora, {timeoutMs?, drenadoAntes?})` (sin workers y con `drenadoAntes` sigue `drenando`; un worker con `informado: false`, solo dado de alta, no caduca con el timeout y sigue `arrancando`), `causaMasFuerte`, `TIMEOUT_WORKER_MS`.
- `config.ts`: `decidirHeartbeat({env, entorno, tipo, target, modo?})` → `TDecision` (emiten `service`, `cronjob` y `job` de k8s; las cargas finitas solo con `modo` `simple`; en producción exige un token `hb1.<id>.<secreto>`; los `avisos` solo salen si está habilitado); `tokenConFormato(token)`; `construirUrl(base)`; `SOCKET_POR_DEFECTO`.
- `metadatos.ts`: `leerMetadatos({env, leer?, consultar?, reintentar?, esperar?, primeraEsperaMs?, maxEsperaMs?})` (con `reintentar` no resuelve hasta tener los tres), `interpretarRespuesta`, `resolverMetadatos`.
- `contexto.ts`: `resolverContexto(metadatos, construir)`.
- `carga.ts`: `cargaDePod(tipo)`, `esCargaFinita(carga)`, `leerEntornoCron(env, {hostname})` → `IEntornoCron` (todo puede faltar; recorta a los máximos del contrato; `indice` sale de `JOB_COMPLETION_INDEX`, entero 0–65535 o `null`; con `indice` y sin `POD_JOB`, un hostname `<job>-<índice>` da el Job sin ese sufijo: `jobDeHostname()`), `horaProgramadaDeJob({job, cronjob, inicio, plazoInicioS, plazoEjecucionS})` (hora del nombre `<cronjob>-<minutos>` si es coherente con el arranque, o `null`), `construirEjecucion({env, hostname, carga, inicio})` → `IHeartbeatEjecucion` (en un `job`, `programada` siempre `null`; lleva `indice`).
- `finita.ts`: `esperarPrimerEnvio(emisor|null, maxMs)` (antes del `exit(1)` de un arranque fallido: deja salir el primer latido, nunca rechaza; `Main.esperarPrimerEnvio` le pasa `PRIMER_ENVIO_ESPERA_MAX_MS`, 1 s, de `emisor.ts`; `Heartbeat.esperarPrimerEnvio(maxMs)` resuelve al terminar el primer envío —entregado o descartado— **y vaciar el buffer de salida del pool** (`pool.vaciar()`, el frame ya ha salido del proceso), o al agotarse el tope), `terminarEjecucionFinita({emisor|null, ejecucion, stopSidecar, salir})` (despedida, sidecar y `salir(0)`, en ese orden; `Main` lo usa por el camino normal y por el de un fallo), `resultadoDeError(err)` (`{resultado: "error", error: err.name}`, nunca el mensaje).
- `payload.ts`: `construirContexto({…, carga?})` (en una carga finita: `revision` vacía y `carga` + `ejecucion` en el contexto; un servicio sale como siempre), `construirHeartbeat(contexto, foto)`, `revisionDePod({env, hostname, produccion, avisar?})` (manda vacía una `POD_REVISION` que no encaje con `^[a-z0-9]{1,16}$`).
- `cierre-primario.ts`: `cerrarPrimario({senal, workers, emisor|null, salir?, esperaMs?, despedidaMs?, margen?})` (espera `margen + esperaMs`), `despedirAcotado(emisor|null, ms?)`, `instalarCierrePrimario({workers, emisor|null, salir?})` (devuelve el desinstalador; segunda señal → `128+n`), `ESPERA_WORKERS_MS` (19 s, derivado de las constantes de core-network), `DESPEDIDA_MAX_MS` (1 s).
- `emisor.ts`: `class Heartbeat` (`iniciar`, `setEngine`, `marcarEjecutado`, `disparar`, `enlazarServidor`, `alIniciarCierre`, `despedir(ejecucion?)`; con `finita` la despedida fuera de una señal espera al contexto hasta `PRESUPUESTO_DESPEDIDA_FINITA_MS`, 3 s; si hubo señal durante la ejecución el `parado` va con `resultado` `null` y causa `senal`: el receptor lo guarda como `cortada`) e `IResultadoDespedida`. Entrega el primer estado (`arrancando`, `tseq` 0) antes que cualquier transición durante `PRIMER_ESTADO_MAX_MS` (25 s): si no se entrega, la foto actual espera al siguiente ciclo. Las esperas que se repiten cada ciclo (contexto aún sin resolver, lectura de la fuente) pasan por `carrera()`, que guarda su corte en un `Set` y lo retira al asentarse la promesa; `despedir()` las interrumpe y vacía el `Set`. No usar `Promise.race` contra una promesa de vida larga en nada periódico: V8 retiene cada reacción (≈44 MB/día). La interrupción es solo el booleano `interrumpido` más el `Set` de cortes; la espera única de `ejecutarDespedida()` usa `Promise.race([contexto, Promise.resolve(null)])`, que depende de que la carrera prefiera el contexto ya resuelto (va primero). Con el contexto ya resuelto, `ciclo()` no espera nada.
- `despedida.ts`: `despedirConfirmado({pool, abrirNuevo, mensaje, reloj, presupuestoMs?, intentoMs?, vaciarMs?})` → `{resultado: "confirmado"|"reserva"|"sin-confirmar", intentos, ms, motivo?}`, nunca rechaza; `motivo` es `intento 1: …; intento 2: …` y los timeouts dicen si había conexión (`IPoolHeartbeat.get(…, {alConectar})`, `IConfigGetPool`) o no llegó a haberla; `PRESUPUESTO_DESPEDIDA_MS` (900), `REQUEST_TIMEOUT_MS` (= `PRESUPUESTO_DESPEDIDA_FINITA_MS`, `requestTimeoutMs` de los pools; `crear.ts` lo importa), `INTENTO_DESPEDIDA_FINITA_MS` (1500) + `REINTENTO_DESPEDIDA_FINITA_MS` (1500) + `intentoDespedidaFinitaMs(presupuesto)` (tope del intento 1 de una carga finita sin señal, que en `emisor.ts` gasta en el envío todo lo que queda de `PRESUPUESTO_DESPEDIDA_FINITA_MS`), `INTENTO_DESPEDIDA_MS` (300, solo el intento 1, por el pool del emisor, que tras un `Shutdown` suele ser ya una conexión nueva; la avalancha de reconexiones que lo atascaba la ataca el servidor WebSocket de core-network con su `Shutdown` escalonado, sin cambios aquí y sin usar `refillJitterMs`; el reintento usa el resto menos `MARGEN_RESERVA_MS` = 100); tipos `IPoolHeartbeat` (con `get`), `TRespuestaPool`, `IRelojDespedida`. `emisor.ts` añade `ESPERA_VUELO_MAX_MS` (100) y reexporta `IPoolHeartbeat`; `IConfigEmisor` gana `abrirNuevo` (obligatoria), `presupuestoDespedidaMs`, `esperaVueloMs`, `reloj`. `pool.ts`: `adaptarPool(pool)`.
- `crear.ts`: `iniciarHeartbeat({pod, unix, modo})` → `{instancia, workers, emisor}` o `null` (`emisor` es `null` en un worker).
- `next/index.ts` (importable como `@mr/core-workload/heartbeat/next`): `iniciarHeartbeatNext()`, sin parámetros, síncrono; ver «Servicios Next» del `README.md`. `next/iniciar-next.ts`: `iniciarHeartbeatNextCon(deps)` y `montarHeartbeatNext(deps)` (dependencias inyectables: `crearPod`, `iniciar`, `adaptador`, `proceso`, `almacen`, `unix`), `CLAVE_HEARTBEAT_NEXT`. `next/sonda-next.ts`: `class AdaptadorNext` (`started`, `ready` —sondea cada `INTERVALO_AUTOSONDEO_MS` (5 s), devuelve el último resultado entre sondeos y rechaza tras `PLAZO_NO_LISTO_MS` (10 s) sin éxito—, `preStopSolicitado`, `vigilarLock(disparar)`, `detener`), `consultarHttp(url, ms)`, `respuestaBuena(codigo)`. `next/cierre-next.ts`: `class ServidorCierreNext implements IServidorCierre` (`instalar`, `desinstalar`), `IProcesoCierre`. **Solo de servidor.**
- `registro.ts`: `heartbeatActual()`; `IInstanciaHeartbeat`, `IServidorCierre`.
