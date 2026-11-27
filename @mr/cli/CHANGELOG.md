# [Changelog](https://keepachangelog.com/en/1.1.0/)

---

## 2026.11.27 10:56 — [Jose]

### Changed
- Plantilla del `.gitignore` de `mrpack init` (`init/ignore.ts`): añade `.idea/dataSources/data_sources_history.xml`, el
  historial de consultas de PhpStorm, que es de cada persona y puede llevar SQL con datos. Ojo: el `.gitignore` no saca del
  repo lo que ya estaba versionado; en los monorepos donde este fichero o `.idea/dataSources.local.xml` estén versionados hay
  que hacer `git rm --cached` a mano (comprobado en web-widget, donde lo estaban los dos).

## 2026.11.27 09:49 — [Jose]

### Added
- El normalizador de la sección `build` del manifest (`clases/manifest/workspace/build/index.ts`, `check()`) conserva
  `build.legacyDecorators: true` (ver `@mr/core-dev`). Antes reconstruía `build` desde cero y la clave se perdía.

### Fixed
- `deployment/std/Dockerfile` y `Dockerfile-next`: se quita el `apk add build-base python3` que se había duplicado en la
  etapa `deps`. Ahí no sirve: instala con `YARN_ENABLE_SCRIPTS=false`, así que nada compila, y corre en `$BUILDPLATFORM`,
  así que compilaría para la arquitectura equivocada. El compilador sigue en la etapa `build`, que es la que compila
  `bufferutil` en la arquitectura destino.

## 2026.11.24 16:53 — [Jose]

### Added
- `yarn mrpack framework --borrados`: Esc o ← en la lista de rutas vuelve a la de frameworks (con el último elegido
  marcado), y en la de frameworks sale sin cambios, como en las demás pantallas interactivas de mrpack. Inquirer no trae
  ninguna de las dos para `select` ni `checkbox`: se cancela el prompt con su `AbortSignal` al recibir la tecla y se borra
  de pantalla (`clearPromptOnDone`); la ayuda de teclas lo muestra («esc/← volver», «esc/← salir»). Probado con inquirer
  real en un pseudo-terminal.

## 2026.11.24 16:48 — [Jose]

### Fixed
- `yarn mrpack framework --borrados`: en una consola baja la lista de rutas no se podía navegar ni se veía. El alto de
  la lista era fijo (25, y 20 en la de frameworks) y, si el prompt no cabía, el terminal hacía scroll e inquirer no podía
  subir a repintar. Ahora el alto se calcula con las filas y columnas de la consola, descontando el mensaje y la ayuda
  de teclas (`gestor/pagina.ts`, `alturaPagina()`, con prueba), y el mensaje de la lista es más corto.

## 2026.11.24 16:32 — [Jose]

### Changed
- Avisos del update sobre restos y conservados, tras probarlo en `mr/svc-esqui` con el bundle real (services-comun bajado a
  2026.11.18+1 con dos restos de `modules/traduccion/v2/` y un fichero de la lista con otro contenido: borró los dos y el
  directorio, conservó el otro y no tocó nada más). La línea del paquete en la tabla solo dice cuántos se conservan
  («Actualizado; N conservados»): se recorta a 30 caracteres y la lista salía cortada a media frase. El aviso de restos cuenta
  solo ficheros y nombra aparte los directorios que han quedado vacíos (antes salían «3 restos» por 2 ficheros y su
  directorio). El `.pull.md` da el comando completo para resucitar (`-s --resucitar`).

## 2026.11.24 13:49 — [Jose]

### Added
- **`yarn mrpack framework --borrados` (`-b`)**: gestiona la lista de rutas borradas de un framework (`borrados.json`) sin
  escribir rutas a mano en `--resucitar`. Se elige el framework; su lista sale agrupada por directorio, con la versión que
  borró cada ruta y si sigue en disco (resto u otro contenido); se marcan rutas o directorios. Primero, para las que no están
  en disco, ofrece escribir en local su último contenido publicado (del ZIP de la versión anterior al borrado), que solo toca
  el disco; después pregunta si sacarlas de la lista en el bucket (desde ese momento, en todos los monorepos, ningún envío las
  frena y ningún update las borra) o dejarlo para el envío con `--resucitar`. `gestor/borrados.ts`, y en `Paquete`
  `leerBorrados()`, `estadoBorrados()`, `resucitarBorrados()` y `recuperarPublicado()`. `-u`, `-r`, `-s` y `-b` ya no se
  combinan en silencio: con más de una, error. Si alguna de las elegidas queda en disco con el contenido que se publicó
  (recuperada, o un resto que ya estaba), sacarlas de la lista es la opción por defecto y se explica por qué: si no, el
  siguiente update, también el de `devel`, las borraría como restos antes del envío (lo señaló fable-architect;
  `expuestasAlUpdate()`). La escritura con precondición se ha probado contra el bucket real en una ruta desechable: con
  generación 0 sobre un fichero existente y con una generación caducada, GCS la rechaza y no pisa nada.

### Changed
- **`borrados.json` se escribe con precondición** sobre la generación de GCS que se leyó (`getBorradosConGeneracion()`):
  si otro envío o una gestión la ha cambiado entre medias, la escritura falla en vez de pisarla. La generación se pasa
  explícita desde la lectura, y una lectura que se cruza con una escritura se repite en vez de tomarse por «no hay lista».
  En el envío, ese fallo deja la versión sin publicar (sin `stable.txt`) y el `package.json` en la anterior; el ZIP de esa
  versión sí queda en el bucket (se pisa en el reintento; no se sube con «solo si no existe» porque el reintento calcula el
  mismo nombre y quedaría bloqueado).
- Pruebas: la lógica nueva en `spec/paquete/borrados.spec.ts`; la gestión (estado, resucitar, recuperar y enviar) y la
  precondición con la clase real de almacenamiento, en la prueba de integración fuera del repo.

## 2026.11.24 12:20 — [Jose]

### Fixed
- **Ficheros borrados del framework que volvían a subirse.** La vía más frecuente es un merge de git entre ramas con
  versiones distintas del framework: conserva los ficheros que solo tiene una de ellas y adelanta la `version` del
  `package.json` sin que el update que los borraba llegue a ejecutarse (comprobado en svc-hub: merge `de04195` del 10-29 y
  envíos 10.29+3 y 11.10+1). También ficheros que git ignora y que llegan borrados por `git pull` (`bin/mrdev.js`, borrado en
  junio, sigue en disco en dos clones). Para `mrpack` eran ficheros locales y el envío los subía.
  - **`borrados.json` por paquete** en el bucket, junto a `stable.txt` (`paquete/borrados.ts`, `PaqueteStorage.getBorrados()`
    y `subirBorrados()`): cada ruta borrada con los hashes con los que se borró. Va aparte del ZIP para que un `@mr/cli`
    anterior que envíe no la pierda. Excluye lo que cuelga de un directorio binario (`bin/min`).
  - **El envío** la actualiza y **no envía** si trae como nueva una ruta de la lista; el aviso las lista. Para recuperar una a
    propósito: `yarn mrpack framework --resucitar=<paquete>:<ruta>`.
  - **El update** borra los restos con el mismo contenido que se publicó y avisa (`Conservado`) de los que tienen otro.
  - La lista de 2026 se ha reconstruido del historial del bucket para @mr/cli, @mr/core-* y services-comun(-status), con todos
    los contenidos que llegó a publicar cada ruta (no solo el último); hay que subirla antes de enviar este `@mr/cli` (ver README,
    «Rutas que el paquete ya ha borrado»). Los otros 12 paquetes del bucket empiezan con la lista vacía.
  - Para el envío, la versión anterior se clona antes de reescanear el disco: sin eso, «Actualizar + enviar» comparaba el
    árbol local consigo mismo y ni frenaba ni apuntaba borrados (lo vio la revisión de opus-planner). La lista se sube tras el
    ZIP y antes de `stable.txt`; una lista ilegible no rompe el update (sigue sin ella) y frena el envío; `--resucitar` también
    vale para un directorio (`dir/`) y evita que el update borre lo que se va a resucitar; un directorio local solo se quita si
    se ha borrado algo y no queda nada en disco.
  - **Un borrado también puede ser el accidente** (lo midió la revisión de fable-architect: el 10.16 un envío desde un árbol
    desfasado borró los `.run` vigentes de `@mr/cli` y el del 10.19 los restauró; con la lista, ese envío reparador se habría
    frenado y el update los habría borrado en todos los repos). Por eso: el bloqueo dice quién y cuándo borró cada ruta y
    plantea las dos hipótesis (restos que borrar, o un borrado accidental que deshacer con `--resucitar`), y señala el árbol
    desfasado si el mismo envío resucita y borra; cada envío avisa de lo que borra y queda vetado (`Paquete.borradosEnvio`);
    y lo que borra el update sale como `Resto borrado`, con aviso, no como `OK`.
  - Comprobado con el caso de svc-hub (árbol de 11.2+4 con los restos, update a 11.9+15): sin lista se quedan; con ella se
    borran, y un `.run.xml` con otro contenido queda conservado y avisado. Pruebas de la lógica en `spec/paquete/borrados.spec.ts`,
    y una de integración fuera del repo (el arnés no carga `paquete/index.ts`) con un bucket en memoria: envío que borra, envío
    bloqueado tras un merge, `--resucitar`, y update + envío; falla entera sin el clonado y el orden de subida.

## 2026.11.24 10:58 — [Jose]

### Fixed
- **El update dejaba sin avisar ficheros que la versión nueva borra.** Solo borra lo que la versión nueva ya no trae si está
  igual que en la anterior, y lo que no, se quedaba en local sin aviso: un fichero con cambios salía como `OK` en el log, y un
  directorio se conservaba **entero** —intactos incluidos— en cuanto un solo fichero no cuadraba (un `.run.xml` que el IDE
  reescribe, un CODEMAP retocado, un fichero que no era del paquete), sin ninguna entrada. Desde la versión nueva ya no constan
  como del paquete, así que ningún update posterior los borraba y el siguiente envío los subía como nuevos.
  **No es la causa principal de los ficheros borrados que reaparecen en el bucket**: los casos seguidos hasta el origen
  (svc-hub 10.29+3 y 11.10+1, svc-panel-intranet) vienen de merges de git entre ramas con versiones distintas del framework,
  que conservan los ficheros y adelantan la `version` sin pasar por el update. Eso está sin resolver y no lo cubre este cambio.
  - Un directorio que se borra se recorre fichero a fichero (`borrarConCambios()` en `paquete/directory.ts`): se borran los
    intactos y solo se quedan los que tienen cambios o no eran del paquete.
  - Lo que se queda sale con el estado nuevo `"conservado"` (`IEntradaActualizacion`): `[CONFLICTO]` en la línea del paquete,
    un aviso `⚠` con la lista (también si hubo conflictos de merge), una sección `## Conservados` en el `.pull.md`, y en
    `actualizar+enviar` **no se envía**.
  - En un directorio binario (`.mr-bin`) lo que la versión nueva borra se borra siempre, aunque no cuadre: es salida de
    compilación, como `bin/min` recompilado en local. Dentro de un directorio que se borra, los hijos que lista su `.mr-bin` se
    tratan como binarios.
  - Un `.mr-bin` que la versión nueva quita de un directorio que sigue existiendo ya no se queda en local sin entrada
    (`_procesarExistentes()` lo saltaba): se trata como cualquier fichero borrado.
  - Comprobado con el update real 2026.11.2+2 → 2026.11.2+3 de `@mr/cli` (el que borró `manifest/workspace/` y `src/mrlang/`)
    sobre copias con un fichero extra y con uno modificado, y con seis casos de prueba (cinco fallan con el código anterior). No
    están en `spec/`: el arnés compila a CommonJS sin empaquetar y no puede cargar nada que importe `paquete/file.ts`
    (`node-diff3` es solo ESM, y las fuentes de `@mr/core-cli` importan sin extensión).

## 2026.11.20 10:06 — [Jose]

### Fixed
- `deployment/std/kustomizar.sh` — `parseWorkspaceEjecutar()` (overlays `entornos/` y `clientes/`) rellena ahora las variables `CRON_*` del heartbeat con el `scripts/cron-env.yq` del repo de kustomize, como ya hacía su `build.sh` con `_all/`. Sin esto, los CronJobs construidos por `entornos/` (18 en mr, 21 en ed) salían con la programación vacía y no se podían detectar sus ejecuciones saltadas. Solo actúa si el repo trae `scripts/cron-env.yq` **y** la salida tiene algún `kind: CronJob`; en cualquier otro caso la salida es byte a byte la de antes (no pasa por yq, que reformatea). Comprobado sobre una copia del kustomize de mr: `meteo-videos-radar` (CronJob por `entornos/belgica`) sale con `CRON_NOMBRE`, schedule, concurrencia y plazos, y `meteo-json-cams` (Deployment) sale idéntico. Documentado en `deployment/README.md` («Programación del heartbeat de los CronJobs»).

## 2026.11.19 12:57 — [Jose]

### Fixed
- `deployment/std/kustomizar.sh` — con dos clusters con la misma label `zona` (misma región), los recursos de cada workspace se generaban dos veces
  en `despliegue_<ws>_<zona>.yaml` y `gke-deploy` avisaba de duplicados. El manifiesto es por zona y `desplegar.sh` ya lo aplica a cada cluster de
  esa zona, pero el kustomizado recorría las zonas una vez por cluster. Ahora se recorren las zonas sin repetir y, en los proyectos con clientes,
  los pares zona/cliente sin repetir.

## 2026.11.17 09:46 — [Juan C. Martínez]

### Fixed
- `src/clases/manifest/workspace/deployment/index.ts` — `deploy.enabled: false` no tenía efecto: `check()` solo copiaba el valor si era «verdadero»
  (`if (deploy.enabled)`), así que un `false` se perdía y ganaba el `true` por defecto. Como el loader guarda el manifest normalizado, `mrpack update`,
  `mrpack devel` y el `mrpack deploy` del pipeline reescribían el `mrpack.json` a `true` y **desplegaban** el workspace (en test se crearon dos Cloud Run
  jobs del gazetteer con su programación). Ahora se respeta cualquier booleano; sin `enabled`, sigue siendo `true`. Comprobado con `mrpack devel -c -f
  --solo=<ws>` sobre dos workspaces con `false`: antes los reescribía, ahora no. Sin spec: el arnés de `@mr/cli` no puede cargar este loader (importa
  módulos ESM de `@mr/core-dev` desde CommonJS).

## 2026.11.16 13:50 — [Juan Carlos]

### Added

- **`mrpack autodoc` guarda el departamento de cada deployment** en `openapi_service.dpto` (primer paso de BAK-1810, restricción por
  departamento de lo privado en API Docs; de momento nadie lo lee). Nuevo `clases/auto-doc/departamento.ts`. Con `--env test|produccion`
  y el clon de kustomize en `kustomizar/`, `leerDepartamento()` resuelve el `dpto` de cada `deploy.kustomize[]` (workspaces `target: k8s`)
  siguiendo la cadena real de kustomizations: el overlay del entorno, `_all` y los `resources`/`components` que son directorios (el
  componente del kustomizer, que pone la etiqueta con `deployment.json`, y los componentes base). El kustomizer no determina el departamento
  (`tiempo-web/widget-legacy` usa el componente de `services`: `backoffice`). Gana el último parche, como en kustomize, así que el servicio
  sobrescribe al componente. Los parches a recursos sin pods (autoscaler, router) ni se leen. Las rutas se validan como en la topología,
  para todo el clon (sin enlaces simbólicos, sin `tmp/` ni `credenciales/`, ≤ 64 KiB, profundidad y nodos acotados, sin ciclos) y el
  contenido de los ficheros nunca se registra.
- Formato: `^[a-z0-9-]{1,32}$`. **Ante la duda, `null`** con un aviso que no incluye el contenido de los parches: valor inválido,
  `remove`/`move`/`copy` o `add`/`replace` sobre la etiqueta o sus padres, dos recursos con departamentos distintos, `labels`/`commonLabels`
  con `dpto`, `patchesStrategicMerge`/`patchesJson6902`/`replacements`/`transformers`, un parche que no es JSON6902 y menciona `dpto`, un
  `target` con selectores, un fichero que falta o no se lee, o sin overlay del entorno (cronjobs y jobs).
- Deployments `target: lambda`: `deploy.lambda.labels.dpto` del `mrpack.json` (mismo formato); si falta, `null`.
- Se escribe en la misma transacción que el documento y la topología, con su propio `UPDATE` y fuera del hash. Ausente (sin `--env` o sin
  clon de kustomize) no se toca nada; `null` (se intentó y no se sabe) escribe `NULL`, de modo que un servicio que cambia de departamento y
  cuya kustomization ya no se interpreta no conserva el viejo. Sin la columna o sin el `GRANT` el autodoc sigue igual, sin `dpto` y con un
  aviso. El log dice cuántos deployments tienen departamento y cuántos se han escrito.
- No hay relleno de lo ya documentado: cada servicio coge su `dpto` en su próximo despliegue con esta versión de `@mr/cli`.
- **DDL:** `mapping/alter/ddl-alter-0002.sql` (`dpto VARCHAR(32) NULL`, a aplicar a mano en la base `doc` de test y producción, con
  `GRANT UPDATE (dpto)` para el autodoc) y `ddl-create.sql` consolidado.

### Changed

- `topologia.ts` exporta `NOMBRE`, `SEGMENTOS_PROHIBIDOS`, `TAMANO_MAX`, `dentro`, `esObjeto`, `parsearYaml` y `textos`, que reutiliza `departamento.ts`.

---

## 2026.11.16 13:45 — [Jose]

### Added

- **`mrpack init` genera `instrumentation.ts` en los workspaces Next.js** (`framework: nextjs`, `runtime: node`): el `register()` que arranca el
  heartbeat de pods (`@mr/core-workload/heartbeat/next`, `iniciarHeartbeatNext()`), con la guarda `NEXT_RUNTIME === "nodejs"`. Solo lo
  crea si no hay ningún `instrumentation.*` (en la raíz o en `src/`, cualquier extensión) y **nunca reescribe ni pisa uno existente**: si hay
  uno que no llama a `iniciarHeartbeatNext()`, avisa en rojo y lo deja. Los workspaces que no son Next no se tocan. Además deja
  `@mr/core-workload` en las `devDependencies` de esos workspaces (`workspace:*`; `dd-trace` ya lo aseguraba `checkDependencies` para todos).
  Lógica en `src/clases/init/instrumentation.ts` (pura salvo el acceso a disco, inyectado); `init.ts::checkFiles` la llama y
  `dependencias.ts::checkDependencies` añade la dependencia. `spec/init/instrumentation.spec.ts` (con un disco real; vistas fallar).
  Si el monorepo no trae `@mr/core/workload/heartbeat/next/index.ts` (un `@mr/core-workload` anterior) no genera `instrumentation.ts` ni añade la dependencia y avisa de actualizar (`planificarInstrumentation`; la dependencia pasa de `checkDependencies` a `initWorkspace`).
  Solo en workspaces habilitados. Si el `instrumentation.*` que arranca el heartbeat está únicamente en `src/`, avisa: el `buildId` (`next.config.js` de `services-comun`) solo vigila la raíz.
  Los Next de otros monorepos recibirán el fichero en el siguiente `update` + `init`, y emitirán en cuanto su kustomize ponga `HEARTBEAT=true`.

---

## 2026.11.16 11:14 — [Jose]

### Changed

- `@google-cloud/storage` 8.4.0 → 9.0.0 y `node-diff3` 3.2.1 → 4.0.0 (las dos, versión mayor).
  - storage 9 cambia la capa HTTP a gaxios. Los errores pasan a ser `GaxiosError`, pero `err.message` sigue llevando el texto
    de la API (`"No such object: …"`, comprobado contra el bucket), así que `PaqueteStorage` los sigue reconociendo igual.
    `download`, `createReadStream` y `getMetadata` devuelven lo mismo que antes.
  - node-diff3 4 es solo ESM y compara con `===`. Con arrays de líneas el merge da lo mismo, y esbuild la mete en `bin/min`.

### Fixed

- `listarNombresGCS()` (`framework/gestor/datos.ts`): con storage 9, el tercer elemento de `getFiles()` es la respuesta de
  gaxios entera y los prefijos van en `data.prefixes`. Leídos de la raíz daban `undefined`, y el `catch` lo convertía en una
  lista vacía: la tabla de `mrpack framework` no habría visto los paquetes del bucket que no estuvieran instalados.

---

## 2026.11.16 10:43 — [Jose]

### Fixed

- La recompilación de `bin/min` al enviar (entrada de las 10:00) se hacía antes de `push()`, y `push()` estampa después los
  bloques de autoría. El sourcemap lleva el contenido de las fuentes, así que el bundle enviado y su `bin/hash.md5` no
  cuadraban con los de compilar lo que quedaba en el repo: el hash no servía para saber si el binario estaba al día. Ahora
  se compila dentro de `Paquete.push()`, tras `prepararParaPush()` y antes de empaquetar, y se rehacen en el `status.json`
  solo los hashes del nodo `bin/min` (está en `.mr-nohash`). Las funciones pasan a `paquete/bin.ts` (`enviaBinMin()`,
  `compilarBinMin()`); se quitan `compilarBinEnviado()` de `framework/cliente.ts` y `Paquete.descartarSnapshot()`, que ya
  no hacen falta. Si la compilación falla, `push()` deja el motivo en `paquete.error`, restaura la versión y no sube nada.

---

## 2026.11.16 10:00 — [Jose]

### Changed

- `mrpack framework`: antes de enviar cada paquete se recompila en modo producción si envía su `bin/min/` (lo lista
  `bin/.mr-bin` y no lo excluye `bin/.mr-ignore`; hoy `@mr/cli`), para que el bucket reciba siempre el bundle de las
  fuentes actuales. Si la compilación falla, ese paquete no se envía y se avisa. Nuevas `enviaBinMin()` y
  `compilarBinEnviado()` en `framework/cliente.ts`, enganchadas en `gestor/acciones.ts`. Tras compilar se descarta el
  snapshot del listado (`Paquete.descartarSnapshot()`) para que el `status.json` lleve los hashes del bundle nuevo: el
  receptor solo aplica un fichero `.mr-bin` si su hash cambia.

---

## 2026.11.16 09:31 — [Jose]

### Changed

- Plantilla `IGNORE` (`init/ignore.ts`): añadido `**/.claude/scheduled_tasks.lock`, el lock de tareas programadas de Claude
  Code, para que `mrpack init` lo deje fuera de git en cada monorepo, igual que `settings.local.json`.

---

## 2026.11.12 15:15 — [Jose]

### Added

- **`mrpack init` deja el arranque de los `Dockerfile` propios como el de `deployment/std`** (`parchearArranque()` en
  `src/clases/init/dockerfile.ts`, llamado tras `parchearCorepack()` con `deploy.runtime = "node"`): la línea
  `RUN echo "yarn workspace ${WS} …" >> run.sh` de la etapa final, con o sin `exec`, pasa a ser `lineaArranque()`
  (`exec node <yarnPath> workspace ${WS} …`) con su comentario, `COMENTARIO_ARRANQUE`. Sin esto, los workspaces con
  Dockerfile propio seguirían muriendo por SIGKILL al apagarse. Si la etapa final arranca con Yarn de otra forma (`CMD yarn …`,
  un `ENTRYPOINT` propio), no se toca y sale un aviso. Idempotente. Probado en `spec/init/dockerfile.spec.ts`, que comprueba
  además que los Dockerfile estándar llevan exactamente `lineaArranque()` y su comentario, para que no se separen.
- Medido en svc-status (2026-11-12) con la imagen de `09db1068`: los pods apagados con `rollout restart` acaban en `parado`
  con causa `senal` (antes, `drenando`/`prestop` y SIGKILL a los 25 s), y cierran unos 4–5 s después del lock.

## 2026.11.12 14:51 — [Jose]

### Fixed

- **`exec yarn` no bastaba: el PID 1 era el shim de corepack**, que con `yarnPath` lanza el Yarn del repo como proceso hijo y no
  le reenvía SIGTERM. Desplegado en svc-status, los pods seguían en `drenando` con causa `prestop` y morían por SIGKILL; dentro del
  contenedor, `ps` daba `1 node /usr/local/bin/yarn …` con el Yarn real debajo. Comprobado también fuera: con `corepack yarn node …`
  la señal mata a corepack y Yarn y Node se quedan huérfanos sin recibirla; con `node .yarn/releases/yarn-4.18.1.cjs node …` el hijo
  la recibe (Yarn instala un handler que hace `kill()` a sus hijos). `run.sh` arranca ahora con `exec node <yarnPath> workspace …`,
  con el `yarnPath` del `.yarnrc.yml` leído al construir la imagen (sin comillas ni CR); sin `yarnPath`, `exec yarn`. La prueba de
  `spec/init/dockerfile.spec.ts` ejecuta los `RUN` que escriben `run.sh` con varios `.yarnrc.yml`.

## 2026.11.12 14:32 — [Jose]

### Fixed

- **SIGTERM ya llega a Node** (`deployment/std/Dockerfile` y `Dockerfile-next`): `run.sh` arranca el servicio con `exec yarn
  workspace …`. Sin `exec` el PID 1 del contenedor era `sh`, que ignora SIGTERM y no la pasaba a yarn: el servidor no drenaba,
  `antesDeSalir` no corría y cada pod moría por SIGKILL al acabar los 25 s de gracia. Medido en svc-status el 2026-11-12 con el
  heartbeat: tras un `rollout restart`, los dos pods se quedaron en `drenando` con causa `prestop` (solo vieron el `shutdown.lock`),
  siguieron hablando 24 s y no llegaron a `parado`. Prueba nueva en `spec/init/dockerfile.spec.ts`. Los Dockerfile propios de
  otros monorepos (los que parchea `parchearCorepack`) no cambian: hay que revisarlos aparte.

## 2026.11.12 13:52 — [Juan Carlos]

### Fixed

- `autodoc`, topología: los avisos de hosts descartados de `router.json` ya no llevan su contenido, solo cuántos son. `tmp` y `credenciales` se rechazan
  explícitamente como `dir` y `name`. Se descartan los hosts con sufijo de red interna (`.svc`, `.cluster.local`, `.internal`, `.local`, `.localhost`), con etiquetas `0x…` o que
  `new URL` convertiría en un literal IP (`0x7f.0x1`), igual que en la intranet.

## 2026.11.12 13:07 — [Juan Carlos]

### Added

- **`mrpack autodoc` guarda la topología de cada deployment (BAK-1810, «Probar» en API Docs).** Nuevo
  `clases/auto-doc/topologia.ts`. Con `--env test|produccion` y el clon de kustomize en `kustomizar/`, lee por cada
  `deploy.kustomize[]` (workspaces `target: k8s`) solo `_all/kustomization(.tmpl).yaml`, `<env>/kustomization.yaml` y, si se
  aplica y `_all` declara `router.yaml` (D17′), `<env>/router.json`. Con eso guarda en `openapi_service.topology` (JSON) y
  `topology_at`: los hosts públicos, el `Service` interno (`proxy|switch-servicio-<deployment>`, namespace, puerto 80),
  `alone` y `soloZona`. Se escribe en la misma transacción que el documento pero fuera de él: no entra en el hash, no crea
  versiones ni entradas de historial. La ruta se valida (`^[a-z0-9-]+$`, sin `..`, sin enlaces simbólicos, ≤ 64 KiB) y
  nunca se lee `tmp/`, `credenciales/` ni ningún `Secret`. Un `router.json` aplicado sin `router.yaml` (`arts-backend`,
  `translation`, `videos-estaticos-nowcast`) no da hosts. Sin clon, sin las columnas o sin el `GRANT`, el autodoc sigue
  igual, sin topología y con un aviso. El log dice cuántos deployments tienen topología y cuántas se han escrito.
- **DDL:** `mapping/alter/ddl-alter-0001.sql` (columnas `topology JSON NULL` y `topology_at DATETIME NULL`, a aplicar a
  mano en la base `doc` de test y producción, con el `GRANT` correspondiente) y `ddl-create.sql` consolidado.

## 2026.11.12 11:22 — [Juan Carlos]

### Changed

- **`mrpack autodoc`: lo privado ya no decide los nombres de lo público (BAK-1814).** Cuando dos tipos se llaman igual
  (`IProductOffer` en dos ficheros), el nombre limpio era del primero que aparecía en el código, privadas incluidas, y el
  otro llevaba el sufijo de su fichero. En `panel-usuarios-backend` el `IProductOffer` de `catalog/get-public` salía como
  `IProductOffer_framework_…_catalog_get_public_interface` porque el limpio se lo quedaba el de `bi/execute`, que es
  privado. El documento `public` de API Docs delataba así el homónimo privado, y un cambio solo privado podía renombrar
  un esquema público y abrir una entrada en su historial. Ahora los contratos se leen al final (`rutas.ts`): primero
  los de las operaciones públicas y después los de las privadas (`internal: true` o path `/private[/…]`, el mismo
  criterio que doc-backend). Dentro de cada lado se ordenan por path y método, no por el orden de los ficheros, que
  cambia con los `import`. Con el mismo orden se reparten el `operationId` sin `_2` y la `description` de
  `securitySchemes.IdToken`, que también salía de la primera operación con `Authorization` aunque fuera privada. Las
  paths siguen en el orden del código. Las alternativas de una unión (`IRamaA | IRamaB`) se convierten en el orden de
  sus declaraciones y no en el de `tipo.types`, que va por id interno del checker: código privado, o ajeno a la API
  (`class X extends Base<IRamaB>`), podía cambiar ese orden y con él qué homónimo alcanzado desde la unión se quedaba
  el nombre limpio (`esquema.ts`, `claveDeOrden()`). La clave baja a los argumentos de tipo, para que `IA[] | IB[]`,
  `ICaja<IA> | ICaja<IB>` o `Record<string, IA> | …` no empaten cuando `IA` e `IB` se llaman igual. Nuevo `clases/auto-doc/visibilidad.ts` (`esPrivada()`,
  `compararParaNombres()`) y `spec/auto-doc/nombres-publicos.spec.ts`.
- **Los `tags` del documento salen ordenados por nombre** (`openapi.ts`). Seguían el orden de los grupos, que es el
  orden en que TypeScript descubre los ficheros: un `import` nuevo en código privado podía invertir dos tags públicos, y
  el historial `public` ganaba una entrada que solo decía «tags changed».
- **Aviso: el primer despliegue con esta versión renombra esquemas** en los servicios con homónimos: el limpio pasa al
  público y el privado se queda con el sufijo. Entre dos homónimos públicos puede cambiar también cuál lleva el sufijo,
  porque ahora decide el path y no el orden del código; lo mismo con el `operationId` de dos operaciones públicas cuyo
  path da el mismo (`/a-b` y `/a_b`: el `_2` lo lleva ahora `/a_b`). Saldrá una entrada en el historial de API Docs de
  esos servicios (también en `public`), una sola vez. El orden nuevo de los `tags` también cambia la huella de todos
  los servicios con más de un tag.

### Fixed

- **Un `internal` que no es un booleano literal ya no publica la ruta.** `internal: !PRODUCCION`, un ternario o
  `Boolean(x)` no se pueden evaluar sin ejecutar el código; antes la ruta salía como pública y sin aviso. Ahora se
  documenta como interna y se avisa (`rutas.ts`, `leerInternal()`). Una constante (`const INTERNA = true`) se sigue
  leyendo.

## 2026.11.10 16:49 — [Jose]

### Changed

- **Un despliegue sin generar (`_GENERAR=false`) ya no instala dependencias ni arranca `mrpack`.** Lo único que
  necesita es la versión desplegada de cada workspace (`version.txt` y `hash.txt`), y para eso se instalaban todas las
  dependencias del monorepo (13,5 s) y se arrancaba `mrpack deploy` en un `docker run` (hasta 25 s). Ahora la escribe
  el nuevo `deployment/std/bin/mantener-version` con `jq`, a partir de lo que deja «Obtener Tags», y lo llama
  `compilar.sh`. «Instalar Dependencias» no instala nada salvo con `_MYSQL`, porque `mrpack autodoc` sí las necesita;
  ahora espera también a «Descargas» por el `jq` de `opcion`, sin coste: los dos pasos acaban a la vez. Comparado con
  la lógica de `getVersion()` sobre etiquetas de ejemplo, da lo mismo. Pendiente de verlo en Cloud Build.
- **Sin versión desplegada, el despliegue sin generar falla en «Compilar».** Antes `mrpack` escribía
  `0000.00.00-000`, una imagen que no existe, y el fallo no salía hasta que «Desplegar» agotaba sus 5 min.
- **«Generar Contenedor» solo arranca buildkit si algún workspace tiene `nuevo.txt`** (`contenedor.sh`). En un
  despliegue sin cambios eran unos 5 de los 7,6 s del paso.

### Removed

- **`mrpack deploy` con `deploy.build.enabled` a `false` termina sin hacer nada** (`src/clases/deploy.ts`). Se quita
  la rama «Versión mantenida» de `Compilar.pack()`; `mantenerVersion()` se queda para los workspaces desactivados,
  cuyo `hash.txt` entra en el hash de los que dependen de ellos.

## 2026.11.10 16:07 — [Juan Carlos]

### Changed

- **`mrpack autodoc` reescrito en `clases/auto-doc/`** (antes un único `auto-doc.ts`). El programa TypeScript se crea
  con el `tsconfig.json` del servicio; `RouteGroup` se detecta por símbolo y fichero (también subclases indirectas y de
  `RouteGroupError`); se respeta `documentable`; las rutas `internal: true` llevan `x-internal: true`; se fusionan los
  métodos de un mismo path y los segmentos opcionales se expanden en dos paths; `resumen`/`exact` admiten plantillas y
  constantes; los specs literales traducen `options`, `exact`, `regex`/`regexp`, anidados y `requestBody`. Un `resumen` con
  query string pasa a parámetros `query`; uno sin `/` inicial se documenta con ella (con aviso). Lo que no se puede leer
  sale como aviso con `fichero:línea`. Textos en español, un tag por clase con rutas, `operationId` y `summary`.
- **Tipos de las rutas.** Lee `contract` (`Contract<T>()` de `@mr/core-network`) de bloques y expresiones y, con el type
  checker, convierte `post`/`response`/`query`/`headers` a JSON Schema (`esquema.ts`, `jsdoc.ts`, `contrato.ts`):
  `components.schemas` con `$ref`, recursión por referencia, colisiones de nombre con sufijo de ruta, uniones de
  literales y enums como `enum`, `T | null`, opcionales, índices, intersecciones, `toJSON`/`Date`, `description` desde el
  JSDoc y `deprecated`. La respuesta correcta va en `RespuestaOK_<Nombre>` (nombrado por el tipo de `data`) y cada código
  de `errors` apunta a `RespuestaKO`; `envelope: false` documenta una respuesta cruda. `Authorization` sale como
  `components.securitySchemes.IdToken` (`apiKey`) y `security`; `Accept` y `Content-Type` se omiten con aviso. Un tipo sin
  resolver es un error; lo no representable es `{}` con aviso.
- **Documento estable.** Los literales de un `enum` y las alternativas de `anyOf` se ordenan (`tipo.types` de TypeScript
  sale por id interno, que cambia según qué tipos se hayan resuelto antes), así que el hash no cambia sin que cambie el
  contrato. Los enums salen en orden alfabético, no en el de declaración.
- **Guardado en dos tablas nuevas de la base `doc`; deja de escribir `openapi`.** `openapi_service` (un registro por
  deployment) y `openapi_version` (hash SHA-256 del documento canónico, `version`, `commit_sha`, `doc`). Una transacción
  por deployment con `SELECT ... FOR UPDATE`; solo se crea una versión si el hash cambia. Un error en un deployment no
  corta el resto: se registra, se reintenta una vez ante `ER_DUP_ENTRY` o `ER_LOCK_DEADLOCK`, se calculan las bajas y el
  comando termina con código 1 si alguno no se pudo guardar. Un fallo del `rollback` se registra sin ocultar el error
  original. Tras guardar se marcan retiradas (`removed_at`) las entradas del repositorio que ya no están en ningún
  `mrpack.json` (nunca con `--servicio` ni con un manifest ilegible). DDL en `src/clases/auto-doc/mapping/ddl-create.sql`,
  **a aplicar a mano en la base `doc` de test y de producción antes del primer build**.
- `run()` es asíncrono y se espera (el código de salida refleja el fallo). Cada servicio se genera aislado; se descartan
  los que no son servicios Node del framework meteored o están deshabilitados. Un `mrpack.json` roto no aborta a los demás.
  `REPO_FULL_NAME` vacío (Cloud Build pasa `https://github.com/`) se trata como ausente y se prueba `git remote`.
- Cloud Build: sustitución `_MYSQL_DOC` (instancia de la base `doc`) **obligatoria** para generar la documentación: sin
  ella el paso no hace nada, aunque el trigger defina `_MYSQL`, que ya no se usa para esto. Solo cambia el socket: usuario
  y contraseña siguen siendo los de `mysql-services-socket-<env>.json`. `descargas.sh` baja `cloud_sql_proxy` con
  `_MYSQL` o `_MYSQL_DOC`; `instalar.sh`, sin generar, instala las dependencias solo si hay `_MYSQL_DOC` (las necesita
  `mrpack autodoc`; antes miraba `_MYSQL`). El `docker run` recibe `REPO_FULL_NAME`, `COMMIT_SHA` y `MYSQL_SOCKET`. `auto-doc.sh`: `trap` que
  mata el proxy y borra el socket también si algo falla, espera activa del socket con timeout, el fallo de `autodoc` se
  propaga como código de salida y ya no escribe `/workspace/mysql.txt`. «Generar Documentación» tiene `allowFailure: true`
  y `timeout: 600s` propio.
- **Orden de envío:** `services-comun` y `@mr/core-network` antes que `@mr/cli` (con `@mr/cli` nuevo y `services-comun`
  antiguo el consumidor no compila).

### Fixed

- `crearPrograma` trata `parseado.errors` como error y falla si el programa no incluye el fichero de `RouteGroup`.
- `esquema.ts`: reentrar en un componente con nombre a través de un array (`IMenu {sub?: IMenu[]}`) ya no se confunde
  con una recursión sin nombre.
- Aviso si un documento serializado supera 1 MB.

### Added

- Opciones `--out=<dir>` (escribe `<deployment>.openapi.json` sin MySQL), `--dry-run`, `--servicio=<ws>` y `--strict`. La
  validación de coherencia (`validar.ts`) corre siempre y un documento incoherente no se guarda.
- Tests `node:test` en `spec/auto-doc/` (literales, rutas, OpenAPI, validación, esquema, contrato, programa, forma
  canónica y hash, bajas, repositorio, socket, estabilidad del orden de `enum`/`anyOf`).

## 2026.11.10 14:59 — [Jose]

### Changed

- **La caché de capas del contenedor se exporta en zstd** (`contenedor.sh`, `--cache-to … compression=zstd`). Con
  `mode=max`, buildkit comprime todas las capas de las etapas intermedias. En gzip, eso le llevó 29 de los 35 s de
  la exportación de la caché del frontend en el build `1d2685b1`, más que construir la imagen. La imagen que se
  despliega sigue en gzip. Pendiente de verlo en Cloud Build.

## 2026.11.10 14:38 — [Jose]

### Removed

- **`mrpack init` borra `.run/cli =_ PUSH.run.xml`, `manifest/workspace/` y `src/mrlang/` de `@mr/cli`**
  (`deleteFiles()`, en `src/clases/init.ts`), como ya hacía con `develop =_ Ejecutar (Todos).run.xml`. Son restos de
  versiones antiguas (`manifest/workspace/` pasó a `src/clases/manifest/workspace/` y `mrlang` a `@mr/core-i18n`;
  nadie los importa) que hay copias locales que siguen restaurando en cada envío del framework.

## 2026.11.10 12:39 — [Jose]

### Changed

- **«Clonar Repositorios» ya no espera a «Labels»** (`build.yaml`, `clone.sh`). Solo lo necesitaba para leer la
  etiqueta `k8s-github` de `labels.json`; ahora la lee `etiquetaProyecto()` (`aliases.sh`) con `gcloud`, y
  `bucketCache()` pasa a usarla. «Iniciar Kustomize» acaba así antes que la instalación de dependencias (en el último
  despliegue sin cambios, «Compilar» la esperaba hasta el segundo 38 con la instalación terminada en el 33). Ningún
  `init.sh` de los repos de kustomize (seis organizaciones, `master` y `develop`) ni nada de «Compilar» en adelante
  usa lo que escribe «Labels». Sin organización (ni `_K8S_GITHUB` ni etiqueta), falla con el motivo en vez de intentar
  clonar `null/kustomize`. Pendiente de verlo en Cloud Build.
- **El diagrama de dependencias del README pasa a ser una tabla** con el `waitFor` de cada paso: se había quedado
  desfasado.

---

## 2026.11.10 11:01 — [Jose]

### Changed

- **«Instalar Dependencias» sin `enableHardenedMode` y con `--immutable`** (`instalar.sh`). El modo endurecido vuelve
  a comprobar todo el `yarn.lock` contra el registro de npm en cada instalación: 10 de los ~22 s del paso en Cloud
  Build (en local, 12,2 s con él y 0,7 s sin él con el lockfile sin cambios). Sigue activo en local. `--immutable`
  hace fallar el build si el `yarn.lock` no cuadra con los `package.json`, que antes no se comprobaba.

### Fixed

- **Pasos que acababan bien sin hacer nada.** «Labels» falla si no hay ningún cluster del entorno y sí workspaces
  que desplegar (antes «Autorizar», «Kustomizar» y «Desplegar» no recorrían nada y el build acababa en `SUCCESS`).
  «Kustomizar» falla si un workspace no tiene `version.txt` (antes desplegaba la versión `0000.00.00` y el fallo se
  veía en «Desplegar», tras 5 min esperando a pods sin imagen). Y avisa en el log cuando un workspace `k8s` no tiene
  directorio en el repo de kustomize, en vez de no desplegarlo sin decir nada: es aviso y no error porque hay
  workspaces así a propósito: en `master` y `develop` de los repos de kustomize no están `esqui-assoc-resort`
  (svc-esqui), `proxy` (svc-proxy), `widget-migrate` (web-widget, solo en `services-deprecated`) ni la entrada
  `tiempo-web/panel-usuarios-intranet-api` de `panel-usuarios-api` (svc-panel-usuarios), y todos son `k8s` y
  están activos.
- **Bucles sin tope en «Autorizar» y «Desautorizar».** Si `gcloud` no devolvía la lista de IPs autorizadas, seguían
  hasta el timeout de 30 min del build. Ahora fallan tras 20 intentos. Probado con `gcloud` simulado: el script de
  antes seguía en bucle y el nuevo falla con el mensaje; con la IP ya autorizada sigue funcionando igual.

---

## 2026.11.10 09:54 — [Jose]

### Changed

- **«Descargar Cache Dependencias» arranca justo después de la guarda** (`build.yaml`, `cache_get.sh`). Esperaba a
  «Labels» solo para leer el bucket de `labels.json`; ahora lo lee `bucketCache()` (`aliases.sh`) con `gcloud`:
  `_K8S_CACHE` o la etiqueta `k8s-cache` del proyecto, como ya hacía «Descargas», que pasa a usarla también, igual
  que `cache_set.sh`. La caché y la instalación corren en paralelo con «Descargas» y «Labels». En el último
  despliegue sin cambios, la instalación acababa a los 56 s y «Compilar» la esperaba; ahora debería acabar hacia los
  42 s, y «Compilar» pasaría a esperar a «Iniciar Kustomize» (34 s). Sin bucket, o si `gcloud` falla, sigue sin
  caché en vez de intentar `gs://null`. Pendiente de verlo en Cloud Build.

---

## 2026.11.9 17:50 — [Jose]

### Changed

- **Opciones del despliegue sin ficheros** (`deployment/std/bin/opcion`). `_DESPLEGAR`, `_GENERAR` y
  `_GENERAR_FORZAR` ya no se guardan en `DESPLEGAR.txt`, `GENERAR.txt` y `.env` desde «Descargas»: cada paso las
  calcula con `opcion` (`if opcion desplegar; then`), con la misma regla de antes (manda el trigger si vale
  `true`/`1`/`false`/`0`; si no, el `mrpack.json` raíz). Un fichero que faltaba contaba como «no» sin avisar.
  «Descargas» las resuelve igualmente para dejarlas en el log y fallar ahí si alguna no se puede resolver. Es un
  script de `bin/` para que funcione en los `bash -c` de `xargs`. Comprobado que da lo mismo que la lógica anterior
  en 72 combinaciones de trigger y `mrpack.json`.

### Removed

- **`_DESPLEGAR_LATEST` en el pipeline** (`contenedor.sh`). No cambiaba nada: solo se leía al desplegar sin imagen
  nueva, y cada imagen recibe a la vez las etiquetas `<entorno>` y `deployed_<entorno>`, así que las dos opciones
  daban la misma. Su única rama volvía a etiquetar como `deployed-<entorno>`, con guion, que `tags.sh` no lee. La
  sustitución sigue en `build.yaml` porque casi todos los triggers la definen. `mrpack` la recibía por el `.env`
  (con `true`, así que comparaba el hash con `tags.json`) y ahora usa `deploy.run.latest` del `mrpack.json`
  (`false`, `deployed.json`): es la misma imagen, por lo mismo de antes.

### Changed

- **`compilar.sh` pasa `_GENERAR` y `_GENERAR_FORZAR` al `docker run` de `mrpack`.** Hasta ahora le llegaban por el
  `.env` de la raíz, que `mrpack` carga con `dotenv/config` (`clases/manifest/root/index.ts`). Sin ese fichero, el
  contenedor no las heredaría. Probado en Cloud Build con `_GENERAR_FORZAR=true` (despliegue `adef1496`): `next
  build` en el frontend e imagen nueva de los cuatro servicios; y sin forzar (`07917a95`): «Sin cambios» y ninguna
  imagen nueva.

---

## 2026.11.9 15:10 — [Jose]

### Changed

- **«Compilar» no lanza `next build` si el frontend no ha cambiado** (`clases/workspace/compilar.ts`,
  `clases/workspace/build-id.ts`). El `BUILD_ID` de los proyectos Next sale del `generateBuildId` del
  `next.config`, que hashea las fuentes, así que se calcula antes de compilar (cargando la configuración con el
  cargador de Next) y con él el hash de la imagen. Si coincide con el desplegado, se escribe la versión de siempre
  y no se compila; si no, se compila y se comprueba que el `BUILD_ID` real es el previsto (si no lo es, avisa y ese
  proyecto se compila siempre, como antes). Siempre se compila con `_GENERAR_FORZAR`, sin versión desplegada o sin
  `generateBuildId`. El formato del hash no cambia: no regenera imágenes. `checkVersionService()` se parte en
  `hashServicio()`, `esNuevaVersion()` y `registrarVersion()`, y el hash ya no añade las rutas de `build.deps` a la
  lista que recibe. Probado en una copia de `svc-status` con `mrpack deploy --env=produccion`: sin versión
  desplegada compila (hash `9c3cf90e`, el mismo que con el código anterior); con ese hash desplegado se omite
  (32 s → 6 s); tocando una fuente vuelve a compilar. Pruebas en `spec/workspace/build-id.spec.ts`. Visto en Cloud
  Build (despliegue `bfd53ba7` de `svc-status`): «Sin cambios» en `status-frontend`, sin aviso, «Compilar» de 90 s
  a 25 s y sin imagen nueva del frontend. En el log solo sale «Sin cambios»; la previsión tarda unos 4 s.

---

## 2026.11.9 14:10 — [Jose]

### Changed

- **Herramientas del pipeline con versión y sha256 fijos, cacheadas en GCS** (`deployment/std/descargas.sh`). Antes se
  bajaban de GitHub en cada build, y `yq` de `releases/latest`. Ahora se buscan primero en `gs://<bucket>/herramientas/`
  (`_K8S_CACHE` o la etiqueta `k8s-cache` del proyecto, el bucket de la caché de Yarn); si no están, se bajan de la URL
  oficial con reintentos y se suben ahí. Siempre se comprueba el sha256, y si no coincide el build falla. El paso
  «Descargas» pasa a la imagen `gcloud` para leer y escribir en GCS. Versiones nuevas: `jq` 1.7.1 → 1.8.2 (de
  `jqlang/jq`; la URL antigua de `stedolan/jq` era una redirección), `yq` latest → v4.54.2 (la v4.54.3 tenía horas),
  `kustomize` v5.8.1 → v5.8.3 y `cloud-sql-proxy` v2.22.0 → v2.27.0, con los sha256 oficiales comprobados. Probado en
  la imagen `gcloud` del pipeline: sin bucket baja las cuatro de la URL oficial y funcionan; con un bucket sin acceso
  avisa y sigue; con un sha256 equivocado falla. Las expresiones `jq` del pipeline dan la misma salida con 1.7.1 y
  1.8.2 sobre ficheros reales. Pendiente de ver en un build real la lectura desde la caché.

---

## 2026.11.9 13:40 — [Jose]

### Changed

- **Una sola versión de Node, fija, para local, CI y producción.** `mrpack init` escribe en `.node-version` la versión
  mayor de `NODE_VERSION` (`clases/init/node.ts`, hoy `26`) en vez de `lts-latest`. El pipeline la lee
  (`versionNode()`/`imagenNode()` en `deployment/std/aliases.sh`) y la usa en «Instalar Dependencias» (ahora
  `instalar.sh`, en `docker run`, porque la imagen de un paso de `build.yaml` es fija), «Compilar», «Generar
  Documentación» y como imagen base de los contenedores, salvo que el workspace fije la suya. Un trigger puede
  usar otra con la sustitución opcional `_NODE_VERSION`. Entra en el hash de la imagen, así que cambiarla regenera
  las imágenes. `lts-latest` o un `.node-version` ausente siguen dando `node:lts-alpine` y no cambian el hash,
  para que los proyectos que aún no han ejecutado `mrpack init` sigan igual. Antes `node:lts-alpine` saltaba de
  versión mayor cada octubre sin avisar (así se rompió el pipeline el 2026-10-29). Comprobado: la resolución de la
  versión en seis casos (fichero, `lts-latest`, sin fichero, sustitución del trigger, prefijo `v` con espacios,
  versión completa) y que `node:26-alpine` existe para amd64 y arm64 con la misma 26.13.0 que corre hoy.
- `build.yaml` declara las sustituciones opcionales `_NODE_VERSION` y `_GUARDA_ESPERA_MAX`.

---

## 2026.11.9 13:05 — [Jose]

### Added

- **Guarda contra builds concurrentes del mismo trigger** (`deployment/std/guarda.sh`, primer paso de `build.yaml`).
  Cloud Build no serializa los builds de un trigger: con dos a la vez, el más antiguo podía terminar después y dejar
  desplegado lo suyo (el 2026-11-09 hubo dos builds del mismo commit por un webhook de GitHub retrasado). Gana el
  último build creado: los anteriores del mismo trigger que aún no han hecho nada (en `QUEUED` o solo en su `Guarda`)
  se cancelan, y a los que ya trabajan se les espera, con tope (`_GUARDA_ESPERA_MAX`, 900 s, y `timeout` de 1000 s en
  el paso); al agotarlo el build falla en la guarda, sin efectos secundarios. No salta los repetidos del mismo commit
  (es como se redespliega tras cambiar una credencial). Si la primera consulta falla, avisa y sigue; dentro de la
  espera reintenta cuatro veces y luego falla. Ordena por creación del build, no por commit: un webhook retrasado de
  un commit viejo sigue pudiendo dejarlo desplegado. Revisado en modo adversarial por opus-planner (no por Fable),
  que encontró que la primera versión, que solo esperaba, se comía el `timeout` del build con builds anteriores
  atascados en la cola y podía acabar desplegando la versión vieja. Probado contra Cloud Build (build real sin
  anteriores, ID inexistente, formato de los pasos en `describe`) y con un `gcloud` simulado en los cinco casos: build
  anterior en cola (se cancela), solo en su guarda (se cancela), trabajando (se espera hasta el tope y falla), API
  caída en la espera (reintenta y falla) y sin permisos (avisa y sigue). En las pruebas apareció que el `WARNING` que
  `gcloud` escribe por stderr sin resultados, mezclado con la salida, se tomaba por un build en marcha: stderr va
  aparte. **Pendiente de ver en un build real de Cloud Build antes de enviar.**

---

## 2026.11.9 12:18 — [Jose]

### Changed

- **`contenedor.sh` construye con `BUILDX_GIT_INFO=0`.** Con los workers `regular` de Cloud Build, la imagen
  `gcr.io/cloud-builders/docker` pasa a Docker 29 con buildx 0.38 y sin `git`, y buildx avisaba en cada build con «git
  was not found» al intentar apuntar el commit en los metadatos de procedencia de la imagen. No se pierde nada: el
  commit ya va en la imagen con `DD_GIT_COMMIT_SHA`.

---

## 2026.11.9 11:39 — [Jose]

### Fixed

- **La stage `app` reutiliza sus capas entre commits.** `ARG DD_GIT_REPOSITORY_URL` y `ARG DD_GIT_COMMIT_SHA` estaban al
  principio de la stage, y un `ARG` declarado entra como variable de entorno en todos los `RUN` posteriores: como el
  SHA cambia en cada commit, el `apk add`, el corepack y el `corepack install` se ejecutaban en cada build (visto en
  el despliegue de svc-status del 2026-11-09: ni una capa `CACHED` en `app`; en arm64, ~30 s emulados). En
  `deployment/std/Dockerfile` y `Dockerfile-next` van ahora al final, después del último `RUN`. Comprobado en local:
  con otro SHA todos los `RUN` de `app` salen `CACHED` y la imagen lleva el SHA nuevo. Los `Dockerfile` propios tienen
  el mismo problema si declaran esos `ARG` arriba; `mrpack init` no los mueve.

---

## 2026.11.9 11:27 — [Jose]

### Fixed

- **Cambiar un Dockerfile estándar vuelve a regenerar las imágenes.** El hash del contenedor (`workspace/compilar.ts`)
  incluía `framework/services-comun/despliegue/Dockerfile` y `Dockerfile-next`, que se movieron a `deployment/std/` el
  2024-11-19 (`244d1b75`). Una ruta que no existe no aporta nada al hash, sin error, así que desde entonces los cambios
  de esos Dockerfile solo llegaban a cada imagen con el siguiente cambio de código de su workspace. **Al recibir esta
  versión, cada proyecto regenerará en su siguiente despliegue todas las imágenes Node que usan los Dockerfile
  estándar** (y así reciben de una vez el Yarn preparado, `bufferutil` nativo y la caché del install). La referencia a
  `Dockerfile-php` se deja: ese fichero no ha existido nunca y los workspaces PHP construyen con el suyo.

---

## 2026.11.9 11:08 — [Jose]

### Changed

- **El pipeline ya no prepara `yarn@latest`.** El paso «Instalar Dependencias» de `deployment/std/build.yaml` y los
  `docker run` de `compilar.sh` y `auto-doc.sh` hacían `corepack prepare yarn@latest --activate` antes de llamar a
  Yarn, que de todas formas ejecuta la versión de `packageManager`: cuando no coincidían se descargaban dos Yarn en
  cada paso (en svc-ads, el 2026-11-05, `latest` 4.18.1 y luego la fijada 4.18.0, en «Instalar Dependencias»,
  «Compilar» y cada etapa de la imagen). Ahora `corepack install`, en el directorio del proyecto, como en los
  Dockerfile. Probado el comando en un `node:lts-alpine`: una sola descarga, la fijada.

### Fixed

- **Cambiar `deploy.arch` regenera la imagen.** El hash que decide si se genera el contenedor
  (`checkVersionService()` en `workspace/compilar.ts`) no incluía las plataformas, así que añadir `linux/arm64` a un
  workspace no construía nada hasta el siguiente cambio de código (pasó al probarlo en status-backend). Ahora entran
  en el hash, salvo que sean solo `linux/amd64`, lo de siempre: así las imágenes que ya existen no se regeneran todas
  de golpe al actualizar el framework.

---

## 2026.11.9 11:04 — [Jose]

### Fixed

- **La caché de capas vuelve a saltarse el install.** El paso Compilar escribe una versión nueva en el `package.json`
  del workspace cada vez que se genera la imagen, y la stage del install lo copiaba tal cual: esa capa cambiaba en
  cada build y no se reutilizaba nunca (en los logs de svc-ads y svc-vienty, el `focus` arm64 se ejecutaba en todos
  los builds, de 68 a 228 s, sin cambios de dependencias). `deployment/std/Dockerfile` y `Dockerfile-next` tienen una
  stage `manifiesto`, nativa, que le quita la `version` antes del install; la imagen final conserva la real. Medido
  en local: segundo build con otra versión, de 59 s a 1 s.

### Changed

- **El install ya no se emula para otra arquitectura.** La stage `build` se parte en `deps`, en la plataforma del
  builder (`FROM --platform=$BUILDPLATFORM`), que resuelve, descarga y enlaza para la arquitectura destino
  (`supportedArchitectures` con `TARGETARCH`, sin scripts), y `build`, en la destino, que repite el `focus` y solo
  ejecuta los scripts de build (compilar `bufferutil`). En frío, con amd64 emulado en un Mac ARM: de 80 s a 34 s. Las
  imágenes salen equivalentes (mismos zips, dependencias de producción cargando, `bufferutil` nativo en las dos
  arquitecturas, `.yarnrc.yml` intacto) y `next start` arranca en la de Next. Solo probado de arm64 a amd64; en Cloud
  Build es al revés. `mrpack init` no lleva esta estructura a los `Dockerfile` propios (se documenta en el README).

---

## 2026.11.9 09:40 — [Jose]

### Fixed

- **`bufferutil` nativo en las imágenes arm64.** Su binario precompilado para `linux-arm64` pide `ld-linux-aarch64.so.1`,
  el cargador de glibc, que Alpine no tiene; la instalación intentaba compilarlo, fallaba por falta de compilador y
  `ws` se quedaba con la versión en JavaScript sin que nadie se enterara. La stage `build` de
  `deployment/std/Dockerfile` y `Dockerfile-next` instala `build-base` y `python3`, y compila contra musl. La imagen
  final no crece. `mrpack init` añade lo mismo a la etapa que instala las dependencias de los `Dockerfile` propios
  de Alpine (si es la final, no lo añade y avisa). Comprobado construyendo `status-backend` en local: arm64 carga el
  `.node` compilado, amd64 el precompilado.
- **`deployment/README.md` corregido.** La entrada anterior decía que con la 4.2.0 bastaba en arm64 y que no hacía falta
  compilador, a partir de un `require("bufferutil")` que devuelve `mask` y `unmask` también desde el fallback en
  JavaScript. Lo cierto está medido en la tabla de la sección «Arquitecturas».

---

## 2026.11.9 09:24 — [Jose]

### Fixed

- **Un update ya no deja desordenadas las claves del `package.json` del framework.** Desde la 2026.11.9+2 el update
  conserva la mezcla a tres bandas del `package.json`, pero esa mezcla ordena alfabéticamente todas las claves
  (`normalizarJSON()` en `paquete/file.ts`), y en `exports` el orden decide: en `@mr/core-dev` quedaba `default`
  delante de `node` y esbuild avisaba de que la condición `node` no se usaría nunca. Antes no se notaba porque la mezcla
  se tiraba. `packageJsonTrasUpdate()` devuelve ahora las claves al orden del `package.json` remoto, a todos los
  niveles; lo que solo está en local va detrás, y `default` siempre la última. Dos pruebas nuevas, vistas fallar.

---

## 2026.11.9 09:17 — [Jose]

### Changed

- **`deployment/README.md`: `bufferutil` en arm64.** Ya no dice que la imagen arm64 sale sin el acelerador nativo de
  `ws`: eso era hasta la 4.1.0, que no traía binario para `linux-arm64` e intentaba compilarlo sin compilador. La
  4.2.0 lo trae, y el binario de glibc carga en Alpine porque musl trata `libc.so.6` como un alias de sí mismo
  (comprobado en un pod amd64 de producción; en arm64, no). No hace falta meter compilador en la imagen.

---

## 2026.11.9 08:49 — [Jose]

### Changed

- **`mrpack init` borra `@mr/cli/.run/develop =_ Ejecutar (Todos).run.xml`**, junto a los otros restos de versiones
  antiguas (`status.json`, `bin/mrdev.js`). Es una configuración de ejecución vieja que algunos IDE siguen restaurando
  al enviar `@mr/cli`, y volvió así en la 2026.11.9+1.

---

## 2026.11.9 08:15 — [Jose]

### Fixed

- **Los pods ya no descargan Yarn al arrancar.** Corepack ejecuta la versión exacta del `packageManager` raíz y, si no
  la tiene en su caché, la descarga en el primer `yarn` de cada contenedor, aunque `yarnPath` apunte a
  `.yarn/releases`. Las dos etapas de `deployment/std/Dockerfile` y `Dockerfile-next` preparaban `yarn@latest`, que
  solo coincide con la fijada por casualidad y además se congelaba en la caché de capas del registro. Ahora preparan
  la de `packageManager` con `corepack install` detrás del `COPY ./package.json`; la etapa `app` guarda la caché de
  corepack en una ruta fija (`COREPACK_HOME=/usr/local/share/corepack`), para que valga con cualquier usuario o
  `HOME` en el pod, y comprueba con `COREPACK_ENABLE_NETWORK=0 yarn --version` que arrancar Yarn no necesita red: si
  la necesitara, falla el build y no el pod.
- **`mrpack init` deja igual los `Dockerfile` propios de los workspaces Node** (`clases/init/dockerfile.ts`). En cada
  etapa que usa Yarn sustituye `corepack prepare yarn@latest --activate` (o lo añade, si no había corepack) por
  `npm install -g corepack && corepack enable` y pone `corepack install` detrás del último `COPY` del `package.json`
  raíz; en la última etapa añade también `COREPACK_HOME` y la comprobación sin red. Una etapa que habilita corepack
  de otra forma, o que no copia el `package.json` raíz, no se toca y sale un aviso en rojo. Probado en seco sobre
  los 8 `Dockerfile` propios de svc-alertas, svc-localizacion, svc-newsletter, svc-weather y web-widget: los
  parchea todos sin avisos, y una segunda pasada no cambia nada.
- **El envío reconoce la cabecera de autoría de un fichero con saltos CRLF.** El patrón solo admitía `\n`, así que a un
  `.ts` con CRLF no le quitaba la cabecera vieja y le ponía la nueva encima (le pasó a `@mr/core-i18n` 2026.11.7+1,
  enviado desde bixloader), y la versión «Anterior» salía con un `\r` pegado. Ahora se admite `\r\n`, y la cabecera
  nueva se escribe con el mismo salto de línea que el resto del fichero. La lógica sale de `paquete/file.ts` a
  `paquete/autoria.ts` (`stripAutoria` se sigue importando desde `file.ts`).
- **Un update de framework ya no pisa los cambios locales del `package.json` del paquete.** Se mezclaba a tres bandas
  como cualquier fichero, pero justo después `actualizarVersion()` (`paquete/root.ts`) lo sobrescribía con el
  remoto: así se perdió el script `test` de `@mr/cli` al traer la 2026.11.9+1. Ahora se conserva la mezcla con la
  `version` de la nueva (`paquete/package-json.ts`); si la mezcla tiene conflictos se queda el remoto, como antes,
  para no dejar un `package.json` roto, y el conflicto sale en el log del update.

### Added

- **Pruebas en `@mr/cli`**: `yarn workspace @mr/cli test` (`node:test`, `tsconfig.spec.json`, `spec/`), con las del
  parche de los `Dockerfile` en `spec/init/dockerfile.spec.ts`. Una de ellas comprueba que los `Dockerfile` de
  `deployment/std` ya tienen la forma que deja el parche, para que no se separen. También las del bloque de autoría
  con LF y CRLF (`spec/paquete/autoria.spec.ts`) y las del `package.json` tras un update
  (`spec/paquete/package-json.spec.ts`).

---

## 2026.11.2 12:56 — [Jose]

### Fixed

- **Sin el aviso `warning: redirecting to …` al clonar el kustomize.** No había ninguna redirección: git avisa siempre
  que la URL lleva credenciales. `clone.sh` pasa ahora el token en una cabecera `Authorization`
  (`http.https://github.com/.extraheader`), y así tampoco queda guardado en `kustomizar/.git/config`. La rama
  `develop` se clona directamente con `--branch` en vez de con un `fetch` y un `checkout` aparte.

---

## 2026.11.2 12:19 — [Jose]

### Changed

- **El clonado del kustomize admite PAT fine-grained.** `deployment/std/clone.sh` pasa el token como contraseña
  (`x-access-token:<token>`), que vale para PAT clásicos y fine-grained, y le quita espacios y saltos de línea.

### Added

- **Token de GitHub de otra organización.** Un PAT fine-grained solo vale para una organización, así que cuando el
  kustomize es de otra, `clone.sh` lee su token del secreto `alpred-lectura` del proyecto de GCP indicado en la
  sustitución `_K8S_GITHUB_PROYECTO`. Va por trigger, sin etiqueta de proyecto, porque en un mismo proyecto conviven
  despliegues con su propio kustomize y con el de otra organización. El paso «Clonar Repositorios» pasa a la imagen
  `gcr.io/cloud-builders/gcloud` para poder leerlo.

---

## 2026.10.29 08:45 — [Jose]

### Changed

- **Yarn se prepara con corepack en las imágenes Node del despliegue.** Desde Node 25 la imagen `node:lts-alpine` no trae
  ni `yarn` ni `corepack`, y el paso «Instalar Dependencias» y los `docker run` de `compilar.sh` y `auto-doc.sh` fallaban.
  Ahora instalan corepack con npm y lo habilitan antes de llamar a Yarn, y lo mismo hacen las dos etapas de
  `deployment/std/Dockerfile` y `Dockerfile-next`.
- **`mrpack init` parchea los `Dockerfile` propios de los workspaces Node** para que preparen Yarn igual que los de
  `deployment/std` (`clases/init/dockerfile.ts`). Cada etapa que usa Yarn y no tiene la instrucción la recibe tras
  `RUN apk add --no-cache tzdata`, o tras su primer `WORKDIR`, o tras el `FROM`. Un `RUN corepack enable…` sin el
  `npm install -g corepack` delante se sustituye en su sitio. Las etapas que no usan Yarn no se tocan.

---

## 2026.10.19 13:26 — [Alex]

### Added

- **`mrpack pubsub`: la topología de Pub/Sub local, desde la línea de comandos.** Cada workspace declara en su
  `mrpack.pubsub.ts` los topics que publica y las suscripciones que consume; el módulo nuevo las junta y las da de alta en el
  emulador (docker `pubsub` de mrenv). `-u/--up` da de alta (crea lo que falta, corrige el push y recrea lo que difiere),
  `-s/--status` compara con el emulador y, para cada suscripción push, comprueba a qué modo responde el servicio
  (`GET /admin/pubsub/`), `-r/--reset` purga las suscripciones declaradas y `-l/--limpiar` borra lo que este repo dio de alta y
  ya no declara. Nunca arranca el docker: si no responde, lo dice y sale con error. Un repo sin declaraciones lo dice y termina
  sin error y sin comprobar el emulador. La lógica vive en `clases/pubsub.ts`; el motor, en `@mr/core-dev/pubsub/*`.
- **`mrpack devel -p/--pubsub`: ejecutar contra el emulador.** Antes de lanzar ningún servicio da de alta la topología y
  lanza cada uno con `PUBSUB_EMULATOR_HOST` y `PUBSUB_PROJECT_ID` en el entorno de su proceso de ejecución (no en el de los
  compiladores). Después la vigila cada 15 s: repone lo que falte (un emulador reiniciado arranca vacío), recarga los
  `mrpack.pubsub.ts` si cambian y avisa una vez de lo que difiere sin tocarlo, porque recrear una suscripción quitaría los
  mensajes en vuelo a los servicios. También repone antes de reiniciar un servicio caído o un cronjob. **Falla hacia el lado
  seguro**: sin declaraciones, con el emulador caído o con una declaración inválida no se lanza ningún servicio, para que
  nunca se ejecute contra Google Cloud sin avisar.
- **`mrpack devel --solo=<ws>[,<ws>]`**: ejecuta únicamente esos workspaces, sin mirar el flag `ejecutar` de
  `config.workspaces.json` y respetando lo demás (`-e`, runtime, `enabled`, `devel.enabled`). Un nombre que no sea un
  workspace ejecutable falla con la lista de los disponibles, sin lanzar nada.
- **`mrpack init` genera las acciones del IDE de Pub/Sub y el script `devel-pubsub`, solo en un monorepo con algún
  `mrpack.pubsub.ts`.** Por cada servicio cuya clausura de dependencias de workspace (`workspace:`) contiene una declaración,
  `.run/{type}-{service}.pubsub.run.xml` (`ejecutar + pubsub => {type} => {service}`: `devel -e -p --solo={service}`); en la
  raíz, `develop => Ejecutar + PubSub`, `develop => Compilar + Ejecutar + PubSub`, `cli => PubSub estado` y `cli => PubSub reset`
  (`.run/mrpack-pubsub-*.run.xml`); y el script raíz `devel-pubsub` (`yarn mrpack devel -e -p`). Si un repo se queda sin
  declaraciones, `init` los borra; un repo que nunca las tuvo no recibe nada.
- `Service` gana `IService.solo`, `setEntorno()` (variables que se suman al entorno del proceso de ejecución),
  `setAntesDeReiniciar()` (se espera antes de cada reinicio automático; si falla se registra y se reinicia igual) y
  `esEjecutable()`. Nueva etiqueta de log `Log.label_pubsub` (`PUBSUB`).

### Changed

- `mrpack init` conserva el bloque `pubsub` (`host`, `proyecto`, `pushHost`) de `config.workspaces.json` al regenerarlo; `IConfigServices`
  lo declara. El módulo `config` ya lo conservaba porque modifica el fichero leído en vez de reconstruirlo.
- `init/workspace-deps.ts` exporta `workspacesDelMonorepo()` (y `IWorkspaceLocal`), que ahora usa también `init/run.ts`.

### Fixed

- `mrpack pubsub -s`: el puerto con el que se comprueba una suscripción push sale de `puertoPush()` (`@mr/core-dev/pubsub/declaracion`,
  el mismo cálculo que `endpointPush`) y no de `new URL(push.base).port`, que es `""` si se escribió el puerto por defecto del
  protocolo (`http://localhost:80`).

---

## 2026.10.19 11:05 — [Jose]

### Fixed

- **La label `cloud-run` del proyecto es una región, no una zona.** Se buscaba su valor en la label
  `zona` de los clusters, y con `cloud-run=europe-west1` no casaba ninguno, así que la lambda acababa en
  la región del criterio de siempre (`europe-southwest1` en un entorno sin cluster en `europe-west1`).
  Ahora fija la región aunque el entorno no tenga cluster en ella; la zona es la del cluster de esa
  región, o si no hay, la del criterio de siempre.

## 2026.10.19 10:56 — [Jose]

### Added

- **La label `cloud-run` del proyecto de GCP elige dónde se despliegan las lambdas con `alone`.** Nombra
  una zona, y `kustomizar.sh` despliega en la región del cluster del entorno con esa label `zona`, antes
  que el criterio de siempre (`europe-west1` o el primer cluster). Si el entorno no tiene ningún cluster
  en esa zona, lo avisa y sigue el criterio de siempre. Sin `alone` no se usa.

## 2026.10.19 10:49 — [Jose]

### Fixed

- **Las lambdas sin `alone` se despliegan una vez por región, no una vez por cluster.** Con dos
  clusters del entorno en la misma región, `kustomizar.sh` desplegaba esa región dos veces y `ZONA`
  recibía las dos zonas a la vez, lo que rompía el nombre, el trigger de Scheduler y la variable `ZONA`.
  Ahora, si una región tiene varios clusters, vale la zona del primero, como en `alone`. Un cluster sin
  la label `zona` hace fallar el despliegue con un mensaje, en vez de desplegar con zona `null`.

## 2026.10.19 09:40 — [Jose]

### Added

- **Labels `dpto` y `producto` en los despliegues `lambda`.** `kustomizar.sh` las pone en el servicio o
  job y en su plantilla: la de `deploy.lambda.labels` y, si falta, la homónima del proyecto de GCP; si no
  está en ninguno de los dos, no se pone. Un valor con un formato que Cloud Run no admite hace fallar el
  despliegue con un mensaje.
- **`ManifestWorkspaceDeploymentLambdaLoader.check()` conserva `deploy.lambda.labels`** (`dpto` y
  `producto`, si son cadenas no vacías). Sin esto, `mrpack` lo borraría del `mrpack.json` al normalizarlo.

## 2026.10.2 08:45 — [Jose]

### Fixed

- **`deploy.lambda.authentication` se borraba del `mrpack.json`** al cargar el manifest:
  `ManifestWorkspaceDeploymentLambdaLoader.check()` reconstruía `deploy.lambda` solo con `ingress`, `vpc` y
  `egress`, y `load()` reescribe el fichero cuando la normalización lo cambia. Cualquier comando de `mrpack`
  —también el paso Compilar de Cloud Build— lo quitaba antes de que `kustomizar.sh` lo leyera, y el
  servicio seguía exigiendo autenticación. Ahora se conserva si es booleano.

## 2026.10.1 14:16 — [Jose]

### Added

- **`kustomizar.sh` añade `run.googleapis.com/invoker-iam-disabled: "true"` a los servicios `lambda` con
  `deploy.lambda.authentication: false`**, que es el «Allow public access» de la consola de Cloud Run.
  Sin el campo, o con `true`, la anotación no se pone y el servicio sigue exigiendo autenticación. No
  aplica a jobs.

## 2026.10.1 13:29 — [Jose]

### Added

- **`deploy.kustomize[].dir` y `.name` admiten `${ENTORNO}` y `${ZONA}` en los despliegues `lambda`**,
  que `kustomizar.sh` resuelve en cada zona de destino. Sirve para desplegar desde un mismo workspace
  varios servicios o jobs de Cloud Run con distinto nombre. Afecta al nombre del servicio o job, al
  del trigger de Cloud Scheduler y a la URI `:run` que llama. Cualquier otro `${...}` que quede sin
  resolver hace fallar el despliegue con un mensaje.

## 2026.10.1 13:08 — [Jose]

### Fixed

- **Las plantillas de Cloud Run (`cloud-run-service.yml` y `cloud-run-job.yml`) apuntan a la imagen
  que sube `contenedor.sh`**: `deploy.imagen.<entorno>.registro`, `.paquete` y `.nombre`, mediante
  los nuevos placeholders `${REGISTRO}`, `${PAQUETE}` y `${NOMBRE}`, con los mismos valores por defecto
  (`europe-west1-docker.pkg.dev`, `services` y el nombre del workspace). Antes la imagen era
  `europe-west1-docker.pkg.dev/<proyecto>/<kustomize.dir>/<kustomize.name>`, así que cualquier
  diferencia con `imagen` dejaba a Cloud Run buscando una imagen que no existía. El nombre del
  servicio o job sigue siendo `<kustomize.dir>-<kustomize.name>`.
- **`kustomizar.sh` lee `deploy.imagen` en una sola función, `imagenSubida`**, que comparten Cloud Run
  y GKE.
- **El despliegue `k8s` (`updateImagen` en `kustomizar.sh`, overlays `entornos/` y `clientes/`)
  apunta a la imagen que sube `contenedor.sh`**: `deploy.imagen.<entorno>.registro`, `.paquete` y
  `.nombre`, con los mismos valores por defecto. Antes montaba
  `europe-west1-docker.pkg.dev/<proyecto>/<kustomize.dir>/<workspace>` sin leer `deploy.imagen`, así que
  cualquier valor distinto en `imagen` dejaba al cluster buscando una imagen que no existía. El nombre
  con el que los manifiestos del repo de kustomize referencian la imagen no cambia: se reescribe con
  `kustomize edit set image <nombre>=<imagen>:<versión>`. El overlay `_all/` sigue en manos de
  `kustomizar/build.sh`, en el repo de kustomize.

## 2026.9.30 15:02 — [Jose]

### Added

- **`labels.sh` deja en `namespaces_all_<zona>.json` un array JSON con todos los namespaces** de cada
  cluster del entorno, sea o no de clientes y tengan o no la etiqueta `mrpress`. Para eso pide
  credenciales de todos los clusters del entorno, no solo de los de `clientes=true`.
  `namespaces_<zona>.txt` sigue igual: solo en los clusters de clientes, con los namespaces de
  `mrpress=true` separados por comas. `kubectl get namespaces` se llama una sola vez por cluster para
  sacar los dos ficheros.
- **`kustomizar.sh` descarta los recursos de lo que genera `kustomizar/build.sh` cuyo namespace no
  existe en el cluster** (`filtrarNamespaces`), contra `namespaces_all_<zona>.json`. No es un error:
  avisa de qué namespaces se han descartado y despliega el resto. Los recursos sin namespace se quedan.
  Solo falla si no hay listado de namespaces para esa zona.

## 2026.9.29 13:50 — [Jose]

### Changed

- **`cache_get.sh` y `cache_set.sh` toman el bucket de la caché de dependencias de `_K8S_CACHE`** si el
  trigger de Cloud Build define esa sustitución (llega como variable de entorno por
  `automapSubstitutions`). Si no está o está vacía, se sigue leyendo la etiqueta `k8s-cache` de
  `labels.json`, como hasta ahora.
- **`clone.sh` toma la organización de GitHub del repo de kustomize de `_K8S_GITHUB`** con el mismo
  criterio: si el trigger no la define o está vacía, sale de la etiqueta `k8s-github` de `labels.json`.
- **`build.yaml` declara `_K8S_CACHE` y `_K8S_GITHUB`** en `options.env` y les da un valor vacío por
  defecto en `substitutions:`, así que un trigger que no las define no falla por sustitución sin definir.
- **`labels.sh` filtra los clusters por `_CLUSTER`** (`resourceLabels.entorno=…`) si el trigger la define;
  si no, por `_ENTORNO`, como hasta ahora. Está declarada en `build.yaml` igual que las dos anteriores.

## 2026.9.29 08:15 — [David]

### Changed

- **`deploy.buckets` se valida al cargar el manifest**: cada valor debe ser un nombre, una lista de nombres o
  `{buckets, basePath?}` (las listas no pueden estar vacías); cualquier otra forma lanza un error. Además,
  los errores de validación de un `mrpack.json` indican ahora la ruta del fichero (`ManifestLoader.checkFile`).

## 2026.9.28 14:27 — [Jose]

### Fixed

- **`mrpack` recompila `mrlang` en cuanto se actualiza el framework**, sin tener que hacerlo a mano. Antes
  `checkMrlang()` solo comparaba `bin/hash.md5` con el md5 del `bin/min/` local, y un repo que ya tenía
  `mrlang` compilado los tenía iguales. Por eso un envío que cambiaba el generador sin tocar `bin/` dejaba
  cada repo ejecutando el anterior. Ahora `herramientaDesactualizada()` mira además `bin/versiones`, un
  sello local con el `version` de `@mr/core-i18n` y de los workspace `@mr/*` que van dentro del bundle
  (`getHerramientaVersiones()`). Cada envío con cambios sube ese `version`, y el sello no se versiona ni se
  envía, así que vale igual tras `mrpack framework` que tras un `git pull`. La primera vez recompila una
  vez para sembrarlo.
- **`recompilarHerramienta()` ya no anota los sellos si la compilación falla.** `Comando()` no rechaza
  cuando el proceso sale con error, así que antes se anotaba el hash del bundle viejo como si fuera el
  bueno. Ahora lo avisa y no escribe nada, y el siguiente arranque lo vuelve a intentar.

## 2026.9.23 11:15 — [Jose]

### Added

- **`mrpack init` pone `workspace:*` en las `devDependencies` entre workspaces del mismo monorepo**
  (`init/workspace-deps.ts → checkWorkspaceDeps()`). Con `"*"`, Yarn resuelve el paquete local solo
  mientras el nombre y la versión casen; si dejan de hacerlo lo busca en npm, y un paquete público con el
  nombre de uno nuestro entraría sin que nadie lo pidiera. Recorre todos los workspaces de la raíz, no
  solo los servicios: había 1 caso aquí, 46 en `svc-ads` y 78 en `svc-localizacion`, casi todos en
  `packages/` y `cronjobs/`. Si cambia algo, `init()` reinstala.

## 2026.9.23 09:05 — [Jose]

### Added

- **`mrpack init` deja la raíz preparada para `yarn lint`** (`init/lint.ts → checkLint()`). Fija las
  `devDependencies` de la raíz a `eslint` y `@mr/core-lint` —la versión de `eslint` la pone
  `@mr/core/lint/package.json`, que es el único sitio donde se cambia—, añade los scripts `lint` y
  `lint:fix` y escribe un `eslint.config.mjs` de una línea que reexporta `@mr/core-lint/config`.
- **`@mr/core/lint` entra en la lista de frameworks que `checkCliente()` añade si faltan**, junto a
  `dev`, `i18n` y `network`: así llega a todos los monorepos con el primer `update`.

### Changed

- **Código adaptado a `yarn lint`** (`@mr/core-lint`), sin cambios de comportamiento: `import type` en los
  imports que solo traen tipos, llaves en todos los `if`/`else`/`for`/`while`, bloques de imports en su orden
  y separados por una línea en blanco, fuera las dobles líneas en blanco, `Tipo[]` en vez de `Array<Tipo>` y
  sin `/* STATIC */` en las clases que no tienen estáticos. Casi todo con el autofix; el orden de imports,
  con un codemod que solo movía líneas enteras.
- Variables en `snake_case` renombradas a `camelCase` en `deploy.ts`, `devel.ts` y `update.ts`.
- **Las `devDependencies` de la raíz ya no se borran enteras: se fijan.** Era lo que hacía `initBase()`,
  y habría borrado `eslint` en cada `init`. Sigue sin haber sitio para ninguna otra.
- **`initBase()` reinstala cuando esas `devDependencies` cambian**; antes solo reinstalaba si faltaba el
  campo `bin`. Sin eso el `yarn.lock` no tendría `eslint` y `yarn lint` no arrancaría.

> **Un `init` con un `mrpack` compilado anterior a este cambio borra las `devDependencies` de la raíz**
> —es lo que hacía— y con ellas `eslint`. Pasó al probarlo con el `bin/min/` sin recompilar. Se
> arregla solo: el `update` recompila el cliente antes del `init`.

## 2026.9.22 13:34 — [Jose]

### Removed

- **Fuera la caché de compilación de webpack: en Cloud Build valía cuatro segundos.** Se revierte lo
  añadido hoy a las 10:18 y corregido a las 12:47 — `deployment/std/cache_next_get.sh`, el paso
  `Descargar Cache Compilacion` de `build.yaml` y el bloque correspondiente de
  `deployment/std/cache_set.sh`.

  Medido en local sobre `status-frontend` daba un 43% (42 sg en frío contra 24 en caliente). En
  Cloud Build, sobre un commit que no cambiaba nada —acierto total de caché, el mejor caso posible—,
  el paso `Compilar` pasó de 1:45 a 1:41. La descarga funcionaba y era barata (9 sg, en un paso
  paralelo al install), así que el problema no era el transporte: CI tarda más del doble que un
  portátil teniendo cuatro veces más cores, de modo que lo que domina ahí no son las
  transformaciones de módulos, que es lo único que la caché ahorra.

  Se conserva en el README, como sección «Caché de compilación de webpack, y por qué no se quedó»,
  todo lo que se midió: las dos columnas de tiempos, que la caché son ~890 MB en trece ficheros
  `.pack`, y que webpack reescribe todos los `.pack` en cada build aunque no cambie una línea (siete
  checksums distintos entre dos compilaciones idénticas, más packs nuevos), que es la razón por la
  que un `rsync` no ahorraría nada si alguien lo reintenta.

  **Se mantiene** el arreglo de las 12:20, independiente de todo esto: un fallo de GCS al subir la
  caché de dependencias ya no tumba un despliegue que había salido bien.

---

## 2026.9.22 12:47 — [Jose]

### Fixed

- **La caché de compilación no llegaba a sembrarse nunca.** La entrada de las 10:18 solo subía
  `.next/cache` cuando el workspace tenía `nuevo.txt`. El bucket empieza vacío, así que si el
  frontend no cambiaba justo en el build siguiente al despliegue, no se subía nada; y como entonces
  tampoco había nada que bajar, el build siguiente compilaba en frío y volvía a no subir. El estado
  se perpetuaba solo, y en el log se veía como «Sin cambios en la caché de compilación» en un build
  que acababa de compilar en frío.

  Ahora se sube si hay `nuevo.txt` **o** si el bucket todavía no tiene nada. La comprobación va por
  bucket y no por workspace, porque con varios destinos uno puede tener la caché y otro no; si el
  `gcloud storage ls` falla por cualquier otro motivo se sube igualmente, que es el lado seguro por
  el que equivocarse.

  Queda medido y escrito por qué no basta con quitar la guarda y dejar que `rsync` decida: webpack
  reescribe **todos** los `.pack` en cada build aunque no cambie una línea —los siete ficheros con
  checksum distinto entre dos compilaciones de las mismas fuentes, y dos packs nuevos de propina—,
  así que subir siempre cuesta los ~890 MB íntegros.

---

## 2026.9.22 12:20 — [Jose]

### Fixed

- **Un fallo al subir la caché de dependencias tumbaba el despliegue entero.** En
  `deployment/std/cache_set.sh`, la línea que sube `.yarn/cache` no llevaba guarda, así que un error
  transitorio de GCS devolvía 1 y, con `set -e`, se llevaba por delante el build. El paso corre en
  paralelo a `Generar Contenedor` y no lo espera nadie: cuando llega, la imagen ya está construida y
  subida, de modo que no poder escribir en el bucket convertía un despliegue bueno en uno fallido.

  Había una segunda forma de morir en el mismo bloque: si `.yarn/cache` no existía, el propio
  `[ -d ]` de la segunda línea devolvía 1 y pasaba exactamente lo mismo.

  Ahora el directorio se comprueba una vez al entrar y cada llamada a `gcloud` degrada con un
  mensaje. Los fallos se siguen viendo en el log, que es lo que hace falta; lo que no hacen es parar
  nada. Es el mismo criterio que el `ignore-error=true` de la caché de capas en `contenedor.sh` y
  que el que ya trae la caché de compilación.

  De paso se separa el mensaje «No hay caché», que saltaba tanto si faltaba el directorio como si
  fallaba el borrado, en dos distintos.

---

## 2026.9.22 10:18 — [Jose]

### Added

- **La caché de compilación de webpack sobrevive entre despliegues.** El paso `Compilar` es, al 87%,
  un solo `next build`: en una medición real de `svc-status` los tres servicios de esbuild acabaron
  en seis segundos entre los tres, y el frontend Next tardó 91. Hasta ahora el pipeline solo
  persistía `.yarn/cache`, así que ese `next build` arrancaba en frío en todos los builds.

  Medido sobre `status-frontend` con el comando exacto de mrpack (`next build --webpack`,
  `ZONA=production`): **42 sg en frío contra 24 sg en caliente**, un 43% menos. Es una cota
  superior — la prueba partía de una caché generada con las mismas fuentes, y en CI el código ha
  cambiado.

  Nuevo `deployment/std/cache_next_get.sh` y nuevo paso `Descargar Cache Compilacion` en
  `build.yaml`. La subida va dentro de `cache_set.sh`, que ya existía.

### Changed

- **`deployment/std/build.yaml`: la bajada de la caché de compilación va en un paso aparte.** Son
  ~890 MB y la caché de Yarn la necesita `Instalar Dependencias`, pero esta solo la necesita
  `Compilar`. Separadas, la descarga grande se solapa con el install (7 sg + 17 sg de cobertura) en
  lugar de sumarse a la ruta crítica. `Compilar` pasa a esperar también a `Descargar Cache
  Compilacion`.

- **`deployment/std/cache_set.sh`: la caché de compilación sube con `rsync`**, no con el `rm -r` +
  `cp -r` de la caché de Yarn, y solo cuando el workspace tiene `nuevo.txt` —el mismo criterio con
  el que `contenedor.sh` decide si toca generar imagen—. Antes de subir se borran los
  `index.pack.old`, ~265 MB de copias que webpack regenera solo.

- **`deployment/README.md`: nueva sección «Caché de compilación de webpack»** con las mediciones, el
  esquema de rutas en GCS, por qué la clave lleva `TRIGGER_NAME` (las cachés de test y producción no
  son intercambiables: `ZONA` y `.env.local` difieren) y por qué esto **no** contradice el
  `**/.next/cache` de los `.dockerignore`, que son sitios distintos con propósitos opuestos.

### Fixed

- **`CODEMAP.md` describía un mecanismo que ya no existe.** Seguía diciendo que «`.yarn/cache` se
  monta desde el contexto para no salir a npm», que es justo lo que se revirtió el 2026-09-22 por
  generar contenedores que arrancaban rotos. Ahora dice lo contrario y explica por qué.

---

## 2026.9.22 09:02 — [Jose]

### Added

- **`deployment/README.md`: sección «Arquitecturas, y por qué `linux/arm64` sale carísimo».** El
  pool de Cloud Build no tiene worker arm64 —lo dice la cabecera del builder en cada build—, así que
  esa rama se construye emulada con QEMU. Medido en `status-frontend`: el `yarn workspaces focus`
  tarda 18,4 s en amd64 y 232,9 s en arm64, y se come casi todo el paso `Generar Contenedor`.

  Queda escrito también que `bufferutil` no compila bajo emulación y que, por ser
  `optionalDependency`, la imagen arm64 salía degradada sin que nada fallara; y que `deploy.arch`
  mueve dos cosas a la vez, porque `kustomizar.sh` se lo pasa a `kustomizar/build.sh` y con
  `linux/arm64` en la lista aparecen una tolerancia y una `nodeAffinity` hacia arm64.

---

## 2026.9.22 08:36 — [Jose]

### Fixed

- **El contenedor volvía a arrancar roto: `.yarn/cache` no se puede montar dentro de la imagen.**
  La entrada anterior montaba la caché de Yarn del monorepo con `--mount=type=bind` para ahorrarse
  la descarga de npm. El contenedor se generaba mucho más rápido y luego moría al arrancar:

  ```
  Error: Required package missing from disk.
  Missing package: source-map-support@npm:0.5.21
  Expected package location: /usr/src/app/.yarn/cache/source-map-support-npm-0.5.21-…zip/…
  ```

  Con `enableGlobalCache: false`, que es lo que hay en el `.yarnrc.yml`, `.yarn/cache` **no es una
  caché de descarga: es el almacén de paquetes en tiempo de ejecución.** PnP lee cada paquete de su
  `.zip` de ahí dentro, y lo que lo mete en la imagen es el `COPY --from=build /usr/src/app/.yarn`
  de la stage `app`. Un montaje deja los zips fuera del sistema de ficheros de la capa y se descarta
  al acabar el `RUN`, así que la imagen salía con un `.pnp.cjs` apuntando a ficheros que no existen.

  Vuelve el `RUN yarn workspaces focus --production ${WS}` de siempre, con un comentario largo en
  los dos Dockerfiles para que no se vuelva a intentar. Lo que se pierde es solo la descarga de npm
  en el caso frío: de saltársela ya se encarga la caché de capas del registro, que reutiliza la capa
  entera —zips incluidos— mientras no cambien `yarn.lock` ni el `package.json` del workspace.

### Changed

- **`.yarn/cache` sale del contexto de build.** Ya no la necesita nadie: la stage `build` se
  descarga su propio subconjunto de producción. Son ~300 MB menos que mandar al builder, que
  compensan de sobra la descarga que vuelve.

---

## 2026.9.21 17:38 — [Jose]

### Changed

- **`Generar Contenedor`: deja de reinstalar en cada despliegue las dependencias que el pipeline
  ya tiene descargadas.** Era el paso más lento del build y lo era por construcción: la stage
  `build` de los dos Dockerfiles genéricos ejecutaba `yarn workspaces focus --production` sin
  acceso a `.yarn/cache`, así que bajaba de npm el árbol de producción entero, desde cero, dentro
  del contenedor y una vez por servicio. Cuatro cambios que se apoyan entre sí:

  - **La stage `build` ya no copia el workspace, solo su `package.json`.** Puede, porque todas las
    dependencias entre workspaces están en `devDependencies` y `focus --production` las ignora —de
    hecho sus directorios nunca se copiaron—. Antes, cualquier cambio de código invalidaba la capa
    del install, y en un servicio Next.js se arrastraba además el `.next` entero a una stage que lo
    tira a la basura.

    Por lo mismo, la stage `build` deja de declarar `DD_GIT_REPOSITORY_URL` y `DD_GIT_COMMIT_SHA`:
    el SHA cambia en cada commit y un `ARG` declarado ahí entra en la clave de caché de lo que
    venga detrás. Los sigue declarando la stage `app`, que es la única que los usa.

  - **Caché de capas en el registro**, bajo el tag `buildcache_<ENTORNO>` de la propia imagen. El
    builder se crea vacío en cada ejecución, así que sin esto no había nada que reutilizar entre
    despliegues. Con `mode=max`, que no es opcional: la capa que interesa vive en una stage
    intermedia y el modo por defecto solo guarda las publicadas. Y con
    `image-manifest=true,oci-mediatypes=true`, que son requisito de Artifact Registry.

  - **`.yarn/cache` se monta desde el contexto** en lugar de copiarse, así que el install resuelve
    en local y no sale a la red. `cache_get.sh` ya la ha restaurado desde GCS al principio del
    pipeline. Cubre el caso frío —lockfile cambiado, caché del registro fallida— que la pieza
    anterior no cubre.

  - **`Dockerfile.dockerignore` y `Dockerfile-next.dockerignore`**, nuevos. El contexto que se
    mandaba al builder era el repositorio entero, con `.yarn/unplugged` (que la stage `build`
    regenera) y `.git` dentro. Van al lado de cada Dockerfile y no en la raíz del monorepo porque
    BuildKit los resuelve por Dockerfile: así llegan a todos los proyectos a la vez que el
    Dockerfile, sin que nadie tenga que regenerar nada. Un workspace con `Dockerfile` propio
    necesita el suyo.

- **`YARN_ENABLE_HARDENED_MODE=0` en la stage `build`.** El modo endurecido es
  `--check-resolutions --refresh-lockfile`, y revalida contra el registro que cada resolución del
  lockfile corresponde a su rango: una ronda de red por cada rango, repetida una vez por servicio.
  Esa comprobación ya la hace el paso `Instalar Dependencias`, sobre el mismo lockfile y con el
  `.yarnrc.yml` del repositorio, antes de que se construya ningún contenedor. Se desactiva por
  variable de entorno y no tocando el `.yarnrc.yml`, para que en el repositorio siga activa.

### Fixed

- **La caché de compilación de Next ya no viaja dentro de la imagen.** `**/.next/cache` la escribe
  `next build` y no la lee `next start`, pero se estaba copiando a la imagen, subiendo al registro
  y descargando en cada arranque de pod.

---

## 2026.9.9 09:50 — [Jose]

### Fixed

- **`kustomizar.sh`: los workspaces `alone` con target `lambda` ya no van forzados a
  `europe-west1`/`belgica`.** Ahora se busca la región de Bélgica en `entornos.json` y, si el
  entorno no tiene ningún cluster allí, se usa el primero del array — con su `.zone` y su
  `.resourceLabels.zona` reales, no una pareja escrita a mano.

  El caso que rompía era el entorno sin cluster en europe-west1: se generaba igualmente un
  `lambda-belgica.sh` apuntando a una zona que no existe. Y fallaba callando, porque
  `desplegar.sh` descubre los scripts con un `find lambda-*.sh` y ejecuta lo que encuentre.

  De paso desaparece la rama especial de `test`, que ya no hace falta. Mientras el cluster de test
  siga donde el código viejo daba por hecho —europe-west1—, la búsqueda devuelve exactamente el
  mismo par que antes iba escrito a mano (`europe-west1 test`). Y si se mueve de región, el
  fallback da la región buena en vez de la de siempre, que es justo lo que la rama fija no hacía.

  El criterio no es nuevo, es el que ya seguía el despliegue GKE: en `desplegar.sh` un workspace
  `alone` se manda solo al cluster de índice `0`. Lo único que se añade es la preferencia por
  Bélgica cuando está disponible.

  Si el entorno no tiene **ningún** cluster con label `zona`, el paso ahora aborta con un mensaje
  en lugar de emitir un despliegue hacia la nada.

---

## 2026.9.4 17:30 — [Jose]

### Removed

- **`src/mrpack/` se aplana en `src/`.** El nivel sobraba desde que `mrlang` se mudó: este `src/`
  tenía un solo CLI dentro. Deja los dos paquetes simétricos —`@mr/core-i18n` ya quedó así— y el
  `entry` del build en `main.ts`.

  Los imports internos siguen valiendo porque todo se movió junto. Los cinco que salían a
  `@mr/cli/manifest/` se recalcularon contra la ubicación nueva, no quitándoles un `..` a ojo.
  `src/mrpack/CODEMAP.md` pasa a `src/CODEMAP.md`, y con él las 53 referencias a la ruta vieja
  repartidas por catorce documentos. Bundle byte a byte idéntico.

- **Fuera el fallback de rspack.** `src/rspack.config.mjs`, el script `compile:rspack` y sus tres
  devDependencies —`@rspack/cli`, `@rspack/core` y `ts-checker-rspack-plugin`—, que existían solo
  para servirlo: nada más en el paquete las usaba.

  No lo invocaba nadie: ni CI, ni las configuraciones de `.run/`, ni ningún script. Y la prueba
  buena es otra: **llevaba roto desde que se separaron las dos CLI** —su entry apuntaba a
  `src/mrlang/main.ts`, que se había mudado— y no se enteró nadie hasta que salió al repasar las
  dependencias. Se arregló entonces, y ahora se retira; funcionaba, pero solo porque acababa de
  arreglarse.

- Con él se va `ts-checker-rspack-plugin` de la lista de externals de `@mr/core-cli/esbuild`, donde
  ya no pinta nada: ninguna de las dos CLI lo declara.

> **El rspack que sí se usa es otro y no se toca**: el de `@mr/core-dev` (`bundler/rspack/`, script
> raíz `g:rspack`), que es con el que se construyen los bundles de los servicios. Tiene sus propias
> `@rspack/*`.

### Changed

- **`src/esbuild.config.mjs` se queda en el enganche.** La compilación pasa a
  `@mr/core-cli/esbuild`, compartida con `mrlang`; aquí solo quedan el entry y el arranque del
  watch del otro CLI. Bundle byte a byte idéntico.

- **`bin/lib.js` desaparece**: el arranque pasa a `@mr/core-cli/arranque`, compartido con `mrlang`.
  Estaba duplicado desde que se separaron las dos CLI —lo dupliqué yo—, y este CODEMAP llegó a
  justificarlo diciendo que compartirlo «obligaría a publicar JS desde un paquete de TypeScript».
  Era falso: `@mr/core-cli` publica el fichero sin que entre en su compilación, porque su
  `tsconfig` no lleva `allowJs`. Corregido también ahí.

  `bin/mrpack.js` se queda en cinco líneas: fija `MRPACK_ROOT` y delega, pasando su propio
  `__dirname`.

### Added

- **`mrpack` mantiene al día el bundle de `mrlang`.** `checkMrlang()`
  (`clases/framework/cliente.ts`) compara `@mr/core/i18n/bin/hash.md5` con el md5 de su `bin/min/`
  y, si no cuadra, lanza su `compile` y vuelve a anotar el hash. Se comprueba en el arranque
  (`clases/init.ts::checkCliente`, que corren `devel`, `update` e `init`) y al terminar una tanda
  del gestor de frameworks.

  Es el mismo mecanismo de `recompilarCliente()`, con dos diferencias: **no reinicia** —`mrpack` no
  está ejecutando ese código— y **recompila también si falta el fichero de hash**, para sembrarlo
  la primera vez que el paquete llega a un monorepo. Si `@mr/core/i18n/` no está, no hace nada.

  Arregla una regresión de la separación de las dos CLI: `mrlang` seguía ejecutando el bundle
  anterior tras actualizar su paquete, porque su `bin/lib.js` solo compila cuando el bundle
  **falta**, no cuando está viejo.

- **`compile:watch` vuelve a construir los dos CLI.** Detecta si `@mr/core/i18n/` está en la raíz
  del monorepo y, si está, lanza `yarn workspace @mr/core-i18n run compile:watch` como proceso
  hijo con la salida heredada. Recupera lo que se perdió al separar `mrlang`: un solo comando para
  quien toca las herramientas.

  No reacopla los paquetes. No se importa la configuración del otro —cada CLI tiene sus externals,
  su entry y su tsconfig—, se lanza su script; y si `@mr/core-i18n` no está instalado, no pasa
  nada, que es el caso posible porque los dos se envían por separado.

  **Solo en `compile:watch`.** `compile` está en el camino caliente de `bin/lib.js`, que lo lanza
  cuando falta `bin/min/mrpack-run.js`: compilar allí un CLI que nadie ha pedido sería trabajo de
  más en el arranque.

Comprobado en los cuatro casos: con el paquete presente arranca los dos y `mrlang` reconstruye al
editar su fuente; `compile` a secas no lo toca; Ctrl+C cierra los dos sin dejar huérfanos; y con
`@mr/core-i18n` ausente el watch de `mrpack` arranca solo, sin mencionarlo.

> Dos avisos para quien vaya a probar esto a mano, que me costaron dos falsos negativos:
> un cambio que no altera el bundle —un comentario, o un `export` que esbuild elimina por
> tree-shaking— **no reescribe el fichero**, así que comparar el hash no sirve para saber si el
> watch reaccionó; hay que mirar el `[watch] build started` del log o tocar algo que llegue al
> bundle. Y matar el `yarn` que envuelve al watch **no mata el node** de debajo: deja el watcher
> huérfano.

---

## 2026.9.4 11:40 — [Jose]

### Removed

- **`mrlang` sale de este paquete.** Se muda a `@mr/core-i18n`, que es donde vive el resto de la
  internacionalización, y se lleva su `bin`, su `esbuild` y sus cinco comandos. `@mr/cli` pasa a
  exponer **un solo binario**, `mrpack`, y pierde la devDependencia a `@mr/core-i18n`, que existía
  únicamente porque `mrlang init` leía de allí la lista de idiomas.

- **Las utilidades compartidas salen a [`@mr/core-cli`](../core/cli/README.md)**, un workspace
  nuevo del que dependen las dos CLI:

  | Antes | Ahora |
  |-------|-------|
  | `src/utiles/fs.ts` | `@mr/core-cli/fs` |
  | `src/utiles/log.ts` | `@mr/core-cli/log` |
  | `src/mrpack/clases/colors.ts` | `@mr/core-cli/colors` |
  | `src/mrpack/utiles/colors.ts` | `@mr/core-cli/colors/base` |
  | `src/mrpack/modulo.ts` | `@mr/core-cli/modulo` |

  El directorio `src/utiles/` desaparece. Los 45 ficheros de `mrpack` que los usaban pasan a
  importarlos por nombre de paquete; esbuild los sigue **bundleando** —son workspace devDep, no
  `dependency`—, así que `bin/min/mrpack-run.js` no lleva ningún `require("@mr/core-cli")`.
  Comprobado sobre el bundle.

### Changed

- `src/mrpack/clases/init.ts` escribe ahora `@mr/core/i18n/bin/mrlang.js` como ruta del bin de
  `mrlang` en el `package.json` de los proyectos que inicializa, y `yarn workspace @mr/core-i18n`
  en el comentario de los scripts.
- **La única integración que queda entre las dos CLI es la que ya había**, y no es un import:
  `clases/workspace/i18n.ts::I18N` lanza la generación como proceso hijo durante `mrpack devel`,
  con `spawn("yarn", ["run", "i18n", "run", "generate", …])`. Va por el script del workspace
  `i18n` del proyecto, así que no ha hecho falta tocarla: `mrpack` nunca supo en qué paquete vive
  `mrlang`.
- `src/rspack.config.mjs` pierde su entry `mrlang`. El script `compile:rspack` —el fallback al
  bundler anterior— apuntaba a `src/mrlang/main.ts` y **quedó roto al separar las dos CLI**; se vio
  al repasar las dependencias, porque nadie lo ejecuta. Arreglado y comprobado: compila.
- **Las dependencias se repasaron enteras y no sobra ninguna.** Las diez `dependencies` se alcanzan
  desde `src/mrpack/main.ts`, y de las `devDependencies` se usan todas —las tres de rspack por el
  fallback, y `@types/js-yaml` y `@types/source-map-support` porque ninguno de esos dos paquetes
  trae tipos propios—. `@ungap/structured-clone` y `node-diff3` se alcanzan pero no se declaran, y
  está bien: esbuild los **inlinea** en el bundle, no quedan como `require`.
- `bin/lib.js` se queda con un solo módulo posible. Sigue recibiéndolo por parámetro, que es
  herencia de cuando había dos; `@mr/core-i18n` tiene su propia copia de este arranque, porque
  compartir 70 líneas de JS plano obligaría a publicar JS desde un paquete de TypeScript.

---

## 2026.9.4

### Added

- [Jose] `src/mrlang/clases-v2/modulo/translation/idiomas.ts` — **`avisosDeIdioma()`: avisa de las entradas a
  las que les falta un idioma que el resto del módulo sí tiene.** Es el fallo que no delata nadie:
  `mrlang generate` no se queja de un idioma ausente, el runtime cae al defecto, y la pantalla sale medio
  traducida. Compila, se despliega, y solo lo ve quien la use en ese idioma. Pasó de verdad — treinta cadenas
  nuevas escritas en tres idiomas cuando el proyecto tiene cuatro.

  **Se compara contra los idiomas que el propio módulo tiene, no contra una lista fija**, y eso es lo que lo
  hace usable: un `.json` no declara en qué idiomas está, así que el módulo se declara a sí mismo con la unión
  de lo que traen sus entradas. Un módulo escrito entero en dos idiomas no avisa de nada, porque eso es una
  decisión; lo que se detecta es la incoherencia dentro del módulo.

  Mismo canal que el aviso del contador y **sin cortar la generación**: traducir entrada a entrada es un
  estado legítimo mientras se está haciendo. Comprobado de tres maneras: silencio con el proyecto como está
  (1.078 entradas), aviso por entrada al quitar el catalán de dos de `page.user`, y silencio al quitárselo a
  **todas** las de `page.login` — que es la prueba que evita que el aviso sea un incordio.

## 2026.9.3

### Fixed

- [Jose] `src/mrlang/clases-v2/generate.ts` — **`mrlang generate` dejaba `i18n/.src` incompleto mientras
  generaba.** Lo borraba en bloque antes de empezar, así que durante todo lo que tardase, cualquiera que
  compilase en ese hueco —un `tsc`, el `next dev` de otra terminal, otra sesión de trabajo— se llevaba decenas
  de «Cannot find module» sobre ficheros que existían hace un segundo y volvían a existir al terminar. Pasó de
  verdad, y cuesta un rato entenderlo porque el error no señala a quien lo provocó.

  Ahora **genera encima y poda al final** (`limpiarHuerfanos()`): lo peor que puede ver quien lea a la vez es
  un fichero con el contenido anterior, que compila. El orden de escritura ya lo permitía sin saberlo —las
  claves de un idioma se escriben antes que su `index.ts`, así que un índice nunca apunta a un fichero que
  todavía no está—. `generateModule()` devuelve las rutas que escribe, y con eso `run()` sabe qué sobra.

  Verificado de las dos maneras que hacían falta: lo generado es **byte a byte lo mismo** que antes sobre los
  4.406 ficheros del proyecto, y **la poda poda** —lo que el borrado hacía gratis—: quitando una clave de un
  `.json` desaparece su fichero en los tres idiomas, y retirando un módulo entero desaparecen sus cuatro
  directorios.

### Added

- [Jose] `src/mrlang/clases-v2/modulo/translation/plural.ts` — **`avisosDePlural()`: avisa cuando el `counter`
  de un plural parece ser el parámetro equivocado.** Es el fallo que la validación existente no puede ver: un
  contador que existe, está entre los `params` y aun así no es el número con el que concuerda la frase. No
  falla nada —el runtime elige la forma por el número equivocado y sale «1 de 30 días» o «5 de 1 día» sin un
  solo error—, así que es justo el que llega a producción.

  La concordancia se lee en **lo que cambia** entre las dos formas: se recortan el prefijo y el sufijo comunes
  y se busca el hueco `{{param}}` más cercano a lo que queda en medio, con empate a la izquierda. **No avisa**
  con formas idénticas, con una diferencia que abarque varios huecos, o sin ningún hueco del que tirar: es una
  heurística sobre lenguaje natural, y un falso positivo cuesta más que un despiste sin detectar porque enseña
  a ignorar los avisos.

  **Va por un canal aparte y no corta la generación** (`ModuloJSON.avisos()` → `warning()` en `Generate.run()`,
  después de los errores). `validar()` comprueba datos que faltan y es un error; esto adivina intención y es un
  aviso. Medido sobre los módulos del proyecto: 1.048 entradas, 0 avisos; y dando la vuelta al `counter` de las
  ocho entradas con varios parámetros, las 15 combinaciones erróneas salen todas.

### Fixed

- [Jose] `src/mrpack/clases/paquete/directory.ts` — **el `tmp/` de un workspace de framework se empaquetaba
  y se enviaba.** Los únicos ignores incorporados eran `.DS_Store` y `node_modules`, y `addNuevos` mete
  cualquier otro fichero o directorio que no esté en `.mr-ignore`, sin filtro por extensión. Añadido `tmp`
  a la lista, por lo mismo que `node_modules`: es transitorio, está ignorado por git en todo el monorepo y
  ningún paquete puede depender de enviarlo —lo que hubiera dentro no sobreviviría a un clon limpio—.
- No había salido antes porque **ningún workspace de framework tenía `tmp/`**: los logs de `mrpack framework`
  van al `tmp/log` de la **raíz** del monorepo, no al del workspace. Apareció al compilar ahí las pruebas de
  `services-comun` (`tmp/spec`), que metían 33 ficheros de salida de compilación en el ZIP —de 266 en total—
  y los habrían repartido por los demás repos.
- Medido reproduciendo el recorrido de `update`/`addNuevos` sobre `framework/services-comun` con un fichero
  canario dentro de `tmp/`: antes entraban 266 ficheros, 33 de ellos bajo `tmp/`; después 233 y ninguno —232
  al quitar además el `.mr-ignore` redundante del punto siguiente—. El
  directorio `spec/` sí sigue viajando (6 ficheros), que es lo que se quiere: las pruebas acompañan al
  código compartido.
- [Jose] **Los `*.tsbuildinfo` pasan a ignorarse también de forma incorporada**, en vez de declararse paquete
  a paquete. Se resuelven contra lo que hay en disco y no por nombre fijo, así que cubren cualquier variante
  (`tsconfig.tsbuildinfo`, `tsconfig.<loquesea>.tsbuildinfo`).
- Declararlo a mano fallaba en silencio justo donde nadie se acordaba de crear el `.mr-ignore`:
  **`services-comun-status` y `@mr/core-workload` estaban enviando el suyo** —87 y 74 KB—, y en un paquete
  de 17 ficheros como `core-workload` eso era la mayor parte del ZIP. El primero se envió así hoy mismo.
- Borrados los cuatro `.mr-ignore` que solo existían para esto (`framework/services-comun`,
  `@mr/core/network`, `@mr/core/dev` y `@mr/cli/src`). Se conservan `@mr/cli/bin/.mr-ignore` y
  `@mr/core/dev/.claude/.mr-ignore`, que tienen contenido propio.
- Comprobado sobre los nueve paquetes de framework del repo: ninguno lleva ya `.tsbuildinfo` ni nada bajo
  `tmp/`. `services-comun-status` baja de 90 a 89 ficheros y `@mr/core-workload` de 17 a 16.

---

## 2026.9.2 (2)

### Fixed — `src/mrlang/clases-v2/`

- [Jose] **Un `set` con `params` no sustituía ninguno.** `modulo/translation/set.ts` emitía
  `new SingularValue<XParams>(value)` sin el array de parámetros —el que `map.ts` sí pasa—, así que
  `applyParams()` no tenía nada que sustituir y el `{{n}}` se pintaba literal. Es la misma forma de fallo que
  el de los plurales: el genérico decía que aceptaba los parámetros, compilaba, y no se veía hasta tenerlo en
  pantalla. Latente hasta ahora porque no hay ningún `set` en uso.
- **`LANG_REGEXPS` casaba cualquier código terminado en «pt».** `/^pt-PT|pt$/i` se lee como `(^pt-PT)|(pt$)`,
  porque la alternancia ata menos que el anclaje: `egypt` y `apt` daban positivo y `pt-BR` —que tiene su propia
  regla— dependía de llegar después. Anclada entera, `/^(pt-PT|pt)$/i`. Sin efecto con los idiomas de hoy
  (`es`, `en`, `fr`), que no casaban ni antes ni ahora.

- **La jerarquía de idiomas la aplicaban solo los literales.** `clases-v2/generate.ts` subía por la cadena de
  padres (`Lang.getByCode` → `.parent`) para un `literal`, pero para un `map` o un `set` hacía
  `valor[lang] ?? defecto` y se saltaba la herencia entera. Hoy coincidía —el defecto de estos módulos es
  inglés y la cadena de `es` acaba en inglés—, así que se habría visto el día que alguien añadiera un idioma
  con padre distinto del defecto: un `es-MX` caería a `es` en los literales y al inglés en el mapa de la misma
  pantalla, en la misma tarjeta. Los tres tipos comparten ahora `Generate.resolverValor()`.

### Changed — `src/mrlang/clases-v2/`

- [Jose] **Los tres emisores dejan de tener tres copias de lo mismo.** `modulo/translation/valor.ts` escribe
  **un valor** —`SingularValue` o `PluralValue`— con sus imports, sus líneas y el nombre de la variable que
  deja declarada, y `literal.ts`, `map.ts` y `set.ts` solo deciden en qué lo envuelven: un `Literal`, un
  `TranslationMap` o un `TranslationSet`.
- **Es la causa de los tres fallos de hoy, no un tercero más.** `set.ts` se dejó el array de `params` del
  `SingularValue`, `literal.ts` copió de su propia rama del singular una variable que en la del plural no
  existía, y la jerarquía de idiomas vivía dentro de un `case`. Los tres compilaban y los tres se veían solo
  en pantalla. Mientras el valor se escriba en un sitio, no pueden volver a discrepar en eso.
- El genérico de la firma y el array de nombres se emiten **juntos**, en la misma expresión: separarlos es
  exactamente lo que hacía el `set` —el tipo decía que aceptaba parámetros y el runtime no sustituía nada—.
- Salida verificada contra la anterior sobre los 2989 ficheros generados de los 26 módulos: **ninguna
  diferencia semántica**. Solo el orden de dos imports, una línea en blanco de menos y las claves de las
  formas de plural sin comillas en los `map` y los `set` (`one:` en vez de `"one":`), que es como ya las
  escribía `literal.ts`.

## 2026.9.2

### Added — `src/mrlang/clases-v2/`

- [Jose] **`counter`: un plural puede decir cuál de sus parámetros es el contador.** Es el número con el que se
  elige la forma, y con dos o más parámetros no se puede adivinar —en «{{n}} de {{total}}» manda `n`, y en
  «{{total}} en {{n}} días» manda el segundo—. Nuevo campo opcional de `JSONItem`, emitido como cuarto argumento
  de `PluralValue` **solo cuando la entrada lo declara**: con un único parámetro el runtime lo deduce igual, así
  que los ficheros generados de los módulos que ya existían salen byte a byte iguales y no hay que reescribir
  ningún `.json`.
- **`mrlang generate` valida los plurales y se niega a generar si algo no cuadra**, diciendo módulo, entrada y
  qué le pasa: un plural sin `params`, uno con varios y sin `counter`, o un `counter` que no está entre los
  `params` —el error de dedo que antes habría vuelto a fallar en silencio—. La comprobación vive en
  `modulo/translation/plural.ts` y la expone `ModuloJSON.validar()`.

### Fixed — `src/mrlang/clases-v2/`

- **La validación corre antes de borrar el `.src`.** `Generate.run()` empezaba por vaciarlo, así que un `.json`
  mal escrito dejaba el workspace sin nada generado. Ahora carga, valida y solo entonces borra y genera.
- **Un plural sin `params` generaba un fichero que no compilaba.** La rama sin parámetros de
  `modulo/translation/literal.ts` emitía `new Literal(singularValue)` —una variable de la rama del singular,
  copiada— y un `export default literal.render` sin invocar. El error salía en el sitio equivocado y no decía
  nada del contador que faltaba; ahora lo rechaza la validación, y la rama emite código correcto.

## 2026.8.26

### Removed — `src/mrpack/clases/init/dependencias.ts`

- [Jose] **`hexoid` deja de inyectarse y se retira de donde esté.** Entró en la lista porque la exigía
  `formidable`, y desde su 3.5 ya no: usa `@paralleldrive/cuid2`. Nunca fue un paquete que importase el
  código de ningún servicio, así que sin ese motivo no queda ninguno.
- No basta con dejar de inyectarla: los workspaces que ya la declaran la conservarían para siempre. Por eso
  se borra activamente, con el mismo patrón que se usó para `@google-cloud/trace-agent` y las de
  OpenTelemetry cuando las sustituyó `dd-trace`. El borrado va **fuera** del bloque de `deploy.type:
  "service"` a propósito: un cronjob no la recibe hoy, pero puede arrastrarla de cuando ese bloque sí se le
  aplicaba.
- Por qué importa y no es cosmético: el bundler hace `external: Object.keys(dependencies)`
  (`@mr/core/dev/bundler/esbuild/esbuild.config.mjs`), así que la lista de `dependencies` de un workspace
  **es** su lista de externals. Cada entrada de más es un paquete que la imagen desplegada instala sin que
  nadie lo pida, y un `dependencies` que menciona librerías que el servicio no toca despista a quien viene a
  entender de qué depende de verdad.
- **Lo que sigue inyectándose no cambia**: `chokidar`, `formidable`, `ws` y el opcional `bufferutil` en los
  workspaces de tipo `service`, más `tslib`, `source-map-support` y `dd-trace` en todos los no-Next. Las
  cuatro primeras se usan de verdad —aparecen como `require()` en los bundles, porque se las traen
  `@mr/core-network` y `@mr/core-workload`—, y las tres últimas son imprescindibles por motivos que no se
  ven en el bundle: `tslib` la exige `tsc` con `importHelpers: true`, y `source-map-support` y `dd-trace`
  las requiere el lanzador `app.js` antes de cargar `./output/app`.

---

## 2026.8.5

### Added — `src/mrpack/clases/init/symlinks.ts`, `src/mrpack/clases/init.ts`

- [Jose] **`mrpack init` crea/corrige el enlace `CONTRIBUTING.md` → `@mr/core/dev/CONTRIBUTING.md`**:
  nueva `initContributing()`, análoga a `initAgents()`/`initClaude()` (mismo helper compartido
  `initSymlinkFichero`). Ese fichero canónico documenta las convenciones de ramas (git-flow
  del monorepo), versionado y despliegue (Cloud Build) — enlazado desde `CLAUDE.md` (import
  `@CONTRIBUTING.md`) y desde `.github/copilot-instructions.md`, ambos resueltos desde la raíz
  del repo consumidor. Ver el changelog de `@mr/core-dev` para el contenido del propio fichero.

## 2026.7.22

### Added — `src/mrpack/clases/manifest/workspace/deployment/index.ts`, `deployment/std/kustomizar.sh`

- [Jose] **`deploy.env` se propaga al manifest y se inyecta en el YAML de Cloud Run**:
  `ManifestWorkspaceDeploymentLoader.check()` ahora preserva `deploy.env` (nueva propiedad de
  `@mr/core-dev`, ver su changelog) cuando `target === "lambda"`, con el mismo criterio que ya
  aplicaba a `deploy.lambda`/`deploy.cloudsql`.
  `kustomizar.sh::parseWorkspaceLambdaZona()` añade un nuevo bloque que lee `.deploy.env` con
  `configw`, construye un array `[{name, value}, ...]` con `jq` iterando sus claves, y lo añade
  (`yq eval "... += ..."`) a `containers[0].env` del YAML de Cloud Run generado —
  `.spec.template.spec.containers[0].env` para `service`, `.spec.template.spec.template.spec.containers[0].env`
  para `job`/`cronjob`, mismo split que ya usan `volumes`/`volumeMounts`. Al usar `+=`, las
  variables de `deploy.env` se suman a las ya fijas de la plantilla (`DATADOG`, `ENTORNO`, `ZONA`,
  `CLOUD_RUN_REGION`, `SIDECAR`) sin pisarlas.

## 2026.7.21

### Changed — `deployment/std/build.yaml`, `deployment/std/cache_get.sh`, `deployment/std/cache_set.sh`, `deployment/std/storage.sh`, `deployment/README.md`

- [Jose] **Migración de `gsutil` a `gcloud storage` en los steps de Cloud Build**: `gsutil` está
  en proceso de deprecación en favor de `gcloud storage`, que ofrece el mismo conjunto de
  operaciones (`cp`, `rm`, `cat`) bajo el CLI unificado de `gcloud`.
  - `build.yaml`: los steps `Iniciar Kustomize`, `Descargar Cache Dependencias` y `Subir Cache
    Dependencias` ahora usan la imagen `gcr.io/cloud-builders/gcloud` en lugar de
    `gcr.io/cloud-builders/gsutil`.
  - `cache_get.sh` y `cache_set.sh`: sustituidas las llamadas `gsutil -m -q cp/rm` por
    `gcloud storage -m -q cp/rm` para restaurar/subir `.yarn/cache` a GCS.
  - `storage.sh`: sustituidas las llamadas `gsutil cat`/`gsutil -m cp` por `gcloud storage
    cat`/`gcloud storage -m cp` al comprobar y subir bundles browser (assets) a GCS.
  - `deployment/README.md` actualizado para reflejar la imagen (`gcloud`) y el comando
    (`gcloud storage`) usados por los steps `Iniciar Kustomize`, `Descargar Cache
    Dependencias`, `Subir Cache Dependencias` y `Subir Storage`.

## 2026.7.20

### Fixed — `src/mrpack/clases/bundler.ts`, `src/mrpack/clases/manifest/workspace/build/index.ts`

- [Jose] **`build.bundler` podía derivar en (o mantenerse en) `esbuild` para workspaces con
  `build.bundle.web[]`**: esbuild solo compila una única entrada Node (`main.ts`) y no tiene
  ningún concepto de `bundle.web` — a diferencia de rspack, que genera una configuración de
  bundle adicional por cada entrada de `manifest.build.bundle.web` (ver
  `@mr/core-dev/bundler/rspack/rspack.config.ts`). La condición existente que fuerza `rspack`
  cuando hay `componentes` solo miraba el bundle principal (`build.bundle.componentes`),
  ignorando por completo las entradas de `build.bundle.web[]`.
  - `getBundlerCoherente()` (`bundler.ts`, usado por `mrpack init`/`checkScripts`) y
    `ManifestWorkspaceBuildLoader.getBundler()` (usado en el camino real de compilación,
    `Compilar.build()`) ahora comprueban también `componentes` dentro de cada entrada de
    `bundle.web[]`, no solo en el bundle principal.
  - Además, la sola presencia de cualquier entrada en `bundle.web[]` (tenga o no
    `componentes`) fuerza `rspack` por sí misma, ya que esbuild no podría compilarla en
    absoluto. `ManifestWorkspaceBuildLoader.check()` aplica esta corrección (nueva
    `forceBundlerBundleWeb()`) incluso cuando `build.bundler: "esbuild"` viene informado
    explícitamente en `mrpack.json`, con el mismo criterio que ya existía para
    `reflect-metadata` (`forceBundlerReflectMetadata()`): esa combinación nunca es válida.

## 2026.7.17

### Added — `src/mrpack/clases/init/ignore.ts`

- [Jose] **`mrpack init` añade `.codex/` al `.gitignore` generado**: la plantilla `IGNORE`
  incluye ahora la entrada `.codex/`, de modo que el directorio de configuración local de
  Codex quede ignorado automáticamente al ejecutar `mrpack init` en cualquier monorepo,
  sin necesidad de añadirlo a mano al `.gitignore`.

### Added — `src/mrpack/clases/init/symlinks.ts`, `src/mrpack/clases/init.ts`

- [Jose] **`mrpack init` crea/corrige el enlace `CLAUDE.md` → `@mr/core/dev/CLAUDE.md`**:
  Claude Code no lee `AGENTS.md` automáticamente (solo `CLAUDE.md`/`CLAUDE.local.md`), así
  que se añade una nueva `initClaude()`, análoga a `initAgents()`, que gestiona ese symlink.
  El fichero canónico `@mr/core/dev/CLAUDE.md` contiene dos imports (`@AGENTS.md` y
  `@.github/copilot-instructions.md`), la sintaxis nativa de Claude Code para incluir
  contenido de otro fichero, evitando duplicar las instrucciones ya mantenidas en
  `AGENTS.md`/`.github/copilot-instructions.md`. Nótese que la mención a
  `.github/copilot-instructions.md` dentro del propio `AGENTS.md` es solo texto entre
  backticks (no un import), por lo que su contenido solo llega a Claude a través de este
  segundo import explícito en `CLAUDE.md`. Extraída además `initSymlinkFichero()` (helper
  compartido por `initAgents`/`initClaude`) para no triplicar la lógica de comprobar/recrear
  un symlink de fichero simple.

### Added — `src/mrpack/clases/init/symlinks.ts`, `src/mrpack/clases/init.ts`, `src/mrpack/clases/init/ignore.ts`

- [Jose] **`mrpack init` crea/corrige el enlace de directorio `.claude` →
  `@mr/core/dev/.claude`**: nueva `initClaudeDir()`, con la misma forma que `initGithub()`
  (junction en Windows, symlink relativo en Unix) — a diferencia de `initAgents()`/`initClaude()`,
  que symlinkean un fichero simple. El directorio canónico declara el hook `Stop` que hace
  cumplir de forma determinista el mantenimiento de CODEMAP.md/CHANGELOG.md
  (`.claude/hooks/check-codemap.mjs`, ver el changelog de `@mr/core-dev`), y se propaga así a
  cualquier monorepo que sincronice este framework, con rutas más simples que un symlink de solo
  `settings.json` (`.claude/hooks/...` en vez de `@mr/core/dev/.claude/hooks/...`).
  `.claude/settings.local.json` (local) se excluye tanto del envío del framework vía
  `@mr/core/dev/.claude/.mr-ignore` como del `.gitignore` de cada monorepo consumidor —nueva
  entrada `**/.claude/settings.local.json` en la plantilla `IGNORE` de `init/ignore.ts`—, así
  que nunca queda trackeado por git independientemente del path físico real. Si
  `{basedir}/.claude` ya existía como directorio real (con un `settings.local.json` de antes de
  tener este framework), la nueva `migrarArchivosLocales()` mueve sus entradas a
  `@mr/core/dev/.claude/` (sin sobreescribir lo que ya hubiera) antes de sustituirlo por el
  symlink, para no perder configuración local del desarrollador.

### Changed — `src/mrpack/clases/workspace/service.ts`, `src/mrpack/clases/config/*.ts`, `src/mrpack/clases/init/config-workspaces.ts`

- [Jose] **`config.workspaces.json` agrupa ahora los workspaces por `deploy.type` en vez de
  usar listas planas `devel`/`packd`**: las antiguas propiedades
  `devel: {available, disabled}` / `packd: {available, disabled}` (listas de nombres,
  compartidas entre todos los workspaces del monorepo sin distinguir su tipo) se sustituyen
  por una única propiedad `workspaces`, con hasta 4 sub-propiedades opcionales —`browser`,
  `cronjobs`, `jobs`, `services`— según el `deploy.type` de cada workspace (nueva
  `grupoDeploy()`, que traduce `ManifestDeploymentKind` al grupo correspondiente; `worker` no
  tiene grupo gestionable). Dentro de cada grupo, cada workspace tiene un objeto con dos
  flags booleanos opcionales `ejecutar`/`compilar` (nueva `IWorkspaceFlags`; ausente =
  habilitado, igual que "no estar en `disabled`" en el formato antiguo; nombres alineados con
  los ya usados internamente en `Service`/`IService.compilar`/`.ejecutar`). Nueva
  `flagsWorkspace()` busca los flags de un workspace por nombre en los 4 grupos (los nombres
  son únicos en todo el monorepo), usada tanto por `Service`/`Service.updateGlobal()` como por
  el menú interactivo `gestionarLista()` (`config/workspaces.ts`).
  `listarWorkspacesConInfo()`/`leerCapacidades()` (`config/datos.ts`) devuelven ahora también
  el `grupo` de cada workspace y excluyen los que no tengan grupo gestionable. `initConfig()`
  (`init/config-workspaces.ts`) migra automáticamente tanto el formato antiguo (listas planas
  `devel.disabled`/`packd.disabled`) como el intermedio (`workspaces.<grupo>.<nombre>.packd`/
  `.devel`, nombre usado brevemente antes de renombrarlos a `compilar`/`ejecutar`) la primera
  vez que se regenera el fichero tras esta actualización.
- [Jose] **Eliminada la propiedad `services` de `config.workspaces.json`**: era un mapa
  `Record<string, string>` documentado como "variables de entorno adicionales por servicio",
  pero un examen del código confirmó que nunca se leía en ningún sitio (solo se preservaba de
  forma acrítica en cada regeneración vía `initConfig()`) — no existía ningún punto donde se
  inyectaran esas variables en el entorno de un proceso `spawn`. Se deja de generar; los
  ficheros existentes que aún la tuvieran simplemente la pierden en la siguiente regeneración,
  sin que ningún consumidor real se vea afectado.
- [Jose] **`i18n` pasa de propiedad plana (`i18n: boolean`) a `workspaces.i18n` (objeto), como
  primera propiedad de `workspaces` y solo presente si el proyecto tiene workspace `i18n`
  (`existeI18n()`, reutilizada desde `config/datos.ts` en `initConfig()`)**: nueva
  `IConfigWorkspacesI18n` con dos flags — `enabled` (equivalente al `i18n` antiguo; por
  defecto `true`; gatea si `I18N.checkCompilar()` llega a lanzar `mrlang generate` al arrancar
  la compilación, sin cambios en ese mecanismo) y `watch` (nuevo; por defecto `false`). Antes,
  el modo watch del workspace `I18N` heredaba siempre el flag global `-w/--watch` de `mrpack
  devel` (`ejecucion.watch`, igual que cualquier otro `Workspace`); ahora `devel.ts` lo fija
  de forma independiente con `workspaces.i18n.watch`, permitiendo que la generación de i18n
  quede observando cambios aunque el resto de la compilación no esté en modo watch (o
  viceversa). `initConfig()` migra automáticamente el `i18n: boolean` a nivel raíz del formato
  antiguo (`watch` siempre parte de `false` en esa migración, al no existir equivalente previo).

### Fixed — `src/mrpack/clases/workspace/i18n.ts`

- [Jose] **`mrpack devel -c -w` se quedaba bloqueado justo tras "Iniciando generación de
  idiomas" cuando `workspaces.i18n.watch` es `false` (el valor por defecto)**: `I18N.initCompilar()`
  esperaba (`await deferred.promise`) a que el proceso `mrlang generate` escribiera al menos una
  línea por stdout/stderr para considerarlo arrancado, pero `Generate.run()`
  (`mrlang/clases/generate.ts:85-91`) solo escribe algo por consola cuando `watch===true` — sin
  `--watch`, el proceso termina limpiamente sin emitir ninguna línea, así que `deferred` nunca se
  resolvía y `devel.ts` se quedaba esperando `await i18n.init()` para siempre, sin llegar
  siquiera a crear los `Service` del resto de workspaces (`logs`, etc.). Antes de desacoplar
  `I18N.watch` del flag global `-w` (cambio anterior de esta misma entrada), este camino no se
  ejercitaba en la práctica porque `-w` implicaba siempre `I18N.watch=true` y por tanto siempre
  había log. Corregido añadiendo un handler `close` al proceso (mismo patrón que ya usa
  `Service.initCompilar()` con `notificarCompilacionExitosa()`) que resuelve `deferred` si aún no
  se había resuelto por stdout/stderr.

### Changed — `src/mrpack/clases/config/menu.ts`, `src/mrpack/clases/config/workspaces.ts`

- [Jose] **`mrpack config` → "Gestionar workspaces" pasa de un submenú de 3 pantallas a una
  única pantalla**: antes había que entrar por separado a "Compilar", "Ejecutar" y "Generar
  i18n" (cada una con su propia lista de checkboxes o su propio selector ON/OFF). Ahora
  `gestionarWorkspaces()` construye una sola matriz con la fila `i18n` primero (solo si el
  proyecto tiene ese workspace, con casillas `enabled`/`watch`) y el resto de workspaces a
  continuación en orden alfabético, cada uno con las casillas `compilar`/`ejecutar` que le
  apliquen según sus capacidades — un workspace sin ninguna casilla aplicable no aparece.
  Todo se confirma y persiste con un solo `Intro`. Nueva primitiva `alternarMatriz()` en
  `config/menu.ts` (sustituye a `alternarLista`/`IToggleItem`, eliminados por quedar sin
  otros usos): cada fila puede tener un número distinto de casillas, navegables con `←`/`→`
  dentro de la fila activa (`↑`/`↓` sigue moviendo entre filas; `a`/`n` marcan/desmarcan
  todas las casillas de todas las filas). `gestionarLista()`/`gestionarI18n()`
  (`config/workspaces.ts`) desaparecen, fusionadas en la nueva `gestionarWorkspaces()`.

### Fixed — `src/mrpack/clases/config/menu.ts`

- [Jose] **`alternarMatriz()`: las casillas no quedaban alineadas entre filas con distinto
  contenido**: la fila `i18n` (`enabled`/`watch`) y las filas de workspace (`compilar`/`ejecutar`)
  tienen etiquetas de distinta longitud, y al unir las casillas de cada fila sin normalizar su
  ancho, la segunda casilla arrancaba en una columna distinta según la fila. Se calcula ahora
  un ancho fijo por columna (`anchoColumnas[j]`, máximo de `cb.label.length` entre todas las
  filas que tienen casilla en esa posición) y se aplica `padEnd()` a la etiqueta antes de
  colorearla, de modo que todas las casillas de una misma columna arrancan en la misma posición
  horizontal independientemente de la fila.

### Changed — `src/mrpack/clases/workspace/service.ts`, `src/mrpack/clases/init/config-workspaces.ts`, `src/mrpack/clases/config/frameworks.ts`

- [Jose] **`patch` pasa de propiedad a nivel raíz a `framework.patch`**, como primera
  propiedad del objeto `framework` (antes de `framework.updates`): `IConfigServices.patch`
  desaparece, sustituido por `IConfigServices.framework.patch`. `initConfig()`
  (`init/config-workspaces.ts`) migra automáticamente el `patch` legacy a nivel raíz
  (`anterior?.framework?.patch ?? anterior?.patch`) la primera vez que se regenera el fichero.
  `gestionarPatches()` (`config/frameworks.ts`) lee y elimina ahora `config.framework?.patch`
  en vez de `config.patch`. El runner que realmente consume este cursor,
  `@mr/core/dev/patches/index.mjs` (paquete framework aparte, no TypeScript), se actualiza en
  el mismo cambio para no desincronizarse — ver el changelog de `@mr/core-dev`. `gestionarPatches()`
  trata además `framework.patch === ""` igual que ausente (`hayPatch`), coherente con que tanto
  `sanitizePatch()` como `getPatchCode()` de `index.mjs` ya normalizan una cadena vacía a "sin
  patch" — dejar `framework.patch: ""` a mano en el fichero es una forma válida de forzar que
  `patch:apply` reprocese todas las reglas desde cero sin tener que borrar la propiedad entera.

---

## 2026.7.13

### Added — `src/mrpack/clases/init/run.ts`, `src/mrpack/clases/init.ts`

- [Jose] **`mrpack init` genera acciones de depuración por workspace en `.run/`**: nueva
  función `initRun()` que crea, en la raíz del proyecto, un fichero
  `.run/{type}-{service}.run.xml` (acción `ejecutar => {type} => {service}` de JetBrains) por
  cada workspace cuyo `deploy.type` sea `service`/`cronjob`/`job` y que tenga `enabled: true`,
  `devel.enabled: true` y `build.framework: "meteored"`, permitiendo depurarlo
  individualmente (`yarn workspace {service} run devel`) sin configuración manual. Si `.run/`
  no existe se crea; si ya existe, se eliminan las acciones de workspaces que hayan dejado de
  cumplir esas condiciones (renombrados, deshabilitados, eliminados…) y se regeneran las
  vigentes, respetando cualquier otro `.run.xml` no gestionado por `mrpack`.

### Changed — `package.json`

- [Jose] `dd-trace` actualizado de `^5.113.0` a `^6.2.0`. Revisado el *changelog* oficial
  del major: los *breaking changes* de la v6 (Node.js ≥22 como mínimo soportado, retirada de
  APIs ya deprecadas de AppSec/plugins y cambios en Test Optimization) no afectan al uso
  actual (`tracer.init()`, `tracer.trace`, `formats` de `dd-trace/ext`, spans manuales en
  HTTP/WebSocket). Sin cambios de código necesarios.

### Fixed — `src/esbuild.config.mjs`

- **`tscBin` fallaba con `ERR_PACKAGE_PATH_NOT_EXPORTED` tras actualizar a TypeScript 7**:
  `require.resolve("typescript/bin/tsc")` dejó de funcionar porque TypeScript 7 ya no
  expone el subpath `./bin/tsc` en el campo `exports` de su `package.json` (aunque el
  fichero sigue existiendo físicamente). Ahora `tscBin` se resuelve componiendo la ruta a
  partir de `typescript/package.json` (`dirname(require.resolve("typescript/package.json"))`
  + `bin/tsc`), evitando depender de subpaths restringidos por `exports`.

### Changed — `package.json`, `README.md`

- **`typescript` revertido de `^7.0.2` a `^6.0.3`**: el compilador nativo de TypeScript 7
  (Go, "Corsa"/`tsgo`) todavía no soporta resolución de módulos bajo Yarn PnP (ver
  [microsoft/typescript-go#460](https://github.com/microsoft/typescript-go/issues/460),
  PR [#1966](https://github.com/microsoft/typescript-go/pull/1966) sin fusionar). Con TS7,
  `tsc --noEmit`/`--watch` no resolvía ningún módulo de workspace (`services-comun/...`,
  `@mr/core-*`, etc.), aunque esbuild sí compilaba correctamente. Documentada la limitación
  en `README.md` para no repetir el upgrade hasta que el soporte de PnP esté publicado en
  una versión estable de TS7.

### Changed — `src/mrpack/clases/**` (refactorización de `mrpack`)

- **Deduplicación y división de módulos grandes**: extraído `ejecutarTablaInteractiva()`
  compartido en `framework/gestor/index.ts`; extraído `ejecutarConLoginRetry<T>()` en
  `paquete/storage.ts`; tipado completo de `auto-doc.ts` (sin `any` explícitos, nuevo tipo
  `JSONValue`/`IEsquema*`); `init.ts` dividido en 8 submódulos bajo `clases/init/` (`git.ts`,
  `legacy.ts`, `scripts.ts`, `dependencias.ts`, `symlinks.ts`, `yarnrc.ts`,
  `config-workspaces.ts`); unificada la lógica duplicada de `getBundlerCoherente`/
  `getBundlerNormalizado` (`workspace/service.ts` e `init.ts`) en `clases/bundler.ts`;
  `workspace/service.ts` y `framework/gestor/tabla.ts` reducidos extrayendo funciones puras
  de formateo/parsing (`workspace/service-log-utils.ts`) y de cálculo/renderizado de diff
  (`framework/gestor/diff-render.ts`). De paso se corrigieron dos bugs reales: un bucle
  infinito potencial en `extractFileRefs` (faltaba avanzar `match` en una rama con
  `continue`) y una discrepancia entre las dos copias de `getBundlerCoherente` (una de ellas
  no comprobaba `reflect-metadata`).
- **Nuevo diseño de consola en `clases/log.ts`**: `Log.info`/`Log.error` escriben ahora
  directamente vía `process.stdout.write`/`process.stderr.write` en vez de
  `console.info`/`console.error`, evitando que `console.group()`/`console.groupEnd()`
  indentara sus líneas y las mezclara de forma confusa con el prefijo
  `[hora][tipo][etiqueta]` propio de `Log`. El anidamiento lógico de secciones (antes
  representado con indentación) se representa ahora dentro de la propia etiqueta mediante
  una pila interna (p.ej. `[init]` → `[init cliente]` → `[init cliente yarn]`, sin duplicar
  cuando la etiqueta coincide con la del grupo más interno). Nuevos métodos `Log.group(cfg,
  ...txt)`/`Log.groupEnd()` sustituyen al patrón previo `Log.info(...); console.group();
  ...; console.groupEnd();` en `init.ts` y submódulos, `yarn.ts` y `framework/cliente.ts`.
  Los corchetes `[ ]` del prefijo se colorean en morado para diferenciarlos del contenido.
- **Limpieza de imports**: eliminados imports sin usar (`IConfigServices` en `devel.ts`,
  `Manifest` en `workspace/service.ts`) y convertidos a `import type` los imports usados
  solo como tipo (`auto-doc.ts`, `workspace/compilar.ts`, `workspace/i18n.ts`,
  `workspace/service.ts`, `mrpack.ts`, `modulo.ts`).
- **Segunda pasada de limpieza de imports/`type` y parámetros no usados**: revisión completa
  de `mrpack/` con `tsc --noEmit --noUnusedLocals --noUnusedParameters --isolatedModules
  --verbatimModuleSyntax`. Eliminados imports sin usar en `manifest/workspace/legacy.ts`;
  convertidos a `import type`/especificador `type` los imports usados solo como tipo en
  `deployment/imagen/index.ts`, `deployment/lambda/index.ts` y `modulos/auto-doc.ts`;
  renombrados con prefijo `_` los parámetros no usados de `modulo.ts::parsePositionals` y
  `mrpack.ts::parseParams`; eliminado el campo muerto `consolaEscribiendo` de `Paquete`
  (se asignaba pero nunca se leía); eliminado un bloque de código comentado muerto en
  `workspace/i18n.ts`. `horaLocal`/`fechaHoraLocal`, duplicadas entre `clases/log.ts` y
  `workspace/service-log-utils.ts`, se extrajeron al nuevo `utiles/fecha.ts`.
- **División de `paquete/index.ts`** (1073 → 847 líneas), con el mismo criterio de extraer
  solo las partes puras/de bajo acoplamiento aplicado antes a `Service`/`GestorTabla`:
  nuevo `paquete/consola.ts` (clase `PaqueteConsola` + `ConsolaEstado`/`STATUS`/`IConsola`,
  encapsula el estado de renderizado de la consola de progreso, antes 7 campos sueltos en
  `Paquete`); nuevo `paquete/archivos-cambiados.ts` (`EstadoArchivo`/`OrigenArchivo`/
  `IArchivoCambiado` + la función pura `combinarArchivosCambiados()`, reexportados desde
  `paquete/index.ts` para no romper a `framework/gestor/tabla.ts`/`diff-render.ts`); y la
  función `capturarDatosPush()` movida desde un método privado de `Paquete` a
  `paquete/push-log.ts`. El resto de `Paquete` (`pull`/`push`/`reset`/`applyUpdate`) se deja
  intacto por su fuerte acoplamiento a estado mutable y E/S real.

---

## 2026.7.2+8

### Fixed — `src/mrpack/clases/manifest/workspace/build/index.ts`, `src/mrpack/clases/init.ts`

- **`build.bundler` podía derivar en `esbuild` para workspaces con `reflect-metadata`**:
  esbuild no emite `decoratorMetadata` (opción `emitDecoratorMetadata` de TypeScript), por
  lo que los decoradores que dependen de `reflect-metadata` en tiempo de ejecución (p. ej.
  DI basada en tipos) dejaban de funcionar en workspaces compilados con esbuild, aunque el
  `tsconfig.json` tuviera `emitDecoratorMetadata`/`experimentalDecorators` activados.
  - `ManifestWorkspaceBuildLoader.getBundler()` ahora recibe también las `dependencies` del
    `package.json` del workspace y fuerza `rspack` (que sí soporta `decoratorMetadata` vía
    `builtin:swc-loader`) cuando detecta `reflect-metadata`, tanto si el bundler se deriva
    automáticamente como si viene informado explícitamente como `esbuild` en `mrpack.json`.
  - Existía una segunda implementación independiente de esta misma lógica en `init.ts`
    (`getBundlerCoherente`/`getBundlerNormalizado`, usada por `checkScripts` en `yarn mrpack
    init`) que no conocía esta excepción y revertía el bundler a `esbuild` (y el script
    `packd` de `package.json` a `yarn g:esbuild`) en cada ejecución de `init`. Se ha
    aplicado la misma corrección ahí, propagando `paquete.dependencies` desde
    `loadConfig()`/`initWorkspace()`.

### Changed — `README.md`

- Documentada la excepción de `reflect-metadata` en la normalización de `build.bundler`.

---

## 2026.7.2+7

### Fixed — `src/mrpack/clases/init.ts`

- **Detección de puerto legacy de Next.js incompleta al migrar `scripts.dev`**: la
  expresión regular usada para preservar el puerto de invocaciones previas exigía
  literalmente `yarn run next dev -p <n>`, por lo que variantes igualmente válidas no se
  reconocían y el puerto se perdía (se aplicaba `8080` por defecto). Por ejemplo, con el
  script `"yarn run next dev -p 13797"` el problema no se reproducía, pero sí con formas
  habituales como `"next dev -p 13797"` (sin `yarn run` delante, ejecutando el binario
  directamente) o `"yarn run next dev --port 13797"` (usando `--port` en vez de `-p`).
  - La detección ahora usa `/next\s+dev\b.*?(?:-p|--port)[=\s]+(\d+)/`, que reconoce el
    puerto independientemente de si el script empieza por `yarn`, `yarn run` o nada,
    admite tanto `-p` como `--port` (con espacio o `=`), y tolera flags adicionales antes o
    después del puerto (p. ej. `--turbo`).

### Changed — `README.md`

- Actualizada la descripción de la preservación de puerto en `scripts.dev` para reflejar
  el nuevo patrón de detección, más permisivo con las variantes de invocación de `next dev`.

---

## 2026.7.2+6

### Changed — `src/mrpack/clases/workspace/service.ts`

- **`mrpack devel` ya no escribe en disco al detectar cambios en `mrpack.json`**: el
  watcher de workspace (`Service.updatePackageFile`) normalizaba `build.bundler` y
  reescribía `scripts` de `package.json` (vía `Service.applyScripts`/
  `updateWorkspaceScripts`) en **cada** evento de `change` sobre `mrpack.json` durante la
  ejecución de `devel`, no solo en la primera lectura. Esto provocaba escrituras
  recurrentes en `package.json` mientras el proceso estaba en marcha, además de duplicar
  (con matices) la normalización que ya hace `mrpack init`.
  - `updatePackageFile()` ahora usa `ManifestWorkspaceLoader.loadSync()` (lectura pura, sin
    persistencia) en lugar de `load()`, y ya no llama a `config.save()` ni reescribe
    `package.json`. Sigue detectando si el bundler coherente ha cambiado para reiniciar el
    compilador cuando corresponde, y actualiza `this.config` en memoria para reflejar el
    resto de cambios (p. ej. `enabled`), pero el fichero nunca se toca durante este ciclo.
  - Eliminados `Service.applyScripts` y `updateWorkspaceScripts` (código muerto tras el
    cambio anterior) y la interfaz `IPackageJsonWorkspace`, ya sin uso.
  - La normalización de `scripts` de `package.json` (incluida la migración de puerto de
    `g:nextjs`) sigue ocurriendo únicamente en la fase de primera lectura: `yarn mrpack init`
    (`checkScripts` en `init.ts`).

### Changed — `README.md`

- Documentado que el watcher de `mrpack devel` solo observa `mrpack.json` (lectura en
  memoria) y nunca escribe en él ni en `package.json`; esa normalización/escritura queda
  reservada a la fase de primera lectura (arranque del proceso y `mrpack init`).

---

## 2026.7.2+5

### Fixed — `src/mrpack/clases/manifest/index.ts`, `src/mrpack/clases/workspace/service.ts`

- **Reseteo destructivo de `mrpack.json` al editarlo a mano durante `mrpack devel`**: el
  watcher de workspace (`Service.initWatcher`) reacciona a cada evento de `change` sobre
  `mrpack.json` invocando `ManifestWorkspaceLoader.load()`. Si el fichero se guardaba en un
  estado transitorio con JSON sintácticamente inválido (habitual mientras se edita a mano),
  `ManifestLoader.load()` capturaba **cualquier** error de `readJSON` —incluido un
  `SyntaxError` de parseo— y lo trataba igual que un fichero inexistente: reseteaba el
  manifest a los valores por defecto y los persistía inmediatamente en disco, destruyendo
  toda la personalización del `mrpack.json` en curso de edición.
  - `ManifestLoader.load()` ahora distingue el código de error: solo si es `ENOENT`
    (fichero inexistente) se resetea a los valores por defecto y se guarda. Para cualquier
    otro error (JSON inválido) se **rechaza la promesa** sin tocar el manifest en memoria
    ni escribir el fichero.
  - `Service.updatePackageFile()` ya capturaba los errores del watcher (`initWatcher` hace
    `.catch(err => Log.error(...))` sobre `updatePackageFile()`), por lo que ahora, ante un
    `mrpack.json` temporalmente inválido, el error se registra en el log y el workspace
    conserva la configuración previa (`anterior`) sin sobrescribir nada; la siguiente
    escritura válida del fichero se recoge con normalidad en el próximo evento `change`.
  - Se añade `this.config.catch(() => undefined)` en el constructor de `Service` para evitar
    un aviso de `unhandledRejection` si `mrpack.json` ya es inválido al arrancar el proceso,
    sin alterar el rechazo real que reciben quienes hagan `await this.config`.

---

## 2026.7.2+4

### Fixed — `src/mrpack/clases/init.ts`, `src/mrpack/clases/workspace/service.ts`, `package.json`

- **Migración de `scripts.dev` para Next.js preservando puerto**: al normalizar workspaces
  `node+nextjs`, `mrpack init` y el watcher de `mrpack devel` detectan el puerto previo en
  `scripts.dev` tanto en formato `NEXTJS_PORT=<n>` como en formato legacy
  `yarn run next dev -p <n>`, y lo convierten a `NEXTJS_PORT=<n> yarn g:nextjs`.
  Si no hay puerto previo detectable, se usa `8080` por defecto.
- **`g:nextjs` ahora respeta `NEXTJS_PORT`** en el script raíz: ejecuta
  `cd "$INIT_CWD" && yarn run next dev -p ${NEXTJS_PORT:-8080}`, permitiendo fijar el puerto
  desde `scripts.dev`, shell o CI sin perder el fallback.

### Changed — `README.md`

- Documentada la nueva normalización de `scripts.dev` para Next.js, la preservación de puertos
  legacy y el fallback a `8080`.

---

## 2026.7.2+3

### Fixed — `src/mrpack/utiles/merge.ts`, `package.json` (sustitución de `diff3` por `node-diff3`)

- **`ReferenceError: ed is not defined` al fusionar ficheros con `applyUpdate`**: la librería
  `diff3@0.0.4` (`onp.js`, algoritmo O(NP)) asigna la variable `ed` sin declararla
  (`ed = delta + 2 * p;`), lo que funciona como global implícita en scripts sueltos pero lanza
  `ReferenceError` en el contexto estricto en el que se ejecuta el CLI compilado. El fallo
  ocurría dentro de `Object.compose` (`onp.js`) → `diff3MergeIndices`/`diff3Merge`
  (`diff3/diff3.js`) → `merge3` (`utiles/merge.ts`) → `PaqueteFile.mezclar`/`checkCambios`
  → `PaqueteDirectoryRoot.actualizarVersion` → `Paquete.applyUpdate`, abortando la actualización
  de cualquier framework que requiriese un merge de 3 vías. Este error solo se hizo visible
  gracias al fix anterior (`2026.7.2+2`) que persiste `Paquete.error` en el log.
  - `diff3@0.0.4` está sin mantenimiento (última publicación en 2016) y el bug no puede
    corregirse mediante `yarn patch` de forma portable, ya que el patch se aplica solo en
    el propio monorepo (no viaja con la dependencia a otros proyectos que consuman `@mr/cli`).
    En su lugar se ha sustituido por [`node-diff3`](https://www.npmjs.com/package/node-diff3)
    (mantenimiento activo, incluye sus propios tipos TypeScript), eliminando `diff3` y
    `@types/diff3` de `package.json` y añadiendo `node-diff3` como devDependency.
  - `utiles/merge.ts` ahora importa `{diff3Merge}` desde `node-diff3` en lugar del default
    export de `diff3`. La forma del resultado (`{ok: string[]} | {conflict: {a,o,b,...}}`) es
    compatible, por lo que el resto de la lógica de `merge3()` no ha cambiado.
  - También se ha eliminado la dependencia (no utilizada) `diff3`/`@types/diff3` de
    `framework/services-comun/package.json`, que quedó huérfana tras una refactorización
    anterior (`merge3` se movió a `@mr/cli/src/mrpack/utiles/merge.ts`).

---

## 2026.7.2+2

### Fixed — `framework/gestor/acciones.ts`, `framework/gestor/logs.ts`, `paquete/index.ts`

- **El error de `applyUpdate` no se veía reflejado en ningún sitio**: cuando la actualización
  de un framework fallaba (excepción durante la descarga o el merge), `applyUpdate` devolvía
  `entradas: []`, por lo que `ejecutarAcciones` nunca invocaba `escribirLog` y el log
  `tmp/log/<paquete>.pull.md` no se generaba (o quedaba con el contenido de una ejecución
  anterior). El usuario solo veía `[ERROR]` en la tabla de progreso sin ninguna pista adicional.
  - `Paquete` ahora expone `public error: string|undefined`, poblado en el `catch` de
    `applyUpdate` con `err.stack ?? err.message`.
  - `escribirLog()` acepta un nuevo parámetro opcional `error` y, si está presente, añade una
    sección `## Error` al log (antes de `## Salida del proceso`) con el mensaje/stack completo.
  - `ejecutarAcciones` ahora escribe el log también cuando `info.paquete.error !== undefined`
    (aunque `entradas` esté vacío) en los tres flujos de actualización (`instalar`, `actualizar`
    y `actualizar+enviar`), y añade un aviso `⚠` con la ruta al log. En `actualizar+enviar`,
    además, se omite el `push` del paquete si la actualización falló.

### Changed — `README.md`, `CODEMAP.md`

- Documentada la nueva sección `## Error` en los logs de actualización y el campo
  `Paquete.error`/parámetro `escribirLog(..., error)`.

---

## 2026.7.2

### Changed — `init.ts` · `workspace/service.ts`

- **Normalización de `build.bundler` con override manual permitido en Node**: cuando
  las reglas de coherencia dan como valor por defecto `esbuild`, `mrpack init` y el
  watcher de `mrpack.json` en `mrpack devel` ya no fuerzan el cambio si el usuario ha
  puesto `rspack` explícitamente. Se siguen forzando los casos estrictos:
  `browser -> rspack`, `php/cfworker -> none`, `node+nextjs -> none`, `node+componentes -> rspack`.

### Changed — `README.md`

- Se actualiza la documentación de `devel` para indicar que el modo watch usa el bundler
  configurado (`rspack` o `esbuild`) y la de `init` para reflejar las reglas de
  normalización de `build.bundler` con soporte de override manual a `rspack` en los
  escenarios Node cuyo valor por defecto sería `esbuild`.

---

## 2026.7.1+1

### Fixed — `framework/gestor/index.ts`

- **`actualizarTodo` solo muestra en la tabla los paquetes con update disponible**: en modo
  interactivo, `GestorTabla` recibía la lista completa de paquetes instalados (incluyendo los
  que ya estaban al día), mostrando filas innecesarias con la acción fija en `nada`. Ahora,
  siguiendo el mismo patrón que `enviarTodo` y `resetearTodo`, se filtra `infos` a los paquetes
  con `instalado && tieneUpdate` antes de construir la tabla, y las acciones elegidas se
  remapean al array completo para `ejecutarAcciones`. Afecta tanto a `yarn mrpack devel -c`
  (chequeo automático de frameworks) como a `yarn mrpack framework --update`.

### Changed — `README.md`

- Corregida la tabla de "Modos de tabla" (`--update` ahora indica "Solo con update disponible"
  en vez de "Todos") y ampliada la nota sobre `devel -c` para reflejar que la tabla de
  actualización de frameworks solo lista los paquetes con update pendiente.
- Añadida nota sobre el filtrado previo de `infos` en `actualizarTodo`, `enviarTodo` y
  `resetearTodo` en la sección de referencia de `GestorTabla`.

---

## 2026.6.30+3

### Fixed — `init.ts`

- **Limpieza de `@mr/cli/bin/mrdev.js` durante `mrpack init`**: en la fase de borrado de
  archivos innecesarios (`deleteFiles`) se añade `@mr/cli/bin/mrdev.js` a la lista de
  artefactos legacy eliminables (junto a `@mr/cli/status.json`), para evitar que permanezca
  tras inicializar el monorepo.

### Changed — `README.md`

- Documentada la limpieza de artefactos legacy de `@mr/cli` (`status.json` y `bin/mrdev.js`)
  dentro de la sección del comando `mrpack init`.

---

## 2026.6.30+2

### Fixed — `config/datos.ts` · `init.ts`

- **Workspaces `nextjs` ahora aparecen en `devel.available` / `devel.disabled`**: la
  condición `ejecutable` en `leerCapacidades` (`config/datos.ts`) y en la regeneración de
  `config.workspaces.json` dentro de `mrpack init` (`init.ts`) requería erróneamente
  `framework === "meteored"`, excluyendo los proyectos Next.js.
  Se simplifica a `runtime === "node"`, alineándola con la lógica real de
  `Service.checkEjecucion` que solo excluye los runtimes `browser`, `cfworker` y `php`.
  Los proyectos Next.js con `deploy.runtime = "node"` ya aparecen en las listas y pueden
  activarse o desactivarse desde `mrpack config` y al ejecutar `mrpack init`.

### Changed — `config/workspaces.ts`

- JSDoc de `filtrarPorClave` y `gestionarLista` actualizados para reflejar las nuevas
  reglas de visibilidad de la lista `devel`.

---

## 2026.6.30+1

### Fixed — `framework/gestor/tabla.ts` · `utiles/tty.ts`

- **Bordes descuadrados en el panel diff cuando el autor contiene acentos**: en macOS,
  git puede devolver nombres de autor en forma NFD (Unicode descompuesto), donde p.ej.
  `í` = `i` + combining acute → `.length` = 2 pero ocupa 1 columna en el terminal.
  Se añade `anchoVisible(str)` en `utiles/tty.ts` (elimina códigos ANSI y normaliza a NFC
  antes de contar) y se usa en todos los puntos de cálculo de padding: `bordeado`,
  `indicadorScroll`, `panelMagenta.filaColoreada`, `panelMagenta.fila`, `filaTit` y
  `Render.contarFisicas`.

### Changed — `workspace/service.ts`

- **`PAUSABLES` incluye `BuildFW.nextjs`**: los workspaces con framework `nextjs` activan
  ahora el timeout de pausa del compilador (5 minutos de inactividad), igual que los
  workspaces con framework `meteored`. Antes solo los workspaces `meteored` se pausaban
  automáticamente.

- **`checkEjecucion` excluye `Runtime.php`**: los workspaces con `deploy.runtime = "php"`
  ya no pueden arrancarse en modo ejecución (`devel -e`). Se añade `Runtime.php` a la
  lista de runtimes excluidos junto a `Runtime.browser` y `Runtime.cfworker`, en
  coherencia con las reglas de visibilidad que ya aplicaban `mrpack config` y `mrpack init`.

---

## 2026.6.26+6

### Fixed — `init.ts`

- **Corrección de Dockerfile según runtime** (`src/mrpack/clases/init.ts`): durante
  `mrpack init`, la inserción de `ENV NODE_ENV=production` junto a `COPY ./yarn.lock ./`
  se aplica únicamente cuando `deploy.runtime === "node"`.

### Changed — Log HTML de push (`push-log.ts`)

- **Campo `proyecto` en el bloque de autoría HTML**: `IPushLogData` tiene el nuevo campo
  `proyecto: string`, rellenado con `getProyectoUrl(this.basedir)` (URL del remoto git sin
  credenciales) en paralelo con el procesado de ficheros dentro de `capturarDatosPush`.
  Se renderiza como enlace clicable en la tabla de metadatos del HTML.
  `getProyectoUrl` pasa a ser `export` en `root.ts` para permitir su reutilización.

- **Fecha en hora local con zona horaria**: la fecha del push ya no se muestra en UTC sino
  en la hora local del servidor que realizó el push, con zona horaria IANA y offset explícito.
  Ejemplo: `2026-06-26 14:32:07 Europe/Madrid (UTC+02:00)`.
  La lógica se extrajo a la función `formatearFechaLocal(fecha: Date): string`.

- **Logo Meteored en el bloque de autoría**: el header del HTML incluye el logo de Meteored
  (`https://www.meteored.com/img/web/meteored.svg`) en la esquina superior derecha, alineado
  con el título mediante flex (`header-top`).

- **Header sticky con compactación al scroll**: el bloque de autoría es `position: sticky;
  top: 0` y se compacta (solo muestra título y logo) al hacer scroll. El colapso se
  gestiona mediante `IntersectionObserver` sobre un `<div id="scroll-sentinel">` de altura 0
  situado justo debajo del header (evita el feedback loop del scroll anchoring).
  `body { overflow-anchor: none }` desactiva el scroll anchoring para prevenir oscilaciones.

- **Botón "volver arriba"**: `<button id="back-top">` fijo en la esquina inferior-derecha,
  visible solo cuando el header está compacto; hace `scrollTo({top:0, behavior:'smooth'})`.

- **Exclusión de `bin/min/*` de los diffs**: los ficheros en `bin/min/` no se incluyen en
  la sección de detalle de cambios, igual que hace `GestorTabla.esDiffable` en `tabla.ts`.
  El array `diffables` (cambiados sin bin/min) se usa para el TOC y los diffs. El array
  `cambiados` completo sigue apareciendo en el contador y la lista de ficheros modificados,
  pero los ficheros `bin/min/*` no tienen enlace (se usa `diffIndexMap` para el mapeo).

- **Ruta GCS simplificada**: de `logs/{fw}/{YYYY-MM-DD}/{dt}_{ver}_{autor}.html` a
  `logs/{framework}/{version}.html` (nombre fw sanitizado, `+` → `_` en la versión).

- **Límite de líneas**: de 500 a 2000 líneas por fichero para el diff HTML
  (`MAX_DIFF_LINES_HTML`).

- **Links en lista de ficheros modificados**: cada ítem en la sección "Ficheros modificados"
  enlaza a su bloque `<details id="diff-N">` correspondiente; los ficheros sin diff
  (bin/min) aparecen sin enlace.

### Refactored — `push-log.ts`

- **`pad2`** extraída a nivel de módulo (antes definida inline dentro de `generarHtmlPush`).
- **`formatearFechaLocal`** nueva función de módulo que encapsula el formateo de fecha local.
- **`CSS_HTML_PUSH`** nueva constante de módulo con la hoja de estilos; `generarHtmlPush`
  referencia la constante en lugar de declarar `const css = \`…\`` en cada llamada.
- **`renderizarListaSimple`**: parámetro `conEnlaces: boolean` reemplazado por
  `diffIndexMap?: Map<string, number>`, permitiendo enlazar solo los ficheros con diff y
  dejando sin enlace los que están en `bin/min/`.

### Changed — exclusión de diffs adicionales

- **`CHANGELOG.md` y `CODEMAP.md` excluidos de los diffs HTML**: la función `esDiffable`
  (antes una expresión inline que solo filtraba `bin/min/`) se extrae como función de módulo
  y amplía los criterios de exclusión: `bin/min/**`, `**/CHANGELOG.md` y `**/CODEMAP.md`.
  Estos ficheros siguen apareciendo en el contador y la lista de "Ficheros modificados",
  pero sin enlace ni bloque de diff.

### Fixed — CODEMAP.md

- Eliminada la **duplicación completa** del fichero (todo el contenido aparecía dos veces).
- Sección `push-log.ts` actualizada: `IPushLogData` con `proyecto`, ruta GCS corregida,
  helpers internos documentados.
- Sección `root.ts` actualizada: `getProyectoUrl` exportada, campo `proyecto` en
  `IPaqueteDirectoryRoot` y en la clase.
- Grafo de dependencias y notas de convención actualizados con la ruta GCS real y la
  exclusión de `bin/min/*`.

---

## 2026.6.26+2

### Added

- **Log HTML de push** (`src/mrpack/clases/paquete/push-log.ts` — nuevo fichero):
  al hacer `send` de un framework, `mrpack` genera un fichero HTML auto-contenido con el
  detalle del push (autor, versiones, ficheros creados / eliminados / modificados y diff
  unificado de cada fichero cambiado) y lo sube al mismo bucket de GCS en la ruta:

  ```
  logs/{framework}/{YYYY-MM-DD}/{datetime}_{version}_{autor}.html
  ```

  El nombre del framework se sanitiza eliminando `@` y `/` para no crear subjerarquías
  en el bucket. El diff usa el algoritmo LCS con contexto de 3 líneas y se renderiza con
  CSS inline para Chrome; los bloques de autoría (`.ts`) se excluyen del diff.

  Método público añadido en `Paquete`:
  ```ts
  public async subirLogHtml(): Promise<void>
  ```
  llamado automáticamente desde `ejecutarAcciones` en las rutas de envío directo
  (`aEnviar`) y de actualizar+enviar (`aEnviarConUpdate`).

### Refactored

- **Algoritmo LCS centralizado en `utiles/diff.ts`** (nuevo fichero):
  el código LCS (`O(m·n)` DP + backtracking) estaba duplicado tres veces:
  en `GestorTabla.lcsOps`, en `GestorTabla.calcularDiff` y en `push-log.ts`.
  Ahora el núcleo se reside en:

  ```ts
  // utiles/diff.ts
  export function calcularDiffOps(aLines, bLines, maxLineas): IDiffRawOp[] | null
  export function indicesConContexto(ops, contexto?): Set<number>
  ```

  `tabla.ts` y `push-log.ts` llaman a estas funciones y solo añaden su propio
  formato de salida (ANSI para terminal, HTML para logs).

- **Primitivas TTY centralizadas en `utiles/tty.ts`** (nuevo fichero):
  la clase `Render` (dibujar/limpiar bloque de líneas con borrado preciso) y las
  funciones `prepararTTY`/`restaurarTTY` estaban definidas en `config/menu.ts` y
  duplicadas de forma interna en `GestorTabla._dibujarLineas`. Ahora:

  ```ts
  // utiles/tty.ts
  export class Render { dibujar(lineas): void; limpiar(): void; }
  export function prepararTTY(): void
  export function restaurarTTY(): void
  ```

  `menu.ts` los importa directamente desde `utiles/tty.ts`.
  `GestorTabla` usa `this.render: Render` en lugar de `_dibujarLineas` interna
  (eliminando ~30 líneas de lógica duplicada).

- **CODEMAP.md actualizado**: refleja `push-log.ts`, `diff.ts`, `tty.ts`,
  `elegirUno` (reemplaza la antigua `conmutar`, que ya no existe) y el diagrama
  de dependencias actualizado con los nuevos flujos.

---

## 2026.6.26+1

### Added

- **Campo `Proyecto` en el bloque de autoría de ficheros `.ts`** (`src/mrpack/clases/paquete/file.ts`,
  `directory.ts`, `root.ts`):
  al hacer `send` de un framework, `mrpack` obtiene la URL del repositorio git remoto
  (`git remote get-url origin`) y la añade como nueva línea al bloque de cabecera de
  cada fichero `.ts` modificado, eliminando previamente cualquier credencial embebida
  (`https://token@host` → `https://host`). Si el repositorio no tiene remoto configurado,
  la línea se omite sin error.

  El bloque resultante:

  ```typescript
  /**
   * Editor: José Antonio Jiménez
   * Fecha: Fri, 26 Jun 2026 08:00:00 GMT
   * Hash: abc123…
   * Versión: 2026.6.26+1-josantoniojimnez
   * Anterior: 2026.6.25+5-josantoniojimnez
   * Proyecto: https://github.com/alpred/meteored-web-www.git
   */
  ```

  `PATRON_AUTORIA` actualizado para reconocer (y excluir del hash) la nueva línea opcional.

- **Campo `proyecto` en `status.json`** (`src/mrpack/clases/paquete/root.ts`):
  el mismo valor se persiste en el `status.json` incluido dentro del ZIP subido a GCS.
  El campo solo aparece cuando la URL no está vacía. Al leer un ZIP antiguo sin el campo,
  `proyecto` se inicializa a cadena vacía y el ZIP se deserializa sin error.

  ```json
  {
    "autor": "José Antonio Jiménez",
    "fecha": "2026-06-26T08:00:00.000Z",
    "hash": "abc123…",
    "hijos": { "…": "…" },
    "version": "2026.6.26+1-josantoniojimnez",
    "proyecto": "https://github.com/alpred/meteored-web-www.git"
  }
  ```

---

## 2026.6.25+10

### Changed

- **`mrpack devel -c` — `patch:apply` siempre antes de compilar** (`src/mrpack/clases/devel.ts`):
  anteriormente los patches solo se aplicaban cuando `actualizarTodo` o `init` devolvían
  cambios (frameworks actualizados / instalados). Ahora `aplicarPatches(basedir)` se
  invoca **siempre** al final del bloque de inicialización, antes de arrancar los
  compiladores de los workspaces.

  Esto garantiza que, aunque no haya actualización de frameworks, los patches pendientes
  (detectados por la propiedad `config.patch` en `config.workspaces.json`) se apliquen
  en cada arranque de desarrollo. Si `patch:apply` detecta que el estado ya está al día,
  finaliza de inmediato sin trabajo adicional.

---

## 2026.6.25+9

### Added

- **Nuevo módulo `mrpack config`**: gestor interactivo de `config.workspaces.json`.
  Abre un menú TUI (modo raw, redibujado sin scroll) con dos opciones principales:

  #### Gestionar workspaces

  Submenú con tres acciones:

  | Acción | Descripción |
  |--------|-------------|
  | **Compilar** | Lista de checkboxes (↑↓ + Espacio) de los workspaces gestionables. Marcado → `packd.available` (se compila); desmarcado → `packd.disabled` (no se compila). |
  | **Ejecutar** | Ídem para `devel.available` / `devel.disabled`. |
  | **Generar i18n** | Selector de radio ON/OFF para `config.i18n`. Solo aparece habilitado si el directorio `i18n` existe en el monorepo. |

  **Reglas de visibilidad** (aplicadas también al inicializar con `mrpack init`):
  - Un workspace solo aparece en **Compilar** si `deploy.runtime !== "php"`.
  - Un workspace solo aparece en **Ejecutar** si `build.framework === "meteored"` **y** `deploy.runtime === "node"`.
  - Los workspaces que no cumplen la condición se eliminan de ambas listas al guardar.

  #### Gestionar frameworks

  Submenú con dos acciones:

  | Acción | Descripción |
  |--------|-------------|
  | **Autoupdates** | Selector de radio (`all` / `daily` / `weekly`) para `framework.updates`. El cursor arranca sobre el valor actualmente configurado. |
  | **Sistema de Patches** | Muestra el último patch aplicado (`config.patch`) y permite eliminarlo para forzar que `patch:apply` lo reaaplique en el próximo arranque. La opción "Eliminar patch" aparece deshabilitada si no hay ningún patch registrado. |

  #### Primitivas TUI reutilizables (`clases/config/menu.ts`)

  | Primitiva | Navegación | Uso |
  |-----------|-----------|-----|
  | `seleccionar<T>` | ↑↓, Intro confirmar, Esc/← cancelar | Menús de navegación |
  | `elegirUno<T>` | ↑↓, Intro/Espacio confirmar, Esc/← cancelar | Selectores de radio (◉/○) con descripciones tabuladas |
  | `alternarLista` | ↑↓, Espacio alternar, a/n todos/ninguno, Intro confirmar, Esc cancelar | Listas de checkboxes |

- **`mrpack init` — filtrado consistente de `config.workspaces.json`**: al inicializar o
  regenerar el fichero, se aplican las mismas reglas de visibilidad que en `mrpack config`:
  workspaces con `runtime = "php"` no se añaden a las listas de `packd`, y los de
  `framework ≠ "meteored"` o `runtime ≠ "node"` no se añaden a las listas de `devel`.
  Los `disabled` importados del fichero previo también se filtran por las mismas reglas.

---

## 2026.6.25+3

### Fixed

- `src/mrpack/clases/framework/gestor/acciones.ts` — la verificación de dependencias
  de frameworks (`add()`) ahora se realiza sobre **todos** los frameworks instalados
  antes de ejecutar `yarn install`, en lugar de solo sobre los modificados en el run
  actual (`aModificados`).

  **Causa raíz:** el bloque de resolución de deps solo revisaba `aInstalar`,
  `aActualizar` y `aResetear`. Si un framework ya instalado tenía una dep `@mr/*`
  faltante (p.ej. porque el run anterior se interrumpió antes de instalarla, o porque
  se añadió al package.json del framework sin que este se actualizara en este run),
  esa dep nunca se detectaba antes del `yarn install`, causando un error de dependencias.

  **Solución:** el bucle ahora itera sobre `infos.filter(i => i.instalado)` — todos
  los frameworks presentes en disco — y pasa sus deps a `add()`, que internamente
  descarta los que ya existan en disco y solo descarga los realmente faltantes.

---

## 2026.6.25+2

### Changed

- `src/mrpack/clases/init.ts` — se eliminan las entradas obsoletas `gaxios` y
  `node-fetch` del campo `resolutions`. `mrpack init` ya no inyecta ninguna
  resolución de compatibilidad para estas librerías.

- `package.json` (raíz del monorepo) — eliminada la entrada `resolutions` ya
  que no contiene entradas activas.

### Notes

- El problema con `node-fetch@2.x` (`ERR_STREAM_PREMATURE_CLOSE`) que afectaba a
  Node.js 24.0–24.17 quedó resuelto en **Node.js 24.18**. El shim provisional
  `shims/node-fetch/` introducido durante el desarrollo en 24.17 ha sido eliminado.
  Ver historial de la versión `2026.6.25+1` para los detalles técnicos de las
  incompatibilidades que resolvía.

---

## 2026.6.25+1 *(retirado — Node.js 24.18 resuelve el problema en el runtime)*

### Added *(revertido en +2)*

- `shims/node-fetch/` — shim CJS que re-exporta el `fetch` nativo de Node.js 18+
  con la misma interfaz que esperan `node-fetch@2.x`, `gaxios@6.x` y `teeny-request`.
  Solucionaba cinco incompatibilidades entre `node-fetch@2.x` y Node.js 24.0–24.17:

  | Problema | Causa |
  |----------|-------|
  | `ERR_STREAM_PREMATURE_CLOSE` | Node.js 24 emite este evento en streams Gunzip aunque todos los datos se recibieron; `node-fetch@2.x` rechaza la promesa |
  | `TypeError: responseStream.on is not a function` | Native fetch devuelve `response.body` como WHATWG `ReadableStream`; `teeny-request` y otros esperan Node.js Readable |
  | `Body is unusable: Body has already been read` | `teeny-request@9.x` hace `Object.assign(res.body, {...})` y luego llama `res.text()`; `Readable.fromWeb()` bloqueaba el stream al acceder a `.body` |
  | `RequestInit: Expected signal to be an instance of AbortSignal` | `gaxios@6.x` deep-clona el `AbortSignal` a `{}` con `extend()` |
  | `RequestInit: duplex option is required when sending a body` | Undici exige `duplex:'half'` y no acepta `Node.js Readable` directamente |

---

## 2026.6.24+3

### Fixed

- `bin/mrpack.js`, `bin/mrlang.js` — `MRPACK_ROOT` ahora se calcula desde `__dirname`
  en lugar de depender de `process.cwd()`.

  **Causa raíz:** Yarn PnP puede arrancar los bin-scripts desde el directorio del
  workspace (`@mr/cli/`) en lugar de desde la raíz del monorepo. Con `process.cwd()`
  como fuente de `MRPACK_ROOT`, `this.root` apuntaba a `@mr/cli/` y todas las rutas
  construidas como `${root}/@mr/cli/package.json` se duplicaban, produciendo
  `ENOENT: .../web-www/@mr/cli/@mr/cli/package.json`.

  **Solución:** los bins fijan `MRPACK_ROOT` antes de cargar `lib.js`:
  ```js
  process.env.MRPACK_ROOT = require("path").resolve(__dirname, "../../..");
  ```
  `__dirname` es siempre `@mr/cli/bin`; tres niveles arriba siempre es la raíz del
  monorepo, con independencia del cwd con que Yarn haya invocado el proceso.

---

## 2026.6.24+2

### Fixed

- `.run/update.run.xml`, `.run/push.run.xml`, `.run/tools.run.xml` — convertidos de
  `ShConfigurationType` (shell `/bin/zsh`) a `js.build_tools.npm` para corregir un error
  al ejecutarlos desde JetBrains cuando otro proyecto estaba activo simultáneamente:

  **Causa raíz:** con `ShConfigurationType`, `$PROJECT_DIR$` se resuelve al proyecto
  enfocado en ese momento en JetBrains. Si ese proyecto era otro (p.ej. `mr-tiempo`),
  `yarn mrpack update` se ejecutaba desde ese directorio; el `process.chdir('../..')`
  de `main.ts` aterrizaba dentro de la caché PnP de Yarn en lugar de en `web-www`, y
  todas las llamadas a `yarn` subsiguientes fallaban (`ERR_MODULE_NOT_FOUND`).

  **Solución:** `js.build_tools.npm` con `package-json` explícito ancla siempre el
  proyecto a `$PROJECT_DIR$/@mr/cli/package.json` y usa el intérprete Node configurado
  para el workspace (con PnP y nvm/fnm correctamente inicializados), igual que ya hacían
  `devel.run.xml` y `packd.run.xml`.

### Changed

- `.run/tools.run.xml` — script actualizado de `compile --watch` (rspack) a
  `compile:watch` (esbuild), en línea con la migración de bundler de `2026.6.24+1`.

---

## 2026.6.24+1

### Changed

- `src/esbuild.config.mjs` — el bundler de `@mr/cli` pasa de **rspack** a **esbuild**:
  - Tiempo de compilación: de ~2.8 s a **~0.85 s** (×3.3); esbuild puro tarda ~70 ms,
    el tiempo restante corresponde a `tsc --noEmit` que corre en paralelo.
  - Tamaño de `bin/min/mrpack-run.js`: de ~3.6 MB a **169 kB** (×21 más pequeño).
    La reducción se debe a que `typescript.js` (9 MB de fuente) ya no se bundlea
    inline — se marca como external igual que hacía `rspack.config.mjs`.
  - `target` actualizado a `node24`.
  - Sin chunks intermedios (`plugins/`, `482-run.js`): cada ejecutable queda en un
    único fichero autocontenido.
  - **Type checking en paralelo**: `tsc --noEmit` se lanza simultáneamente con el
    bundling. En modo build, el script falla (`exitCode = 1`) si tsc detecta errores
    de tipos. En modo watch, `tsc --noEmit --watch --preserveWatchOutput` corre como
    proceso hijo independiente mostrando errores en tiempo real.
  - `minify` desactivado en modo watch para acelerar los rebuilds.

- `package.json` — scripts de compilación actualizados:

  | Script | Comando | Descripción |
  |--------|---------|-------------|
  | `compile` | `node src/esbuild.config.mjs` | Build de producción con esbuild + tsc |
  | `compile:watch` | `node src/esbuild.config.mjs --watch` | Watch: rebuild automático + tsc --watch |
  | `compile:rspack` | `yarn rspack --config src/rspack.config.mjs` | Fallback al bundler anterior |

- `package.json` — añadida devDependency `esbuild@^0.28.1`.

---

## 2026.6.17+4

### Changed

- `src/mrpack/clases/workspace/service.ts` — formato del log `output/compilar.md` completamente renovado
  y extensión de funcionalidad respecto a la versión inicial (`2026.6.17+3`):
  - `appendLogCompilar(linea, tipo)` sustituido por `appendChunkLogCompilar(lineas, tipo)`:
    en lugar de añadir una entrada por línea, cada evento `data` del compilador (stdout o stderr)
    genera un único bloque fenced Markdown con todas sus líneas juntas.
  - Cada bloque va encabezado por la hora local en negrita (`**HH:MM:SS**`) seguido del
    bloque de código y un separador `---`.
  - Nuevo método privado `extractFileRefs(lineas)`: detecta referencias a ficheros de código
    (`.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`, `.scss`, `.css`, `.html`) con número de fila y
    columna opcionales, resuelve sus rutas absolutas (teniendo en cuenta que rspack corre desde
    `{root}/@mr/core/dev`), deduplica por ruta resuelta y ordena por nombre/fila/columna.
    - En el `.md`: los ficheros detectados se listan como enlaces relativos al final de cada bloque.
    - En el stdout: las rutas absolutas con `archivo:línea:columna` se imprimen vía `Log.info`
      para que sean clicables directamente desde la consola.
  - Las fechas y horas del `.md` (`iniciarLogCompilar`, `appendChunkLogCompilar`) usan
    **hora local** en lugar de UTC, mediante los helpers estáticos privados `horaLocal(d)` y
    `fechaHoraLocal(d)`.

- `src/mrpack/clases/log.ts` — el timestamp `[HH:MM:SS]` que precede a cada mensaje en la
  consola (`stdout`/`stderr`) usa ahora **hora local** en lugar de UTC:
  - Eliminada la dependencia de `Fecha.generarHora` (de `services-comun`).
  - Nueva función módulo privada `horaLocal(d)` que formatea con `getHours()` / `getMinutes()` /
    `getSeconds()` (métodos locales), con relleno de ceros con `padStart(2, "0")`.
  - `generarFechaLog` llama a `horaLocal(new Date())` en lugar de `Fecha.generarHora(new Date(), false)`.

---

## 2026.6.17+3

### Added

- `src/mrpack/clases/workspace/service.ts` — la salida del compilador en modo `devel -c` se
  persiste ahora en `output/compilar.md` dentro del workspace correspondiente, además de
  seguir mostrándose por consola:
  - Nuevo campo `logCompilarInicio: Promise<void> | undefined` para coordinar la escritura.
  - `iniciarLogCompilar()` — rota los ficheros antes de iniciar cada sesión:
    si existe `compilar-old.md` lo elimina, luego renombra `compilar.md` a `compilar-old.md`
    y crea el nuevo `compilar.md` con la fecha/hora de inicio. Así se conservan siempre
    la compilación actual y la anterior.
  - `appendLogCompilar(linea, tipo)` — añade cada línea de `stdout` tal cual (sin prefijo) y
    cada línea de `stderr` con el prefijo `[ERR] `, en ambos casos sin códigos ANSI.
  - El log se reinicia (sobreescribe) cada vez que el compilador arranca de nuevo.

---

## 2026.6.17+2

### Added

- `src/mrpack/clases/workspace/service.ts` — coordinación de dependencias de compilación en modo `devel -c`.
  Cuando un workspace declara `build.deps` en su `mrpack.json`, su compilador no arranca hasta que todos
  los workspaces de los que depende hayan emitido su primera compilación exitosa:
  - Nuevos campos privados: `depsPendientes: Set<string>`, `compilarListeners: (() => void)[]`,
    `primeraCompilacionEmitida: boolean`.
  - Nuevos métodos públicos: `registrarListenerCompilacion(cb)`, `inicializarDeps(serviciosPorNombre)`,
    `estaListoParaCompilar()`.
  - Nuevos métodos privados: `notificarCompilacionExitosa()`, `depResuelta(depNombre)`.
  - `checkCompilar()` devuelve `false` (con log `Esperando dependencias: …`) mientras `depsPendientes` no esté vacío.
  - El handler `stdout` del compilador detecta las líneas de éxito de rspack (`✓ Built in` / `✓ Compiled in` /
    `compiled successfully`) y dispara `notificarCompilacionExitosa()` una sola vez.
  - El handler `close` del compilador actúa de fallback: si el proceso termina sin haber emitido la señal de éxito,
    también llama a `notificarCompilacionExitosa()` para no bloquear indefinidamente a los dependientes.

- `src/mrpack/clases/devel.ts` — `ejecutarServices` reestructurada en tres fases para activar la coordinación:
  1. **Fase 1:** crear todas las instancias de `Service` (constructor, sin `init()` aún).
  2. **Fase 2:** `inicializarDeps()` para todos en paralelo → conecta el grafo de dependencias.
  3. **Fase 3:** `init()` para todos en paralelo → los compiladores con `build.deps` pendientes esperan automáticamente.

### Changed

- `src/mrpack/modulos/devel.ts` — `mrpack devel` muestra la ayuda si no se pasa `-c` ni `-e`
  (antes arrancaba `run()` sin argumentos útiles).

---

## 2026.6.17+1

### Changed

- `src/mrlang/clases-v2/modulo/translation/literal.ts`, `src/mrlang/clases-v2/modulo/translation/map.ts` y `src/mrlang/clases-v2/modulo/translation/set.ts` — la generacion de valores de tipo `plural` deja de importar reglas desde `make-plural/cardinals` y pasa a construirlas con `pluralBuilder(...)` de `services-comun/modules/traduccion/v2/util/plural-function-builder`, unificando la resolucion de pluralizacion con `Intl.PluralRules` y sus fallbacks.

- `src/mrlang/clases/init.ts` — el `package.json` generado para el workspace de i18n ya no anade `make-plural` en `devDependencies`.

- `bin/hash.md5` — actualizado el hash del binario del CLI tras recompilar con estos cambios.

---

## 2026.6.16+5

### Changed

- `src/mrlang/clases-v2/lang/assets/langs.json` — actualización de mantenimiento del catálogo de idiomas: el código del serbio en alfabeto cirílico se normaliza de `sr-Cyr` a `sr-Cyrl`, y se ajusta también su `path` asociado para mantener la coherencia con el identificador corregido.

---

## 2026.6.16+4

### Fixed

- `src/mrlang/clases-v2/modulo/translation/literal.ts` y `src/mrlang/clases-v2/modulo/translation/set.ts` — los generadores de traducciones ya no mantienen una copia desactualizada de `pascalCase`. Ahora reutilizan `src/mrlang/clases-v2/util/case.ts`, de modo que los identificadores con dígitos conservan el mismo comportamiento corregido en todas las salidas generadas.

---

## 2026.6.16+3

### Fixed

- `src/mrlang/clases-v2/util/case.ts` — `pascalCase` ya no trata los dígitos como separadores al usar su regex por defecto. Ahora conserva fragmentos numéricos dentro de cada palabra, evitando salidas incorrectas al convertir cadenas como `v2` o `api-2026` a PascalCase.

---

## 2026.6.16+2

### Added

- `deployment/std/cloud-run-job.yml` — añadida la variable de entorno `CLOUD_RUN_REGION` para permitir que los jobs de Cloud Run accedan a la región de ejecución.
- `deployment/std/cloud-run-service.yml` — añadida la variable de entorno `CLOUD_RUN_REGION` para permitir que los servicios de Cloud Run accedan a la región de ejecución.
- `deployment/std/kustomizar.sh` — exportación de la variable de entorno `CLOUD_RUN_REGION` para que esté disponible en los manifiestos de despliegue.

---

## 2026.6.16+1

### Fixed

- `deployment/std/kustomizar.sh` — corregida la URI de Cloud Scheduler para ejecutar jobs de Cloud Run: se elimina el sufijo `-${ZONA}` del nombre del job en la ruta (`${KUSTOMIZER}-${SERVICIO}`), alineándolo con el identificador real usado en `jobs/...:run` y evitando invocaciones a recursos inexistentes.

---

## 2026.6.12+2

### Fixed

- **Windows — `spawn yarn ENOENT`**: todos los `spawn` que invocan `yarn` (y otros ejecutables
  instalados como wrappers `.cmd`) ahora pasan `shell: process.platform === "win32"` para que
  `CreateProcess` los encuentre sin necesidad de shell en Linux/macOS. Afecta a:
  `clases/comando.ts`, `clases/yarn.ts`, `clases/workspace/service.ts`,
  `clases/workspace/i18n.ts`, `clases/framework/cliente.ts`, `clases/patches.ts` y `bin/lib.js`.

- **Windows — enlace simbólico `.github` (`EPERM`)**: los enlaces de directorio requieren
  privilegios de administrador en Windows. `clases/init.ts` crea ahora una **junction** en
  Windows (con ruta absoluta) y un symlink relativo en el resto de plataformas. La detección
  del enlace existente usa `readlink()` en lugar de `lstat().isSymbolicLink()` porque las
  junctions devuelven `false` en esa propiedad.

- **Windows — detección de cambios en frameworks (Google Cloud Storage `invalid_grant`)**:
  `paquete/storage.ts` — el método `getZIP()` no tenía lógica de reautenticación; cuando el
  token de ADC expiraba en Windows, la solicitud fallaba con `status 400 / invalid_grant` y el
  error quedaba silenciado (`.catch(() => false)`), haciendo que `checkCambiosLocales` siempre
  devolviera `false`. Solución:
  - Nuevo método estático `esErrorDeAuth()` que reconoce todos los patrones conocidos de error
    de credenciales: `"storage.objects.get"`, `"invalid_grant"`, `"UNAUTHENTICATED"`,
    `"default credentials"` y `"PERMISSION_DENIED"`.
  - Nuevo método estático `login()` con promesa singleton compartida (`_loginPromise`) para
    evitar múltiples procesos `gcloud auth` simultáneos.
  - Nuevo método privado `_getZIPConLogin()` con el mismo patrón de reintento que ya tenía
    `_fetchListaConLogin()`.

- **Node 24 — aviso `DEP0190`**: suprimido en `bin/lib.js` junto al ya existente `DEP0040`
  (pasar un array de argumentos con `shell: true` emite este aviso en Node ≥ 24).

- **Envío de frameworks — autoría git**: `clases/framework/cliente.ts` hace ahora fallback
  escalonado para resolver el autor (`git config user.name` local, luego global y por último
  `GIT_AUTHOR_NAME`/`USERNAME`). Si no encuentra ningún valor, muestra además instrucciones
  explícitas para configurar `git config --global user.name` antes de reintentar.

- **Envío de frameworks — check preventivo de autor**: `clases/framework/gestor/acciones.ts`
  valida la autoría git al inicio cuando hay acciones `enviar`/`enviar+update`, para fallar
  rápido antes de ejecutar instalaciones, updates, resets o recompilaciones.

---

## 2026.6.12+1

### Added

- `paquete/root.ts` — nuevo método público `getAutorArchivo(relativePath)` que recorre el árbol
  del `status.json` y devuelve el `autor` del fichero indicado (o `undefined` si no está
  registrado). Funciona para todos los tipos de fichero, no solo `.ts`.

- `paquete/index.ts` — `getDiffFichero` y `getDiffFicheroDesdeRemoto` devuelven ahora también
  el campo `autor: string`, obtenido del `status.json` del ZIP correspondiente (base o remoto).

- `tabla.ts` — el título del visor de diff muestra el nombre del autor del cambio:
  - Diff local (`enviar`): autor del ZIP base (quien publicó la versión base).
  - Diff remoto (`actualizar`): autor del ZIP remoto (quien introdujo el cambio entrante).
  - Diff side-by-side (`ambos`): autor del lado remoto.

  El nombre del fichero se muestra en magenta brillante y el autor en `·  por <nombre>` en
  cyan/dim a continuación. La funcionalidad cubre todos los tipos de fichero, no solo `.ts`,
  ya que la fuente es `status.json` y no el bloque de autoría del fichero.

### Fixed

- `paquete/root.ts` / `paquete/directory.ts` / `paquete/file.ts` — corregido bug por el que el
  campo `autor` de todos los ficheros modificados quedaba como `"check"` en el `status.json`
  generado al publicar mediante la ruta con snapshot (`checkCambiosLocales` + `push`):

  1. `paquete/directory.ts` — nuevo método `corregirAutoresHashCambio(autor)` que recorre
     recursivamente todos los nodos con `hashCambio === true` y les asigna el autor real.
  2. `paquete/root.ts` — `actualizarAutor(versionBase, autor)` llama ahora a
     `corregirAutoresHashCambio(autor)`, reemplazando el `"check"` provisional dejado por el
     escaneo previo de `checkCambiosLocales`. La ruta sin snapshot no tenía el bug porque
     `calcularHashCambiado(status, autor)` ya recibía el autor real.
  3. `paquete/file.ts` — `inyectarAutoria` actualiza también `this.autor = autor`, de modo
     que los ficheros `.ts` queden correctamente sellados antes de empaquetar.

- `tabla.ts` — la tecla `d` (ver cambios) ya no se activa sobre frameworks no instalados.
  Su `tieneUpdate` podía ser `true` (versión base `0.0.0+0`, siempre detrás del remoto), pero
  sin directorio local la operación no tiene sentido y devolvía una lista vacía.

- `tabla.ts` — `_dibujarLineas` usa ahora **filas físicas** en lugar de líneas lógicas para
  calcular cuánto subir el cursor entre redibujos. Cuando el contenido supera el ancho del
  terminal y las líneas hacen wrap automático, la cuenta de filas lógicas era menor que las
  filas físicas reales: el cursor quedaba corto en uno o más filas y la primera línea del
  dibujo anterior no se sobreescribía, apareciendo "duplicada" en cada interacción. Ahora se
  calcula `ceil(longitudVisible / anchoTerminal)` por línea para obtener las filas físicas
  reales. Se añade también `\r` antes del `Colors.up` inicial para garantizar que el cursor
  está en columna 0 antes de subir, mejorando la consistencia entre terminales.

### Changed

- `tabla.ts` — en el modo `"todos"` (`yarn mrpack framework` sin parámetros), la acción por
  defecto es ahora siempre `nada`. Antes se preseleccionaba `actualizar` cuando había update
  disponible (igual que en el modo `--update`). El modo `--update` mantiene su comportamiento
  de preselección automática según la política `frameworkUpdates`.

---

## 2026.6.11+2-josantoniojimnez

### Fixed

- `src/mrpack/clases/framework/gestor/acciones.ts` — la resolución de dependencias
  `@mr/*` tras operaciones de framework ahora cubre también los paquetes **actualizados**
  (`aActualizar`) y **reseteados** (`aResetear`), no solo los recién instalados
  (`aInstalar`). Una actualización o reset puede introducir nuevas `devDependencies`
  `@mr/*` que antes no existían; si alguna no está presente localmente se descarga e
  instala antes de ejecutar `yarn install`.

---

## 2026.6.11+1-josantoniojimnez

### Added

- `src/mrpack/clases/framework/cliente.ts` — nuevas funciones exportadas para gestión
  de dependencias:

  - **`leerDepsMrFramework(localDir)`**: lee el `package.json` del directorio indicado y
    devuelve la lista de sus `devDependencies` de tipo `@mr/*` convertidas al formato
    argumento de `add()` (`@mr/core/X`, `@mr/user/X`).

  - **`encontrarWorkspacesConDep(basedir, npmName)`**: expande los patrones de workspaces
    del `package.json` raíz y devuelve los directorios que declaran `npmName` en
    `dependencies`, `devDependencies` o `peerDependencies` (excluyendo el propio paquete).

  - **`limpiarDevDepsConsumidores(basedir, npmNames)`**: elimina los npm names indicados
    de las `devDependencies` de todos los workspaces consumidores del monorepo
    (`services/`, `cronjobs/`, `jobs/`, `packages/`). Si `devDependencies` queda vacío,
    lo elimina del objeto.

- `src/mrpack/clases/framework/cliente.ts` — función privada auxiliar
  `encontrarDirsWorkspace(basedir)`: expande los patrones de workspaces del
  `package.json` raíz (`@mr/core/*`, `services/*`, etc.) y devuelve los directorios
  absolutos que contienen un `package.json`.

### Changed

- `src/mrpack/clases/framework/cliente.ts` — `add(basedir, frameworks, visitados?)`:
  - Acepta ahora un tercer parámetro opcional `visitados: Set<string>` para rastrear
    los paquetes ya procesados y evitar ciclos en la resolución de dependencias.
  - Tras cada `pullPackage` exitoso, lee las `devDependencies` `@mr/*` del framework
    recién instalado con `leerDepsMrFramework` y llama recursivamente a `add()` para
    instalar las que falten (y las suyas propias a su vez).

- `src/mrpack/clases/framework/gestor/acciones.ts` — `ejecutarAcciones`:

  - **Resolución de dependencias al instalar**: tras el bloque paralelo de instalaciones
    y antes de `yarn install`, recorre los paquetes recién instalados con
    `leerDepsMrFramework` y llama a `add()` para instalar las dependencias `@mr/*`
    ausentes, con resolución recursiva de sus transitivas.

  - **Validación y limpieza al desinstalar** (reemplaza la lógica anterior):
    1. Construye el mapa inverso de dependencias entre todos los frameworks instalados
       leyendo sus `package.json` en paralelo.
    2. Calcula iterativamente qué frameworks pueden desinstalarse: un framework puede
       desinstalarse si todos los frameworks que dependen de él también se van a
       desinstalar. Se repite hasta estabilidad para propagar bloqueos en cadena.
    3. Muestra aviso `⚠` para los frameworks bloqueados.
    4. Para los que pasan la validación: llama a `limpiarDevDepsConsumidores` para
       eliminar sus entradas de `devDependencies` en `services/`, `cronjobs/`, `jobs/`
       y `packages/`, y a continuación elimina sus directorios.

  - **`necesitaInstall`**: ahora usa `realmDesinstalar.length` (desinstalaciones que
    pasaron la validación) en lugar de `aDesinstalar.length`, evitando un `yarn install`
    innecesario cuando todos los intentos de desinstalación fueron bloqueados.

- `src/mrpack/clases/framework/index.ts` — re-exporta las nuevas funciones
  `leerDepsMrFramework`, `encontrarWorkspacesConDep` y `limpiarDevDepsConsumidores`.

---

## 2026.6.4+1-josantoniojimnez

### Added

- `.vscode/` (dentro de `@mr/cli`) — nuevas configuraciones compartidas de VS Code (`tasks.json` y `launch.json`) integradas para el multi-root workspace. Permiten ejecutar las tareas de `mrpack` y depurar el CLI de manera unificada.

### Changed

- `src/mrpack/clases/init/ignore.ts` — eliminada la exclusión de directorios `.vscode` (`**/.vscode/**`) de la plantilla del `.gitignore` generado, permitiendo compartir cómodamente estas configuraciones de desarrollo entre diferentes proyectos.

---

## 2026.6.3+3


### Added

- `src/mrpack/clases/patches.ts` — nuevo módulo compartido con la función exportada
  `aplicarPatches(basedir)`, que ejecuta `yarn run patch:apply` con `stdio: "inherit"`
  (la salida se muestra en tiempo real durante la ejecución).

### Changed

- `src/mrpack/clases/framework/gestor/acciones.ts` — `ejecutarAcciones` ahora llama
  a `aplicarPatches` de forma automática en dos puntos del flujo, siempre **antes**
  de `recompilarCliente` para que la compilación del CLI incorpore ya los cambios
  introducidos por los patches:
  1. Tras `yarn install` del flujo principal (instalar, actualizar, resetear o desinstalar).
  2. Tras `yarn install` del flujo de resolución de conflictos de merge.

- `src/mrpack/clases/update.ts` — eliminada la función local `patchApply` (que capturaba
  la salida con `Comando` y la imprimía al final). Ahora importa y usa `aplicarPatches`
  desde `./patches`, unificando el comportamiento con el gestor de frameworks.

---

## 2026.6.3+2

### Changed

- `src/mrpack/clases/workspace/service.ts` — `IConfigServices` añade el campo opcional
  `patch?: string` para persistir el último patch aplicado en `config.workspaces.json`.

- `src/mrpack/clases/init.ts` — al regenerar `config.workspaces.json`, ahora conserva
  el cursor `patch` (si existe y cumple formato `RXXX`) en lugar de descartarlo.

---

## 2026.6.3+1

### Changed

- Documentación operativa de monorepo actualizada para explicitar que los workspaces
  `@mr/cli`, `@mr/core/*`, `@mr/user/*` y `framework/*` se consideran **frameworks** y que
  su ciclo de actualización/publicación se realiza con `yarn mrpack framework` y
  `yarn mrpack framework --send`.

---

## 2026.6.1+2

### Added

- `src/mrlang/clases-v2/lang/assets/langs.json` — nuevo catálogo de idiomas con la cadena de
  herencia (`parent_code`) para resolver fallback por jerarquía.

- `src/mrlang/clases-v2/lang/lang.ts` — nueva clase `Lang` para cargar el catálogo en memoria,
  resolver idioma por código y navegar al idioma padre.

### Changed

- `src/mrlang/clases-v2/generate.ts` — en la generación de literales, el valor ya no se resuelve
  solo con `lang` y `defecto`: ahora recorre la jerarquía (`lang` -> `parent` -> ...) antes de
  aplicar el fallback final a `defecto`.

- `src/mrlang/clases-v2/generate.ts` y `src/mrlang/clases-v2/lang/lang.ts` — añadida documentación
  TSDoc en clase, métodos y estructuras usadas por el flujo de generación de traducciones.

---

## 2026.6.1+1

### Fixed

- `deployment/std/kustomizar.sh` — corregida la asignación de la anotación
  `run.googleapis.com/network-interfaces` en `yq`: el valor JSON ya no se inyecta
  con comillas simples (que rompían el lexer de `yq` con `invalid input text`),
  sino vía variable de entorno + `strenv(...)`, evitando errores de parseo cuando
  `network`/`subnetwork` contienen texto válido.

---

## 2026.5.27+3

### Changed

- `clases/manifest/workspace/deployment/lambda/index.ts` — `ManifestWorkspaceDeploymentLambdaLoader`
  actualizado para inicializar y validar la nueva propiedad `vpc`:
  - `default` incluye `vpc: false`.
  - `check()` copia el valor booleano `lambda.vpc ?? false` al resultado normalizado.

---

## 2026.5.27+2

### Added

- `clases/manifest/workspace/deployment/lambda/index.ts` — nuevo loader
  `ManifestWorkspaceDeploymentLambdaLoader` que valida y normaliza la sección `deploy.lambda`
  del `mrpack.json`. Aplica el default `ingress: "internal-and-cloud-load-balancing"` cuando
  el campo no está presente, y descarta valores de `egress`/`ingress` fuera del enum permitido.

### Changed

- `clases/manifest/workspace/deployment/index.ts` — cuando `deploy.target` es `"lambda"`,
  `check()` ahora hidrata `data.lambda` mediante `ManifestWorkspaceDeploymentLambdaLoader`:
  - Si el manifest incluye `lambda`, se valida y normaliza con `check(data.lambda)`.
  - Si no lo incluye, se aplica el valor por defecto con `.default`.

---

## 2026.5.26+1

### Changed

- `clases/framework/index.ts` — eliminado el sufijo redundante `/index` en el re-export del
  gestor (`from "./gestor"`), tras borrar el fichero legado `clases/framework/gestor.ts`.

- `clases/framework/gestor/tabla.ts` — integrada la utilidad compartida
  `utiles/output-capture.ts` para capturar salida externa durante el modo interactivo y
  mostrarla al finalizar la tabla.

### Fixed

- `clases/framework/gestor/tabla.ts` — corregido el redibujado incremental de la tabla:
  `Colors.up(...)` quedaba interceptado y no movía el cursor, provocando que cada pulsación
  imprimiera un bloque nuevo en el scroll. Ahora toda la secuencia de pintado se ejecuta con
  el flag interno de dibujado activo.

- `clases/framework/gestor/acciones.ts` y `clases/framework/cliente.ts` — tras ejecutar acciones
  de `instalar`, `actualizar`, `resetear` o `desinstalar`, se lanza `yarn install` antes de
  una posible recompilación de `@mr/cli`, y también tras resets en la tabla de conflictos.
  Además, `recompilarCliente(...)` acepta `skipInstall` para evitar instalaciones duplicadas.

---

## 2026.5.25+1

### Fixed

- `paquete/index.ts` — `calcularHashCambiado()` ahora llama a `reloadPaquete()` antes de
  modificar `this.paquete`. Sin este reload, si el usuario editaba `package.json` en disco
  (p. ej. añadiendo una dependencia) después de que el CLI cargara el `Paquete`, `savePaquete()`
  sobreescribía esos cambios con el contenido antiguo en memoria antes de escanear el árbol,
  provocando que el hash coincidiera con el remoto y el CLI reportara "no hay cambios" al enviar.

---

## 2026.5.22+2

### Fixed

- `workspace/service.ts` — `checkEjecucion()` ahora comprueba `config.enabled` igual que
  `checkCompilar()`. Cuando el `mrpack.json` del workspace tiene `enabled: false`, el servicio
  ya no se lanza en modo `devel` (antes se ignoraba solo la compilación, pero la ejecución
  seguía arrancando).

---

## 2026.5.22+1

### Fixed

- `paquete/index.ts` — corregido bug en `reset()` por el que, tras restaurar todos los
  ficheros del ZIP vía `resetearVersion()`, se llamaba a `savePaquete()` con el contenido
  antiguo de `this.paquete` en memoria (solo con la versión actualizada), sobreescribiendo el
  `package.json` correcto que `resetCambios` acababa de escribir desde el ZIP.
  Consecuencia: dependencias nuevas o modificadas en el `package.json` remoto (p. ej.
  `"sass-embedded": "^1.99.0"`) desaparecían después de un reset.

  **Solución:** tras `resetearVersion()`, se recarga `this.paquete` desde disco con
  `reloadPaquete()` y se elimina la llamada a `savePaquete()` (el fichero ya está correcto).

---

## 2026.5.21+6

### Added

- `config.workspaces.json` — nueva propiedad `framework.updates` con tres valores posibles:

  | Valor | Comportamiento en `yarn mrpack devel -c` |
  |-------|------------------------------------------|
  | `"all"` *(por defecto)* | Todos los paquetes con update disponible quedan **preseleccionados en `actualizar`** |
  | `"daily"` | Solo se preselecciona `actualizar` si la versión instalada lleva **1 día o más** publicada; en caso contrario, preselecciona `nada` |
  | `"weekly"` | Igual que `daily` pero con umbral de **7 días** |

  Un valor no reconocido en el fichero se normaliza automáticamente a `"all"`.
  La propiedad se escribe automáticamente al ejecutar `mrpack init` si no existía.

- `workspace/service.ts` — nuevo `const enum FrameworkUpdates` (`all` / `daily` / `weekly`) y
  función exportada `sanitizeFrameworkUpdates(value)` que garantiza que cualquier valor leído del
  JSON sea uno de los tres permitidos (convierte el resto a `"all"`).

- `paquete/index.ts` — nuevo método público `getVersionesRemota(): Promise<string[]>` que devuelve
  (y cachea en `_listaCache`) el historial completo de versiones de `stable.txt`. La detección de
  franja temporal en `daily`/`weekly` comprueba si la versión local está en este historial antes de
  evaluar su antigüedad: si no aparece (publicada hace más de 7 días), se preselecciona `actualizar`.

- `framework/gestor.ts`
  - `IPaqueteGestion` — nuevo campo `versionesRemota: string[]` con el historial descargado de
    `stable.txt`.
  - `GestorTabla` — nuevo tercer parámetro `frameworkUpdates` en el constructor
    (defecto `FrameworkUpdates.all`); añadido método privado `debeActualizar(info)` que aplica
    la política elegida.
  - `parsearFechaVersion(version)` — función módulo privada que extrae la fecha UTC del campo
    `YYYY.MM.DD` de una cadena de versión; usada por `debeActualizar`.
  - `actualizarTodo` — nuevo cuarto parámetro `frameworkUpdates`, propagado a `GestorTabla`.

- `devel.ts` — lee `config.workspaces.json` antes de llamar a `actualizarTodo` y pasa
  `framework.updates` (sanitizado) al gestor de frameworks.

---

## 2026.5.21+5

### Added

- `paquete/index.ts` — `stable.txt` pasa de contener una única versión a contener el
  historial de versiones publicadas en los **últimos 7 días**, una por línea, de más reciente
  a más antigua. Al publicar (`subirLatest`), se descarga la lista actual sin caché, se
  antepone la nueva versión, se eliminan duplicados y se descartan las entradas con fecha de
  publicación anterior a los 7 días. La versión actual siempre queda incluida aunque caiga
  justo en el límite.

  Los consumidores existentes siguen recibiendo la primera línea como versión más reciente,
  por lo que el cambio es completamente compatible con ficheros de una sola línea (formato
  anterior).

---

## 2026.5.21+4

### Added

- `deployment/std/kustomizar.sh` — soporte para `deploy.annotations.service` en el
  `mrpack.json` del workspace. Cada clave/valor del mapa se inyecta en
  `metadata.annotations` del manifiesto generado para Cloud Run.

### Changed

- `src/mrpack/clases/manifest/workspace/deployment/index.ts` — el loader de `deploy`
  conserva y propaga la propiedad `annotations` al modelo normalizado del workspace.

---

## 2026.5.21+3

### Added

- `paquete/directory.ts` — nuevo fichero marcador `.mr-nohash`. Cuando existe en un
  directorio del paquete, lista (una entrada por línea) los hijos —archivos o subdirectorios—
  cuya hash **no contribuye** al hash del directorio padre. Los hijos marcados se incluyen
  normalmente en el ZIP al publicar, pero los cambios en ellos no disparan la detección de
  cambios del paquete.

  Ejemplo: colocar `bin/.mr-nohash` con contenido `min` hace que las modificaciones en
  `bin/min/` no generen una nueva versión del paquete.

### Fixed

- `paquete/index.ts` — `savePaquete()` pasaba `safeWrite(…, true)` sin el cuarto parámetro
  `excepcion`. Si el renombrado atómico del fichero temporal fallaba (p.e. por un problema de
  disco transitorio), la función devolvía `false` en silencio y `package.json` quedaba con la
  versión **anterior** a pesar de que el ZIP ya había sido subido a GCS. La siguiente ejecución
  descargaba el ZIP antiguo, detectaba diferencias y marcaba el paquete como pendiente de envío
  de forma indefinida. Corregido pasando `excepcion: true` para que el error se propague.

---

## 2026.5.21+2

### Changed

- `modulos/framework.ts` — añadido flag `-y` / `--yes`. Cambia el comportamiento de
  `--update`, `--reset` y `--send`:

  | Comando | Sin `-y` (nuevo) | Con `-y` (antes era el único comportamiento) |
  |---------|-----------------|----------------------------------------------|
  | `--update` | Tabla interactiva con solo "nada" / "actualizar"; paquetes con update preseleccionados | Actualiza todos directamente sin tabla |
  | `--reset`  | Tabla interactiva con solo "nada" / "resetear"; instalados preseleccionados | Resetea todos directamente sin tabla |
  | `--send`   | Tabla interactiva con solo "nada" / "enviar"; paquetes con cambios preseleccionados | Envía todos directamente sin tabla |

- `clases/framework/gestor.ts`:
  - Añadido tipo `GestorModo` (`"todos" | "update" | "reset" | "send"`) que reemplaza el
    parámetro `soloUpdate: boolean` del constructor de `GestorTabla`.
  - `GestorTabla` adapta `slots`, acciones disponibles, valores por defecto de fila, ancho,
    y shortcuts de teclado (`a`, `r`, `e`) según el modo activo.
  - `enviarTodo(basedir, forzar, reiniciar)` — nuevo parámetro `forzar`. Con `forzar=false`,
    filtra los paquetes con cambios locales y muestra la tabla en modo `"send"`.
  - `resetearTodo(basedir, forzar, reiniciar)` — nuevo parámetro `forzar`. Con `forzar=false`,
    filtra los paquetes instalados y muestra la tabla en modo `"reset"`.

---

## 2026.5.21+1

### Fixed

- `bin/lib.js` — suprimido el warning `[DEP0040] DeprecationWarning: The punycode module is
  deprecated` que emitía Node 24 al arrancar `mrpack`. El origen es la cadena de dependencias
  transitivas `dd-trace` + `@google-cloud/storage` → `node-fetch@2.7.0` → `whatwg-url@5.0.0`
  → `tr46@0.0.3` → `require('punycode')`. Actualizar `tr46@0.0.3` requeriría romper
  `node-fetch@2.x` (dependencia interna de `gaxios` / `teeny-request`), por lo que se
  intercepta `process.emit` al inicio del proceso y se filtra únicamente el código `DEP0040`,
  dejando pasar todos los demás warnings.

- `comando.ts` — cambiado el valor por defecto de `shell` de `true` a `false`. Con `shell: true`
  y args pasados como array, Node 24 emite `[DEP0190] DeprecationWarning: Passing args to a child
  process with shell option true can lead to security vulnerabilities`. Como el comando y los
  parámetros siempre se pasan por separado (array), el shell no es necesario para expandir ningún
  patrón; pasar directamente el ejecutable es la forma segura y recomendada.

- `workspace/service.ts` — cambiado `shell: true` a `shell: false` en el `spawn` de
  `initEjecutar`. Mismo motivo que el cambio anterior: `"yarn"` + `["run", nombre, "run", "devel"]`
  son argumentos limpios que no necesitan expansión de shell.

---

## 2026.5.20+1

### Fixed
- [Jose] `paquete/index.ts` — el `package.json` incluido en el ZIP generado por `subirPaquete`
  contenía todavía la versión **anterior** porque `this.paquete.version` se actualizaba y se
  guardaba a disco **después** de llamar a `subirPaquete`. Los dos bloques `if (!Paquete.SIMULAR)`
  se han fusionado en uno y se ha reordenado la secuencia de operaciones:
  1. `this.version = status.version` (nueva versión en memoria)
  2. `prepararParaPush(autor)` (inyecta autorías en los `.ts`)
  3. `this.paquete.version = this.version` + `savePaquete()` → **`package.json` en disco actualizado**
  4. `subirPaquete(status)` → el ZIP ya contiene el `package.json` con la versión nueva
  5. `subirLatest()`

  Cuando `Paquete.SIMULAR = true`, el bloque `else` actualiza `paquete.version` y llama a
  `savePaquete()` como antes, sin subir nada a GCS.

  Para sanar los paquetes ya publicados con el bug (ZIP con versión vieja en `package.json`),
  basta con ejecutar **actualizar+enviar** desde el gestor interactivo: el pull aplica los
  cambios del ZIP y el push sube un nuevo ZIP con la versión correcta.

---
## 2026.5.19+1

### Added
- [Jose] `paquete/index.ts` — nuevo estado `ConsolaEstado.CONFLICTO` con color magenta
  brillante (morado). Al aplicar un update con conflictos de merge, la línea de progreso
  muestra ahora `[CONFLICTO]` en lugar de `[ERROR    ]`.
- [Jose] `paquete/index.ts` — padding uniforme de **9 caracteres** en todos los estados
  del objeto `STATUS` para que las cajas `[…]` tengan siempre el mismo ancho:
  `[         ]`, `[PENDING  ]`, `[OK       ]`, `[ERROR    ]`, `[CONFLICTO]`.
- [Jose] `cliente.ts` — `recompilarCliente(basedir, hash, reiniciar = true)`: nuevo
  tercer parámetro opcional. Cuando `reiniciar = false`, el CLI se recompila igualmente
  pero el proceso **no se relanza** aunque el binario haya cambiado. Evita el bucle
  infinito cuando se actualiza `@mr/cli` desde `mrpack framework`.
- [Jose] `gestor.ts` — `ejecutarAcciones`, `gestionar`, `actualizarTodo`, `enviarTodo` y
  `resetearTodo` reciben el parámetro `reiniciar = true` y lo propagan hasta
  `recompilarCliente`. El parámetro controla si se permite el reinicio automático del
  proceso tras recompilar el CLI.

### Changed
- [Jose] `gestor.ts` — `ejecutarAcciones`: los mensajes de conflicto/error que antes se
  imprimían con `console.log` directamente dentro del `Promise.all` (descolocando las
  líneas de progreso) se acumulan ahora en un array `avisos[]` y se imprimen todos juntos
  **al final**, una vez que han terminado todas las acciones en paralelo.
- [Jose] `modulos/framework.ts` — todas las llamadas a `actualizarTodo`, `resetearTodo`,
  `enviarTodo` y `gestionar` pasan `reiniciar = false`. Esto garantiza que al invocar
  cualquier variante de `yarn mrpack framework` el proceso **nunca** se reinicia
  automáticamente al actualizar `@mr/cli`, eliminando el bucle de reinicio sin fin cuando
  hay conflictos en la actualización del CLI.

---
## 2026.5.15+next

### Added
- [Jose] `README.md` — añadida referencia al sistema de parches de migración en la sección
  `update`: nota sobre `yarn workspace @mr/core-dev mrpack:patch:apply` y enlace a
  `@mr/core/dev/patches/README.md`.
- [Jose] `README.md` — añadidas dos filas a la tabla de referencia rápida:
  **"Aplicar parches de migración"** (`mrpack:patch:apply`) y
  **"Comprobar parches pendientes (CI)"** (`mrpack:patch`).

### Fixed
- [Jose] `paquete/directory.ts` — `addNuevos` sobreescribía **todos** los `PaqueteFile` del
  árbol (incluidos los ya cargados desde el `status.json` del ZIP) con objetos nuevos cuyo
  `hash` era `""` (DEFECTO). Esto provocaba que `recalcularHash` detectara siempre cambios
  en todos los archivos (`antiguo=""`) y actualizara la autoría de todos los `.ts` en cada
  `send`, aunque su contenido no hubiera variado. Corregido añadiendo la guarda
  `if (this.archivos[file] === undefined)` (ídem para directorios) para que solo se registren
  ficheros realmente nuevos en disco.
- [Jose] `paquete/index.ts` — `savePaquete()` se llamaba **antes** de `subirPaquete()`.
  Si el proceso se interrumpía entre ambas llamadas, `package.json` quedaba con la versión
  nueva pero el ZIP nunca llegaba a GCS; el siguiente `send` buscaba ese ZIP inexistente
  y reconstruía el estado desde cero (todos los hashes a `""`), perpetuando el ciclo de
  falsos cambios. Corregido reordenando para que `savePaquete()` se ejecute siempre
  **después** de `subirPaquete()` y `subirLatest()`.
- [Jose] `paquete/file.ts` — el bloque de autoría (`Editor / Fecha / Hash`) se incluía en
  el cálculo del hash del fichero, de modo que actualizar solo la fecha del comentario
  generaba un hash distinto y forzaba un `send` innecesario. Introducida la función
  `stripAutoria` (patrón `PATRON_AUTORIA`) que elimina el bloque antes de calcular el hash,
  garantizando que solo los cambios reales en el cuerpo del fichero generan una nueva versión.

### Added
- [Jose] `paquete/file.ts` — el bloque de autoría de los ficheros `.ts` incluye ahora el
  campo `* Versión: YYYY.MM.DD+N-autor` con el número de versión completo del paquete
  que se está publicando.
- [Jose] `paquete/file.ts` — el bloque de autoría incluye también el campo `* Anterior: X`
  con la versión que figuraba en `* Versión:` del bloque anterior (si existía), permitiendo
  trazar el historial de versiones directamente en el fichero.
- [Jose] `framework/gestor.ts` — los logs de `tmp/log/` pasan a formato Markdown
  (`.pull.md` y `.push.md`) e incluyen enlaces clickables a los ficheros afectados para abrirlos
  directamente desde el entorno.
- [Jose] `framework/gestor.ts` — añadido `tmp/log/index.md`, regenerado automáticamente
  al escribir cada log, con índice de logs de update/push y enlaces clickables.

---
## 2026.5.14+7

### Fixed
- [Jose] `ejecutarAcciones` — al resetear paquetes la consola creaba una línea nueva por
  cada paquete en lugar de reciclar la línea existente. Añadido `Paquete.setupConsolaParaUpdate`
  antes del `Promise.all` de resets, igual que ya hacían los bloques de instalación,
  actualización y envío.

### Changed
- [Jose] `init.ts` — `initYarnRC` reescrito usando `js-yaml` (`yamlLoad` / `yamlDump`)
  en lugar de manipulación manual de strings (split / indexOf / splice). La función ahora
  parsea el `.yarnrc.yml` a un objeto `IYarnRC` tipado, modifica los campos necesarios y
  serializa de vuelta con `sortKeys: true` y una línea en blanco entre cada clave de
  nivel raíz. Reducción de ~60 líneas a ~35.
- [Jose] `init.ts` — añadida interfaz `IYarnRC` con todos los campos del `.yarnrc.yml`.
- [Jose] `@mr/cli/package.json` — añadidas dependencias `js-yaml@^4.1.0` y
  `@types/js-yaml@^4.0.9`.

### Added
- [Jose] `initYarnRC` asegura ahora también los campos de seguridad
  `checksumBehavior: throw`, `enableStrictSsl: true` y `unsafeHttpWhitelist: []`
  junto con los ya existentes `enableHardenedMode: true` y `npmMinimalAgeGate: 1440`.

---
## 2026.5.14+5

### Fixed
- [Jose] `ejecutarAcciones` — mensajes duplicados al enviar: `enviarTodo` ya imprime
  `"Enviando N paquete(s)..."` antes de llamar a `ejecutarAcciones`, por lo que los
  mensajes `"Enviando frameworks seleccionados..."` y `"Actualizando y enviando
  frameworks seleccionados..."` dentro de `ejecutarAcciones` eran redundantes.
  Eliminados.

### Changed
- [Jose] `ejecutarAcciones` — despacho de acciones refactorizado: el antiguo
  `Map` + 6 pases `filter().map()` (O(6n)) sustituido por un único bucle `switch`
  (O(n)), eliminando creación de estructuras intermedias.
- [Jose] `ejecutarAcciones` — `getAutor()` se llama una sola vez antes de los bloques
  de envío en lugar de dos veces (una por bloque). La llamada solo se realiza si hay
  algún paquete que enviar.
- [Jose] `ejecutarAcciones` — eliminadas las llamadas redundantes a
  `.filter(i => i.instalado && i.versionLatest !== undefined)` en el bloque
  `aEnviarConUpdate`: `tieneEnviarConUpdate` garantiza ambas condiciones y
  `construirInfoPaquetes` establece `versionLatest` siempre que `tieneUpdate = true`.
  Asimismo, el filtro en `aInstalar` se simplifica a `.filter(i => i.instalado)`.
- [Jose] `GestorTabla` — `slots` pre-calculado en el constructor y almacenado como
  `readonly`. `renderAcciones` ya no reconstruye el array en cada frame, reduciendo
  allocaciones durante el renderizado de la tabla.

---
## 2026.5.14+4

### Changed
- [Jose] `framework/gestor.ts` — `GestorTabla` acepta `soloUpdate = false` como segundo
  parámetro del constructor. En modo `soloUpdate`:
  - `accionesDisponibles` devuelve únicamente `[Nada, Actualizar]` por paquete.
  - `renderAcciones` muestra solo los slots `nada` y `actualizar`; se ocultan los de
    `desinstalar`, `resetear` y `enviar`.
  - Los atajos `r` (resetear todos) y `e` (enviar todos) se deshabilitan.
  - El separador horizontal se recalcula con el ancho reducido.
- [Jose] `framework/gestor.ts` — `GestorTabla.run(autoConfirmMs?)`: nuevo parámetro
  opcional de auto-confirmación. Si se pasa (e.g. `5000`), se inicia un temporizador que
  resuelve la promesa con las acciones actuales al expirar. El temporizador se cancela
  al primer keypress y aparece debajo de la tabla como `"Auto-confirma en Ns — pulsa
  cualquier tecla para cancelar"`, actualizándose cada segundo.
- [Jose] `framework/gestor.ts` — `actualizarTodo` sustituye el `checkbox` de
  `@inquirer/prompts` por `new GestorTabla(infos, true).run(5000)`: ahora comparte
  exactamente la misma tabla que el gestor interactivo principal, en modo restringido
  con cuenta atrás de 5 s.
- [Jose] Import de `checkbox` eliminado de `gestor.ts`.

---
## 2026.5.14+3

### Changed
- [Jose] `framework/gestor.ts` — `actualizarTodo(basedir, forzar = false)`: añadido parámetro
  `forzar`. Con `forzar = false` (por defecto) muestra un selector de tipo checkbox con los
  paquetes que tienen update pendiente, todos preseleccionados; si no hay interacción en 5
  segundos se confirma automáticamente. Con `forzar = true` salta el selector y actualiza todo
  directamente (comportamiento anterior de `--update`).
- [Jose] `clases/devel.ts` — `pull(basedir, false)` sustituido por `actualizarTodo(basedir)`:
  reutiliza la misma implementación con selector interactivo y timeout de 5 s.
- [Jose] `clases/update.ts` — `actualizarTodo(basedir)` cambiado a
  `actualizarTodo(basedir, true)`: modo silencioso para `yarn mrpack update`.
- [Jose] `modulos/framework.ts` — `actualizarTodo(this.root)` cambiado a
  `actualizarTodo(this.root, true)`: modo silencioso para `yarn mrpack framework --update`.

### Removed
- [Jose] `framework/paquetes.ts` eliminado: `pull` y `cargarTodosLosPaquetes` quedan
  absorbidos por `actualizarTodo`. Ya no existe implementación duplicada del ciclo de vida
  de actualización de paquetes.
- [Jose] `framework/index.ts` — eliminado el re-export de `pull`.

---
## 2026.5.14+2

### Changed
- [Jose] `clases/update.ts` — sustituida la llamada `pull(basedir, true)` por
  `actualizarTodo(basedir)`: reutiliza el mismo código que `yarn mrpack framework --update`,
  ganando paralelización completa, logs en `tmp/log/` y detección `soloInstalados`.
  El comportamiento observable es idéntico (actualiza todos los frameworks instalados sin
  interacción), pero el flujo interno es compartido.

---
## 2026.5.14+1

### Added
- [Jose] `framework/gestor.ts` — `escribirLog(basedir, info, entradas, logsRaw)`: escribe el
  resultado de cada `applyUpdate` en `{basedir}/tmp/log/{nombre}.log`. El fichero incluye un
  encabezado con la fecha, la versión de origen y la versión destino, el listado de ficheros
  afectados con prefijo `[OK   ]` / `[Error]` y, si los hay, la salida capturada del proceso.
  Si el fichero ya existía se sobreescribe. En consola solo se muestra un aviso con la ruta al
  log cuando hay conflictos de merge.
- [Jose] `paquete/file.ts` — `IUpdateTracker` exportado: interfaz mutable
  `{hayConflictos: boolean; entradas: {archivo: string; estado: "ok" | "error"}[]}` que fluye
  por todo el árbol de ficheros durante `checkCambios` y acumula cada fichero afectado.
- [Jose] `framework/gestor.ts` — parámetro `soloInstalados` en `construirInfoPaquetes`:
  cuando es `true` (usado en `--update`, `--send` y `--reset`) escanea los directorios locales
  en lugar de listar GCS, evitando llamadas de red innecesarias cuando ya se sabe que solo
  interesan los paquetes instalados.

### Changed
- [Jose] `framework/gestor.ts` — `const enum Accion` sustituye al antiguo `type Accion`:
  valores PascalCase (`Nada`, `Instalar`, `Actualizar`, `Resetear`, `Desinstalar`, `Enviar`,
  `EnviarConUpdate`) con strings en minúsculas como valores. Mejora la consistencia y la
  exhaustividad en tiempo de compilación.
- [Jose] `framework/gestor.ts` — `ejecutarAcciones`: todas las fases (bootstrap de instalación,
  instalaciones+actualizaciones, resets, desinstalaciones, envíos directos y `enviarConUpdate`)
  se ejecutan en paralelo con `Promise.all`. La llamada a `interceptOutput` fue eliminada, lo que
  hace posible la paralelización total sin interferencias entre paquetes.
- [Jose] `framework/gestor.ts` — `aEnviar`: se llama a `Paquete.setupConsolaParaUpdate` antes
  del `Promise.all` de envíos directos, de modo que cada paquete recicla su propia línea en
  consola (igual que ya hacían instalar/actualizar).
- [Jose] `framework/paquetes.ts` — paso 5 de `pull` paralelizado: las actualizaciones de
  los paquetes seleccionados se aplican con `Promise.all` en lugar de secuencialmente.
- [Jose] `paquete/index.ts` — `applyUpdate` devuelve `{cambio, conflictos, entradas}` (antes
  solo `{cambio, conflictos}`). Las `entradas` provienen del `IUpdateTracker` tras el merge.
- [Jose] `paquete/root.ts` — `actualizarVersion` devuelve
  `{actualizado, conflicto, entradas}` propagando el tracker completo.
- [Jose] `paquete/file.ts` — `checkCambios` sin `console.log`; `Colors` import eliminado.
- [Jose] `paquete/directory.ts` — `console.log` eliminado de la eliminación de directorios;
  `Colors` import eliminado.
- [Jose] `modulos/auto-doc.ts` — bug corregido: importaba `IConfigEjecucion` de `clases/devel`
  (que tiene `compilar/ejecutar/forzar`) en lugar del tipo correcto del propio módulo.
  `IAutoDoc` ahora solo extiende `IModulo` con `env?: string`; el bloque `parseParams`
  protege contra `undefined` con la rama `else { mostrarAyuda() }`.
- [Jose] `modulos/init.ts` y `modulos/update.ts` — interfaces `IInitConfig`/`IInit` y
  `IUpdateConfig`/`IUpdate` simplificadas: eliminados bloques `options` vacíos con comentarios
  e interfaces implícitas sin miembros.
- [Jose] Regla de estilo añadida al workspace: usar siempre `Tipo[]` en lugar de `Array<Tipo>`.
  El uso incorrecto en `gestor.ts` (`Array<{key: Accion; ancho: number}>`) fue corregido.

### Removed
- [Jose] `modulos/upload.ts` eliminado: el comando `yarn mrpack upload` ya no existe.
  `yarn mrpack framework --send` cubre el mismo caso de uso con mejor comportamiento
  (paralelización, logs de conflictos, detección automática de update previo).
- [Jose] `framework/paquetes.ts` — `push()` y `reset()` eliminadas (código muerto):
  `enviarTodo` en `gestor.ts` ofrece la misma funcionalidad con implementación completa.
- [Jose] `framework/index.ts` — eliminado el re-export de `reset` (ya no existe en `paquetes.ts`).

---
## 2026.5.13+9

### Added
- [Jose] `mrpack framework --send` / `-s`: envía todos los paquetes con cambios locales sin
  interacción del usuario. Si un paquete tiene un update remoto pendiente, primero aplica el
  update (merge 3-way); si el merge no genera conflictos continúa con el envío; si genera
  conflictos omite el envío de ese paquete y continúa con los demás.
- [Jose] `framework/gestor.ts` — `enviarTodo(basedir)`: función exportada que construye el
  mapa de acciones (`enviar` / `enviarConUpdate` / `nada`) de forma automática y delega en
  `ejecutarAcciones`.

### Changed
- [Jose] `framework/gestor.ts` — `tieneEnviar` y `tieneEnviarConUpdate` son ahora `public static`
  para poder ser referenciadas desde `enviarTodo` sin duplicar la lógica de condición.
- [Jose] `modulos/framework.ts` — añadido flag `--send` (`-s`); la firma de `IFrameworkConfig`
  e `IFramework` se amplían correspondientemente; el texto de ayuda incluye la nueva opción.
- [Jose] `README.md` — sección `framework` actualizada con el nuevo flag `-s`/`--send`.

---
## 2026.5.13+8

### Added
- [Jose] `framework/gestor.ts` — nueva acción `"enviarConUpdate"`: proceso de dos pasos que
  primero aplica el update remoto pendiente y, si no se generan conflictos en el merge, envía
  los cambios locales automáticamente. Se muestra en **cyan** en la tabla interactiva con el
  texto `"actualizar+enviar"`.
- [Jose] `paquete/index.ts` — `_prebaked`: cache interna de
  `{status, hayCambios, versionBase}` que se rellena durante `checkCambiosLocales()` y se
  consume en `push()`, evitando una segunda descarga de GCS y un segundo escaneo del árbol de
  ficheros. Se invalida automáticamente tras un `applyUpdate`.
- [Jose] `paquete/index.ts` — `invalidarCacheVersion()`: limpia `_latestCache` para forzar una
  consulta fresca a GCS y poder detectar si otra persona ha publicado entre medias.
- [Jose] `paquete/root.ts` — `actualizarAutor(versionBase, autor)`: recalcula el campo `version`
  a partir de la versión base sin volver a escanear el árbol de ficheros.
- [Jose] `framework/gestor.ts` — verificación de versión remota antes de ejecutar: tras la
  selección del usuario y antes de aplicar las acciones, se consulta la versión remota actual de
  cada paquete marcado para envío. Si ha cambiado, se muestra un aviso `⚠` y se recarga la tabla
  para que el usuario vuelva a elegir.

### Changed
- [Jose] `utiles/merge.ts` — `merge3` devuelve `{text: string; conflict: boolean}` en lugar
  de `string`, permitiendo propagar hacia arriba si la mezcla generó secciones en conflicto.
- [Jose] `paquete/file.ts` — `mezclar()` devuelve `{hash, conflict}`. `checkCambios()` acepta
  un `tracker?: {hayConflictos: boolean}` opcional que se rellena si la mezcla 3-way genera
  conflictos.
- [Jose] `paquete/directory.ts` — `checkCambiosEjecutar` y `checkCambios` aceptan el mismo
  `tracker?` y lo propagan en todas las llamadas recursivas y a `file.checkCambios`.
- [Jose] `paquete/root.ts` — `actualizarVersion` devuelve `{actualizado: boolean; conflicto: boolean}`
  en lugar de `boolean`. Crea internamente el `tracker` y lo pasa a `checkCambios`.
- [Jose] `paquete/index.ts` — `applyUpdate` devuelve `{cambio: boolean; conflictos: boolean}`.
  Si `conflictos === true` el gestor no realiza el push posterior.
- [Jose] `framework/gestor.ts` — `defaultAccion` simplificada: la acción por defecto es
  `"actualizar"` si hay update remoto, o `"nada"` en cualquier otro caso. Las acciones
  `"enviar"` y `"enviarConUpdate"` ya no se preseleccionan automáticamente; el usuario debe
  elegirlas explícitamente (tecla `e` o navegación con `←`/`→`).
- [Jose] `framework/gestor.ts` — `tieneEnviarConUpdate()` sustituye a `enviarBloqueado()`;
  la celda `"enviar"` roja ya no existe: cuando hay update pendiente + cambios locales la acción
  disponible es directamente `"enviarConUpdate"`. La tecla `e` selecciona `"enviarConUpdate"` o
  `"enviar"` según corresponda.
- [Jose] `framework/gestor.ts` — `construirInfoPaquetes` acepta el parámetro opcional
  `checkCambios = true`; los modos no interactivos (`actualizarTodo`, `resetearTodo`) lo pasan
  a `false` para saltarse el costoso ciclo de normalización de hash.
- [Jose] `framework/paquetes.ts` — adaptado para usar `(await paquete.applyUpdate(latest)).cambio`.

---
## 2026.5.13+7

### Added
- [Jose] `mrpack framework --update` / `-u`: actualiza todos los paquetes con versión remota
  disponible sin mostrar el gestor interactivo. Equivale a abrir el gestor con `actualizar`
  preseleccionado en todos los paquetes aplicables y confirmar con Intro.
- [Jose] `mrpack framework --reset` / `-r`: resetea todos los paquetes instalados a su versión
  publicada sin interacción. Equivale a abrir el gestor con `resetear` preseleccionado en todos.
- [Jose] `framework/gestor.ts` — `actualizarTodo(basedir)` y `resetearTodo(basedir)`:
  funciones exportadas que construyen el mapa de acciones automáticamente y delegan en la
  nueva función interna `ejecutarAcciones`.

### Changed
- [Jose] `framework/gestor.ts` — la lógica de ejecución de `gestionar` extraída a la función
  privada `ejecutarAcciones(basedir, infos, accionesArr)` para evitar duplicación entre el
  flujo interactivo y los nuevos modos no interactivos.
- [Jose] `modulos/framework.ts` — añadidos flags `--update` (`-u`) y `--reset` (`-r`);
  la firma de `IFrameworkConfig` e `IFramework` se amplían correspondientemente.
- [Jose] `README.md` — sección `framework` actualizada con la tabla de opciones y ejemplos.

---
## 2026.5.13+6

### Added
- [Jose] `paquete/index.ts` — `checkCambiosLocales()`: detecta si el árbol de ficheros local
  difiere del último estado publicado en GCS, replicando exactamente el proceso de `push`
  (normaliza `package.json` a `"0.0.0+0"`, llama a `crearVersion` y restaura el fichero en `finally`).
- [Jose] `paquete/index.ts` — `calcularHashCambiado(status, autor)`: método privado compartido
  por `push` y `checkCambiosLocales` para evitar duplicar la lógica de normalización del hash.

### Changed
- [Jose] `paquete/index.ts` — `getLatest()` cachea su `Promise` en `_latestCache` para evitar
  una segunda petición a GCS cuando se encadena `checkUpdate()` + `getVersionRemota()`.
- [Jose] `paquete/index.ts` — `anticuado` y `adelantado` refactorizados usando el nuevo método
  estático privado `compararVersiones`, eliminando la duplicación de la lógica de parsing semver.
- [Jose] `paquete/index.ts` — `loadAll` paraleliza el escaneo de los tres directorios
  (`@mr/core`, `@mr/user`, `framework`) con `Promise.all`.
- [Jose] `framework/gestor.ts` — `tieneEnviar` y `enviarBloqueado` requieren `tieneCambiosLocales === true`
  (antes podían activarse sin cambios locales reales).
- [Jose] `framework/gestor.ts` — `construirInfoPaquetes` ejecuta `checkUpdate` y `checkCambiosLocales`
  en paralelo por paquete con `Promise.all`.
- [Jose] `init.ts` — las dos llamadas a `resolverDepsTransitivas` (para `dependencies` y
  `optionalDependencies`) ahora corren en paralelo con `Promise.all`.
- [Jose] `@mr/core/network/server/http/conexion.ts` — `post` acepta también `unknown[]`
  además de `NodeJS.Dict<unknown>`.

### Refactored
- [Jose] `clases/framework.ts` dividido en cuatro submódulos bajo `clases/framework/`:
  - `cliente.ts` — `add`, `remove`, `getClienteHash`, `getClienteMD5`, `checkCliente`,
    `recompilarCliente`, `getAutor`, `pullPackage`.
  - `paquetes.ts` — `cargarTodosLosPaquetes` (privada), `pull`, `push`, `reset`.
  - `gestor.ts` — `listarNombresGCS`, `IPaqueteGestion`, `GestorTabla`,
    `construirInfoPaquetes`, `gestionar`.
  - `index.ts` — barrel que re-exporta todo lo anterior.
  - El fichero `clases/framework.ts` ha sido eliminado; la resolución de módulos de
    TypeScript/Node resuelve `from "./framework"` automáticamente a `framework/index.ts`.
  - Todos los consumidores existentes (`devel.ts`, `update.ts`, `init.ts`,
    `modulos/upload.ts`, `modulos/framework.ts`) funcionan sin cambios.

### Fixed
- [Jose] `framework` — la opción `enviar` aparecía en paquetes sin cambios locales reales.
  La causa era que el hash se comparaba con el `package.json` real (`2026.x.y+N`), pero el
  hash stored en GCS fue calculado con la versión normalizada `"0.0.0+0"`. Corregido con
  `calcularHashCambiado`, que replica exactamente el proceso de `push`.

---
## 2026.5.13+5

### Added
- [Jose] `framework.ts` — columna extra `enviar` en la tabla interactiva de `gestionar()`:
  - La columna solo aparece si al menos un paquete instalado tiene su versión local diferente
    a la remota (local ≠ latest), indicando cambios pendientes de publicar.
  - Por fila: si el paquete tiene cambios y no hay update pendiente → checkbox `○`/`◉` en verde
    seleccionable con la tecla `e`. Si el paquete tiene un update remoto pendiente (`tieneUpdate`)
    → celda `⊘ enviar` en rojo, visible pero no seleccionable.
  - Al confirmar con Intro, los paquetes marcados se envían secuencialmente con `paquete.push(autor)`
    (el autor se obtiene de `git config user.name`).
  - Atajo `e`: alterna el estado de envío del paquete activo (solo si está disponible).
  - El ancho del separador se recalcula incluyendo la nueva columna.

---
## 2026.5.13+4

### Changed
- [Jose] `init.ts` — `resolverDepsTransitivas` acepta nuevo parámetro `campo`
  (`"dependencies"` | `"optionalDependencies"`, por defecto `"dependencies"`), permitiendo
  reutilizar el mismo recorrido recursivo para ambos tipos de dependencias.
- [Jose] `init.ts` — `initWorkspace` propaga también las `optionalDependencies` de los
  paquetes `@mr/*` declarados como devDependencies:
  - Se lanza `resolverDepsTransitivas(..., "optionalDependencies")` con un `Set` de visitados
    independiente del de `dependencies` y se fusiona el resultado en `paquete.optionalDependencies`.
  - Tras fusionar las `dependencies` transitivas en `paquete.dependencies`, se elimina
    `bufferutil` de `paquete.dependencies` si existía (ya sea por propagación transitiva o
    por declaración previa en el propio `package.json`), ya que este módulo nativo solo debe
    aparecer en `optionalDependencies`.
  - Si `paquete.optionalDependencies` queda vacío tras la fusión, se elimina el campo.

---
## 2026.5.13+3

### Added
- [Jose] `framework.ts` — gestor interactivo `gestionar(basedir)` con tabla ANSI completa:
  - Columnas: `tipo` | `nombre` | `instalada` | `disponible` | radio buttons de acción.
  - Paquetes incluidos: `@mr/cli`, `@mr/core/*` (desde GCS), `@mr/user/*` (desde GCS) y
    `framework/services-*` (solo los ya instalados localmente, tipo `legacy`).
  - Radio buttons con slots fijos en orden `nada | actualizar/instalar | desinstalar | resetear`.
    Si ningún paquete tiene la opción `actualizar/instalar`, la columna se oculta completamente.
    Si la opción no aplica a un paquete concreto, se reserva el hueco para mantener la alineación.
  - Acciones disponibles según estado del paquete:
    - `nada`: siempre disponible; es la acción por defecto salvo en paquetes instalados con update.
    - `instalar` / `actualizar`: solo si hay versión remota más reciente disponible.
    - `desinstalar`: solo si está instalado y no es `@mr/cli` ni `legacy`.
    - `resetear`: solo si está instalado.
  - Atajos de teclado globales: `n` → nada en todos, `a` → actualizar en todos, `r` → resetear en todos.
  - Línea de ayuda separada con `│` entre grupos de atajos.
  - Anchos de columna `tipo` y `nombre` calculados dinámicamente (mínimo `"tipo".length` / `"nombre".length`).
- [Jose] `framework.ts` — `listarNombresGCS(subdir, bucket?)`: lista prefijos GCS bajo `@mr/core/` y `@mr/user/`.
- [Jose] `framework.ts` — `construirInfoPaquetes(basedir, bucket?)`: carga en paralelo el estado
  completo de todos los paquetes (versión local + versión remota vía `checkUpdate` / `getVersionRemota`).
- [Jose] `paquete/index.ts` — `Paquete.buildVirtual(npmName, tipo, bucket?)`: crea una instancia sin
  `package.json` local, útil para paquetes no instalados.
- [Jose] `paquete/index.ts` — `Paquete.formatVersion(v)`: expone `maquetarVersion` de forma estática.
- [Jose] `paquete/index.ts` — `get versionPublica()`: getter público para `this.version`.
- [Jose] `paquete/index.ts` — `getVersionRemota()`: llama a `getLatest()` de forma pública.

### Changed
- [Jose] `mrpack/modulos/framework.ts` — eliminadas todas las opciones (`--add`, `--list`, `--remove`,
  `--repository`, `--reset`, `--update`); el comando sin argumentos abre directamente `gestionar()`.
- [Jose] `README.md` — sección `framework` reescrita reflejando el nuevo gestor interactivo:
  tabla de columnas, acciones, navegación, tipos de paquete y atajos de teclado.

---
## 2026.5.13+2

### Added
- [Jose] `framework.ts` — `add(basedir, frameworks[])` implementado:
  - Detecta el tipo de paquete a partir del nombre: `@mr/core/<name>` → `core`,
    `@mr/user/<name>` → `user`, resto → `legacy`.
  - Crea el directorio y el `package.json` mínimo si no existen y llama a `pullPackage`
    para descargar la última versión desde el bucket GCS.
- [Jose] `init.ts` — resolución de dependencias transitivas durante el `init`:
  - Nueva función `resolverDepsTransitivas(root, devDeps, visitados)`: recorre de forma
    recursiva todos los `devDependencies` con nombre `@mr/*`, lee su `package.json`,
    acumula sus `dependencies` de producción y repite el proceso para sus propias `@mr/*`
    devDependencies. Usa un `Set` de visitados para evitar referencias circulares.
  - Nueva función `mrNombreADir(root, nombre)`: traduce `@mr/core-X` → `@mr/core/X`,
    `@mr/user-X` → `@mr/user/X`, `@mr/cli` → `@mr/cli`.
  - Nueva función `versionMasReciente(a, b)`: compara dos rangos semver y devuelve el
    más reciente; si alguno es `*`, prefiere el otro.
  - En `initWorkspace`, tras `checkDependencies`, se llaman las funciones anteriores y se
    fusionan las dependencias propagadas en `paquete.dependencies`.

### Changed
- [Jose] `paquete/index.ts` — `PaqueteTipo.client` renombrado a `PaqueteTipo.user`; el
  repo de los paquetes de tipo `user` pasa de `@mr/client/<name>` a `@mr/user/<name>`.
- [Jose] `paquete/index.ts` — `loadAll` incluye ahora `@mr/user/*` además de `@mr/core/*`.
- [Jose] `framework.ts` — `cargarTodosLosPaquetes` incluye ahora `@mr/user/*`.
- [Jose] `framework.ts` — `list()` case `client` renombrado a `user`; subdir `@mr/client` → `@mr/user`.
- [Jose] `init.ts` — el bootstrap de paquetes en `checkCliente` usa `add()` en lugar de
  los tres bloques manuales de `mkdir` + `safeWrite` + `pullPackage`.
- [Jose] `rspack.config.ts` — si `package.json` devuelve `null`, lanza un `Error` explícito
  con la ruta afectada (antes se propagaba con `?.`).

---
## 2026.5.13+1

### Added
- [Jose] Creado `README.md` del paquete con documentación completa del ejecutable `mrpack`:
  tabla de módulos, opciones por módulo, ejemplos de uso y referencia rápida.
- [Jose] `paquete/index.ts` — nuevos métodos públicos sobre `Paquete`:
  - `checkUpdate()` — comprueba si existe una versión remota más reciente sin descargar el ZIP.
  - `applyUpdate(latest)` — descarga y aplica la actualización con captura de salida (ver Changed).
  - `etiquetaUpdate(latest, padding?)` — genera la etiqueta formateada para el selector de actualización.
  - `setupConsolaParaUpdate(paquetes[])` — configura el display de cursor dinámico para N paquetes.

### Changed
- [Jose] `framework.ts` — rediseño completo del flujo `pull`:
  - **Fase 1 (paralela):** comprueba actualizaciones de todos los paquetes (`@mr/cli` + `@mr/core/*` +
    `framework/*`) simultáneamente, solo descargando `stable.txt` por paquete.
  - **Fase 2 (selector):** muestra un `checkbox` interactivo con los paquetes pendientes; el nombre
    completo con versiones (`name`) se muestra durante la selección, y solo el nombre del paquete
    (`short`) aparece en el resumen tras confirmar. Temporizador de 5 s cancelable al primer keypress.
  - **Fase 3 (secuencial):** aplica actualizaciones una a una, capturando la salida de cada paquete
    en `paquete.logs` para no romper el display de progreso.
  - **Fase 4 (logs):** muestra un resumen `Registros del proceso de actualización` por paquete con
    los mensajes capturados, si los hay.
  - Con `--forzar` se omite el selector y se actualizan todos los paquetes pendientes directamente.
  - Eliminadas las funciones `pullPackage` (helpers internas de la fase de comprobación),
    `pullCore` y `pullLegacy`; `pullPackage` se mantiene exportada para uso de `mrpack init`.
- [Jose] `paquete/index.ts` — `applyUpdate` intercepta `process.stdout.write` y
  `process.stderr.write` durante su ejecución: solo deja pasar la salida originada en `consola()`
  (marcada con el flag `consolaEscribiendo`); el resto se acumula en `this.logs`.
- [Jose] `rspack.config.mjs` — añadidos `typescript` y `ts-checker-rspack-plugin` a los externals
  para evitar que rspack los empaquete y eliminar el warning *"Critical dependency: the request of
  a dependency is an expression"* de `typescript.js`.

---
## 2026.5.6+1

### Added
- [Jose] Documentación JSDoc completa del directorio `manifest/`: interfaces `IManifest`, `Manifest`, `IManifestDeployment`, `ManifestDeployment`, `IManifestDeploymentBuild`, `ManifestDeploymentBuild`, `IManifestDeploymentRun` y `ManifestDeploymentRun`
- [Jose] Creado `manifest/README.md` con esquema JSON, tablas de propiedades, valores por defecto y variables de entorno

### Changed
- [Jose] Refactorizadas las clases solo-static a funciones de módulo para mayor claridad y eficiencia:
  - `yarn.ts`: `class Yarn` → `export function install` / `export function update`
  - `framework.ts`: `class Framework` → funciones exportadas individuales
  - `update.ts`: `class Update` → `export async function init`
  - `devel.ts`: `class Devel` → `export function run`
  - `auto-doc.ts`: `class AutoDoc` → `export function run`
  - `comando.ts`: `class Comando` → `export async function Comando`
  - `log.ts`: `class Log` → `export const Log` (objeto exportado)
- [Jose] Eliminados todos los dynamic imports (`await import(...)`) de `src/mrpack`, reemplazados por imports estáticos
- [Jose] Sustituidos todos los `import * as Namespace` por imports nombrados individuales
- [Jose] `MODULOS` en `mrpack.ts` declarado `as const` para garantizar exhaustividad en tiempo de compilación

### Fixed
- [Jose] El destruturing del `Promise.all` de 3 elementos en `devel.ts` capturaba solo 2 variables; corregido a `[core, framework, packages]`
- [Jose] Servicio con error nunca se reiniciaba: `this.ejecucion` no se reseteaba antes del `setTimeout`; corregido
- [Jose] `webpackChunkName` incorrecto en `modulos/deploy.ts`: `"mrpack/devel"` → `"mrpack/deploy"`
- [Jose] Ayuda duplicada en `auto-doc.ts`: llamada doble a `mostrarAyuda()`
- [Jose] Doble asignación `i18n = i18n = new I18N(...)` en `devel.ts`
- [Jose] Texto de descripción erróneo en `modulos/framework.ts` mostraba `deploy` en lugar de `framework`
- [Jose] Watcher de `config.workspaces.json` en `devel.ts` sin `.catch()`
- [Jose] Proceso hijo en `comando.ts` sin handler `"error"` en el evento del proceso
- [Jose] `if (devel.enabled)` ignoraba `false` explícito en `root/deploy/build.ts`, `root/deploy/run.ts` y `workspace/development.ts`; corregido a `!== undefined`
- [Jose] `root/deploy/run.ts` comprobaba `enabled` dos veces; segunda comprobación corregida a `latest`

### Removed
- [Jose] Eliminado fichero huérfano `clases/service.ts` con interfaces duplicadas
- [Jose] Eliminado bloque Dockerfile PHP duplicado en `workspace/compilar.ts`
- [Jose] Eliminados bloques de código comentado obsoleto en `devel.ts`
- [Jose] Eliminada rama `default` inalcanzable en `mrpack.ts`

---
## 2026.1.7+1
- [Juan Carlos] Soporte a la versión 16 de NextJS.

---
## 2025.9.24+1

### Changed
- [Jose] Soporte multiarquitectura amd64/arm64 para Docker.

---
## 2025.7.28+1

### Updated
- [Juan Carlos] Se añade el patrón `**/coverage/**` al archivo `.gitignore` para evitar que se suba el directorio de cobertura de tests.

---
## 2025.7.23+1

### Updated
- [Jose] En el manifiesto de workspace, cuando se definen los buckets de storage en los que desplegar el código ahora se distingue entre producción y test (por defecto el mismo bucket)

---
## 2025.7.21+1

### Updated
- [Jose] MRPack y MRLang ahora se compilan utilizando RSPack en lugar de Webpack lo que reduce el tiempo de compilación

---
## 2025.5.21+1

### Updated
- [Jose] Update de librerías:
    - [@types/node](https://www.npmjs.com/package/@types/node) 22.15.21
    - [webpack](https://www.npmjs.com/package/webpack) 5.99.9

---
## 2025.5.13+1

### Updated
- [Juan Carlos] Update de librerías:
    - [@types/node](https://www.npmjs.com/package/@types/node) 22.15.17
    - [sass](https://www.npmjs.com/package/sass) 1.88.0
    - [webpack](https://www.npmjs.com/package/webpack) 5.99.8

---
## 2025.5.8+1

### Updated
- [Juan Carlos] Update de librerías:
  - [mysql2](https://www.npmjs.com/package/mysql2) 3.14.1
  - [@types/node](https://www.npmjs.com/package/@types/node) 22.15.16


---
## 2025.3.24+1

### Fixed
- [Jose] Se ha eliminado el contenido de `assets`, `output` y `.next` de los archivos supervisados por watch
- [Jose] Se ha silenciado los warnings cuando se ejecuta en producción/test

### Updated
- [Jose] Update de librerías:
    - [@inquirer/prompts](https://www.npmjs.com/package/@inquirer/prompts) 7.4.0
    - [@tsconfig/node22](https://www.npmjs.com/package/@tsconfig/node22) 22.0.1
    - [@types/node](https://www.npmjs.com/package/@types/node) 22.13.13
    - [mysql2](https://www.npmjs.com/package/mysql2) 3.14.0
    - [sass](https://www.npmjs.com/package/sass) 1.86.0

---
## 2025.3.14+1

### Added
- [Juan Carlos] Se añade soporte a workspaces tipo `scripts` para compilar y ejecutar en desarrollo.

---
## 2025.3.13+1

### Fixed
- [Jose] Se ha corregido una reescritura innecesaria del mrpack.json en cada inicio de compilación
- [Jose] Se ha ignorado los directorios de output, files, assets y .next del filewatcher

---
## 2025.3.12+1

### Changed
- [Jose] Update de librerías:
    - [webpack-manifest-plugin](https://www.npmjs.com/package/webpack-manifest-plugin) 5.0.1
- [Jose] Se ha revisado el archivo `.mr-ignore` dentro de `@mr/cli/bin`
- [Jose] Se ha desactivado la subida descomprimida a los repositorios antiguos

### Fixed
- [Jose] Cuando se añaden credenciales durante la compilación, se crea la ruta del destino por si se encontrara fuera
  del directorio por defecto

---
## 2025.3.10+1

### Changed
- [Jose] Update de librerías:
    - [@inquirer/prompts](https://www.npmjs.com/package/@inquirer/prompts) 7.3.3
    - [@types/node](https://www.npmjs.com/package/@types/node) 22.13.10

---
## 2025.3.7+1

### Changed
[Jose] Limpieza de propiedades vacías en el `package.json` raiz

---
## 2025.3.6+1

### Changed
- [Juan Carlos] Update de librerías:
    - [mysql2](https://www.npmjs.com/package/mysql2) 3.13.0
      [Jose] Añadido soporte a cluster multicliente durante el despliegue (para mrpress)

---
## 2025.3.5+1

### Changed
- [Jose] Se ha añadido la opción `defaultLogsBucketBehavior` a la configuración de despliegue
- [Jose] Se ha simplificado la configuración de despliegue
- [Jose] Si no se encuentra información de kustomización, se ignora el workspace en lugar de generar un error

---
## 2025.2.28+1

### Changed
- [Jose] Update de librerías:
    - [terser-webpack-plugin](https://www.npmjs.com/package/terser-webpack-plugin) 5.3.12

---
## 2025.2.27+1

### Changed
- [Jose] Refactorizada la propiedad deploy.kustomize de mrpack.json para soportar próximos cambios

---
## 2025.2.26+1

### Updated
- [Jose] Añadidas dependencias:
    - [dotenv](https://www.npmjs.com/package/dotenv) 16.4.7

### Changed
- [Jose] Se ha refactorizado los scripts de despliegue
    - Ahora se puede compilar y no desplegar, desplegar sin compilar, forzar una nueva versión de despliegue y
      actualizar el despliegue a la versión más reciente

---
## 2025.2.24+1

### Updated
- [Juan Carlos] Update de librerías:
    - [@google-cloud/storage](https://www.npmjs.com/package/@google-cloud/storage) 7.15.2
    - [sass](https://www.npmjs.com/package/sass) 1.85.0
    - [sass-loader](https://www.npmjs.com/package/sass-loader) 16.0.5
    - [webpack](https://www.npmjs.com/package/webpack) 5.98.0

---
## 2025.3.5+1

### Changed
- [Jose] Se ha añadido la opción `defaultLogsBucketBehavior` a la configuración de despliegue

---
## 2025.2.28+1

### Changed
- [Jose] Update de librerías:
    - [terser-webpack-plugin](https://www.npmjs.com/package/terser-webpack-plugin) 5.3.12

---
## 2025.2.27+1

### Changed
- [Jose] Refactorizada la propiedad deploy.kustomize de mrpack.json para soportar próximos cambios

---
## 2025.2.26+1

### Updated
- [Jose] Añadidas dependencias:
    - [dotenv](https://www.npmjs.com/package/dotenv) 16.4.7

### Changed
- [Jose] Se ha refactorizado los scripts de despliegue
    - Ahora se puede compilar y no desplegar, desplegar sin compilar, forzar una nueva versión de despliegue y
      actualizar el despliegue a la versión más reciente

---
## 2025.2.24+1

### Updated
- [Juan Carlos] Update de librerías:
    - [@google-cloud/storage](https://www.npmjs.com/package/@google-cloud/storage) 7.15.2
    - [sass](https://www.npmjs.com/package/sass) 1.85.0
    - [sass-loader](https://www.npmjs.com/package/sass-loader) 16.0.5
    - [webpack](https://www.npmjs.com/package/webpack) 5.98.0

---
## 2025.2.4+1

### Added
- [Jose] Se ha añadido manifiesto raiz de proyecto, orientado a configurar la construcción y despliegue del proyecto para producción/test de cara a la herramienta ci/cd

### Changed
- [Jose] Se ha limpiado las variables del proceso de despliegue
- [Jose] Se ha eliminado la necesidad de (des)autorizar antes de desplegar

---
## 2025.1.31+1

### Changed
- [Jose] Refactorizado el directorio `@mr/cli/manifest` a `@mr/cli/manifest/workspace` para dejar espacio a otros tipos de manifest
  - Se mantiene el la importación desde `@mr/cli/manifest` ya que solo será interesante exportar el manifiesto de workspaces

---
## 2025.1.30+1

### Changed
- [Jose] Se ha cambiado la estructura de la configuración de los workspaces, ahora en lugar de definirse dentro del archivo package.json se definen dentro del archivo mrpack.json ubicado en la raiz de cada workspace
  - Se puede obtener la referencia de la estructura de los archivos `mrpack.json` en [manifest/workspace/index.md](manifest/workspace/index.md)

---
## 2025.1.24+1

### Changed
- [Jose] Añadida estructura de nuevo archivo de manifiesto para los workspaces
- [Jose] Se ha cambiado las dependencias de mrpack para hacer la antigua interfaz Legacy
- [Jose] Se exporta la interfaz y clases para el nuevo manifiesto para poder leer el manifiesto desde los workspaces

---
## 2025.1.20+1

### Changed
- [Jose] Se ha separado los workspaces de `servicios` de los workspaces de `cronjobs`, ahora cada uno puede estar en su respectivo directorio
  - Por el momento pueden convivir mezclados tanto en el directorio `services` como en el directorio `cronjobs`

### Breaking Changes
- [Jose] El argumento pasado al Dockerfile `ws` se ha cambiado a `WS` (en mayúsculas). Si se ha creado un custom Dockerfile entonces hay que modificarlo en consecuencia

---
## 2025.1.16+5

### Updated
- [Juan Carlos] Update de librerías:
  - [chokidar](https://www.npmjs.com/package/chokidar) 4.0.3

---
## 2025.1.9+1

### Updated
- [Jose] Update de librerías:
    - [@google-cloud/storag](https://www.npmjs.com/package/@google-cloud/storag) 7.15.0
    - [@inquirer/prompts](https://www.npmjs.com/package/@inquirer/prompts) 7.2.1
    - [webpack-cli](https://www.npmjs.com/package/webpack-cli) 6.0.1
---
## 2024.12.16+1

### Updated
- [Jose] Update de librerías:
    - [@types/node](https://www.npmjs.com/package/@types/node) 22.10.2
    - [sass](https://www.npmjs.com/package/sass) 1.83.0

---
## 2024.12.10+1

### Updated
- [Jose] Update de librerías:
    - [@inquirer/prompts](https://www.npmjs.com/package/@inquirer/prompts) 7.2.0
    - [webpack](https://www.npmjs.com/package/webpack) 5.97.1

---
## 2024.12.4+1

### Changed
- [Jose] El archivo tsconfig.json ya no depende de services-comun
- [Jose] Añadida librería:
    - [@tsconfig/node22](https://www.npmjs.com/package/@tsconfig/node22) 22.0.0
- [Jose] Los binarios del `cli` ahora también se comparten cuando se sube una nueva versión
- [Jose] Se ha añadido la posibilidad de marcar ficheros/directorios como binarios para que no se mezclen sino que se sustituyan

### Updated
- [Jose] Update de librerías:
    - [sass](https://www.npmjs.com/package/sass) 1.82.0
    - [sass-loader](https://www.npmjs.com/package/sass-loader) 16.0.4

---
## 2024.12.3+1

### Updated
- [Jose] Update de librerías:
    - [sass](https://www.npmjs.com/package/sass) 1.81.1
    - [webpack](https://www.npmjs.com/package/webpack) 5.97.0

---
## 2024.11.28+1

### Updated
- [Jose] Update de librerías:
    - [@types/node](https://www.npmjs.com/package/@types/node) 22.10.1

---
## 2024.11.26+3

### Changed
- [Jose] Ahora se autoselecciona la versión LTS de node al abrir la consola

---
## 2024.11.26+1

### Updated
- [Jose] Update de librerías:
    - [@types/node](https://www.npmjs.com/package/@types/node) 22.10.0

---
## 2024.11.25+1

### Updated
- [Jose] Update de librerías:
    - [@types/node](https://www.npmjs.com/package/@types/node) 22.9.3
    - [typescript](https://www.npmjs.com/package/sass) 5.7.2

---
## 2024.11.18+1

### Changed
- [Jose] Se ha modificado los scripts internos del Cli
  - El script de actualización ya no da error

---
## 2024.11.15+1

### Changed
- [Jose] Revisado el loader de las herramientas para que detecte errores en el ejecutable y fuerce la recompilación

### Fixed
- [Jose] Fijada la librería [@elastic/elasticsearch](https://www.npmjs.com/package/@elastic/elasticsearch) a la versión `8.15.2` dado que la versión nueva `8.16.0` da errores de tipado

### Updated
- [Jose] Update de librerías:
    - [sass](https://www.npmjs.com/package/sass) 1.81.0

---
## 2024.11.14+1

### Changed
- [Jose] Correcciones visuales

---
## 2024.11.13+27

### Changed
- [Jose] Mejoras visuales del Cli

---
## 2024.11.13+26

### Fixed
- [Jose] Se han corregido muchos errores a la hora de actualizar el packaje.json del propio Cli

---
## 2024.11.13+1

### Updated
- [Jose] Update de librerías:
  - [sass](https://www.npmjs.com/package/sass) 1.80.7

---
## 2024.11.12+6

### Added
- [Jose] Añadida opción para listar frameworks
  ```bash
    yarn mrpack framework --list=<client|core|legacy> [--repository={bucket}]
  ```

---
## 2024.11.12+1

### Fixed
- [Jose] Ya se puede resetear el Cli
  - Cuando se resetea el Cli se comprueba si la versión compilada se corresponde con el código fuente actual y se reinicia el reseteo en caso de tener una versión nueva, así se hará el reseteo con una versión compilada actualizada
- [Jose] Cuando se actualiza el Cli, solo se reinicia el proceso si la nueva versión compilada ha cambiado respecto a la versión compilada anterior
- [Jose] Ya se envían, actualizan y resetean todos los FW con el código nuevo

---
## 2024.11.11+6

### Fixed
- [Jose] Corregida la detección de versión anterior para incrementar la versión

---
## 2024.11.11+5

### Fixed
- [Jose] Ahora se comprueba que el cli está compilado con el código actual evitando que el código se quede anticuado al actualizar el código por el commit de otra persona en git
- [Jose] Se ha añadido soporte varios formatos de frameworks (root, core, client y legacy)

---
## 2024.11.11+4

### Fixed
- [Juan Carlos] Corregido error al generar traducciones. Cuando no existía el idioma, en lugar de coger las traducciones del padre, se estaban cogiendo las "defecto".

---
## 2024.11.11+1

### Added
- [Jose] Se ha implementado la corrección de errores de GIT relacionados con cambios entre mayúsculas y minúsculas

---
## 2024.11.7+1

### Changed
- [Jose] Se ha reimplementado el PULL y PUSH del Cli:
  - Ahora se puede indicar el bucket al que sincronizar
  - Ahora en el bucket se almacenan copias versionadas en formato zip
  - Ahora al hacer un PULL se descarga la última versión del bucket además de la versión actual sin modificar para verificar los cambios a la hora de hacer el merge
  - Ahora se puede hacer PUSH y PULL en Windows (Beta), de momento solo para el caso del Cli
  - Ya no se utiliza el comando gsutil para interactuar con el almacén de Google Cloud
  - De momento se mantiene el PUSH antiguo para el cli, para que los proyectos puedan actualizarse al nuevo Cli
  - Se ha desactivado la opción de Reset para el caso del Cli
  - Se ha desactivado las opciones de Add y Remove para añadir y eliminar frameworks
  - Las releases ahora incluyen el nombre de git de quien la sube
  - Eliminada la necesidad de mantener en el repositorio el archivo status.json
  - Cuando se compila el proyecto, ahora se da la opción de no actualizar el Cli si hay una nueva versión
  - Se cambia `node:fs.watch` por `chokidar.watch` ya que mejora el rendimiento
  - Se ha renombrado el script para regenerar el Cli, para diferenciarlo del compilador de los proyectos

---
## 2024.10.30+1

### Fixed
- [Jose] Corregida la detección erronea de cambios en i18n que regeneraba las traducciones sin parar

---
## 2024.10.29+1

### Added
- [Jose] Añadida documentación de opciones de `mrpack` en el archivo [`scripts.md`](./scripts.md)
- [Jose] Añadida opción para resetear los frameworks a la versión publicada (descarta los cambios locales)
  ```bash
    yarn mrpack framework --reset
  ```

### Changed
- [Jose] Forzado el tipado de `node` a la versión `^22`

### Deleted
- [Jose] Eliminado el atajo `Doctor` que no se utilizaba
    - Se sigue pudiendo invocar con el comando `yarn run doctor`

### Fixed
- [Jose] Corregido error que hacía los nuevos archivos se interpretaran como directorios por lo que daban error al descargar

### Updated
- [Jose] Update de librerías:
    - [@types/node](https://www.npmjs.com/package/@types/node) 22.8.2

---
## 2024.10.28+1

### Fixed
- [Jose] Corregido error a la hora de detectar cambios en directorios
- [Jose] Corregido reseteo de versión al compilar

---
## 2024.10.25+1

### Fixed
- [Jose] Correcciones varias de estabilidad

---
## 2024.10.24+1

### Fixed
- [Jose] Correcciones varias de estabilidad

---
## 2024.10.23+1

### Added
- [Jose] Se ha migrado las herramientas, la configuración de compilación y la información para desplegar desde el viejo workspace `framework/services-comun`
    - Las clases utilizadas en este workspace no se exportan fuera del mismo, son privadas por lo que no son accesibles desde el resto de workspaces
    - Las herramientas no se almacenan compiladas en el repositorio, si se intentan lanzar antes de compilarlas primero se autocompilan por si mismas
