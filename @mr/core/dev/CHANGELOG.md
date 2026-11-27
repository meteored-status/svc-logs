# [Changelog](https://keepachangelog.com/en/1.1.0/)

---

## 2026.11.27 09:49 — [Jose]

### Added

- **`build.legacyDecorators` en `mrpack.json`** (`IManifestBuild`, `ManifestBuild`): con `true`, el `swc-loader` del bundler
  rspack compila los decoradores con la semántica legacy de TypeScript (`legacyDecorator: true`, `decoratorVersion: "2021-12"`)
  para los workspaces que dependen de ella. Por defecto `false`: decoradores del estándar (`2023-11`), como hasta ahora. Se
  aplica al bundle principal y a los `bundle.web[]`. Solo afecta a `bundler: "rspack"`; esbuild sigue el
  `experimentalDecorators` del tsconfig. `toJSON()` lo omite cuando es `false`. `Module()` y la configuración de rspack
  reciben `legacyDecorators`.

### Fixed

- **`bundler/rspack/module.ts`: se restaura `decoratorVersion: '2023-11'` en el `swc-loader`.** El envío 2026.11.27+2
  (desde svc-ads) lo había quitado sin entrada en el CHANGELOG, junto con un reformateo de Prettier del fichero entero.
  Sin él, swc compila los decoradores con su versión por defecto (la antigua, la de `experimentalDecorators`) en todos
  los bundles rspack. Se recupera también el formato anterior (llaves sin espacios, firma de `Module()` en una línea).

## 2026.11.24 09:29 — [Jose]

### Fixed

- **WS001 (`sync-mr-devdeps`) metía `"@mr/core": "workspace:*"` en `@mr/cli`** al actualizar o resetear el framework, y
  `yarn install` fallaba hasta borrarla a mano. Daba por import cualquier línea que empezase por `export`, y de
  `export const RUTA_EMISOR_INSTRUMENTATION = "@mr/core/workload/heartbeat/next/index.ts"` sacaba el paquete `@mr/core`, que no
  existe. Ahora solo cuenta la cadena que va tras `from`, `import`, `import(` o `require(` en el código —no la escrita dentro de una
  plantilla, como el `instrumentation.ts` o el `eslint.config.mjs` que genera `mrpack init`, ni la de un comentario— y solo declara
  paquetes que existen como workspace del monorepo. Pasada por svc-status: no añade nada. Pruebas en `spec/sync-mr-devdeps.spec.ts`.

---

## 2026.11.16 09:31 — [Jose]

### Changed

- `.claude/.mr-ignore` excluye también `scheduled_tasks.lock`: el lock de tareas programadas (`/loop`, cron) que Claude Code
  escribe en el `.claude/` del proyecto, y que por el symlink cae en `@mr/core/dev/.claude/`. Si la sesión no lo borra al salir,
  sin esto viajaba en `mrpack framework --send` a todos los monorepos.

---

## 2026.11.13 08:48 — [Jose]

### Changed

- **Base de TypeScript: `@tsconfig/node24` → `@tsconfig/node26`** (`tsconfig/node.json` y `bundler/rspack/tsconfig.json`), a juego
  con Node 26 en tiempo de ejecución. Cambia el `target` heredado (`es2024` → `es2025`); el `lib` no, porque `tsconfig/node.json` lo
  fija. La base nueva ya no trae `"strict": true` ni `moduleResolution`: `strict` lo pone por defecto TypeScript 6, y con TypeScript 5
  ni siquiera se compila (no conoce `target: es2025`), así que no hay un caso en que se pierda en silencio. Comprobado con `tsc --noEmit`
  en todos los workspaces de svc-status: los mismos errores que con la base anterior. También `@tsconfig/recommended` 1.0.14 y
  `prettier` 3.10.1.

## 2026.10.20 13:12 — [Alex]

### Changed

- **Pub/Sub, lista de comprobación al declarar** (`.github/copilot-instructions.md`): nuevo paso para **adaptar en la misma tarea los
  tests que ya usen Pub/Sub** (mocks e imports a `utiles/pubsub`, aserciones contra las constantes de `nombres.ts`, e2e reescritos
  para usar solo el emulador y comprobar `/admin/pubsub/`, y ejecutarlos). Y cómo probar un consumidor publicando directamente en el
  emulador, con el aviso de que un push que falla se reintenta cada 1–2 s y de vaciar las colas con `pubsub -r` al acabar.

## 2026.10.20 12:10 — [Alex]

### Changed

- **Pub/Sub: dónde van los nombres.** Convención fija en todos los repos: `modules/utiles/pubsub/nombres.ts` (solo constantes de
  nombres de topics y suscripciones del workspace, sin imports salvo `import type`) y `modules/utiles/pubsub/index.ts` (los
  clientes). Nada de ficheros sueltos en `utiles/`, y lo que da un framework (`TOPIC`, `SUBSCRIPTION(...)`) o no es de Pub/Sub se queda
  donde está. En la sección «Pub/Sub: topología local» de `.github/copilot-instructions.md` y en el README.
- **Lista de comprobación al declarar** en `.github/copilot-instructions.md`: un `mrpack.pubsub.ts` por cada workspace que publique o
  consuma (también los que escuchan a la IA y los webhooks push), filtros por atributo cuando el código publica con atributos, nombres
  y filtros que no estén en el código consultados en GCP (`gcloud … list`, solo lectura) en vez de inventados, y `pubsub -s` al
  terminar.

## 2026.10.19 13:42 — [Jose]

### Fixed

- **`CONTRIBUTING.md` solo contaba el despliegue GKE**: los pasos Kustomizar y Desplegar describen ahora también
  las lambdas de Cloud Run (`lambda-<zona>.sh` con `gcloud run … replace`), avisa de que ese despliegue es
  declarativo y enlaza al README de `@mr/cli/deployment`.

## 2026.10.19 12:40 — [Alex]

### Added

- **Topología local de Pub/Sub (`pubsub/`)**: cada workspace declara en un `mrpack.pubsub.ts` en su raíz los topics que
  publica y las suscripciones que consume, importando las mismas constantes que usa el código (nombres y
  `SERVICES.servicio(EService.x).base` para los puertos push), y `mrpack` las fusiona y las da de alta en el emulador.
  - `@mr/core-dev/pubsub/declaracion` (módulo **puro**, sin imports de Node): `definirPubSub`, `validarDeclaracion` (estricta:
    claves desconocidas, nombres de recurso, filtro vacío, `push.base`, `push.ruta`, `ackDeadline` 10–600, repetidos),
    `fusionar`, `endpointPush`, `compararSuscripcion` / `describirDiferencias` y los tipos de la declaración y la topología.
  - `@mr/core-dev/pubsub/config`: `resolverConfigEmulador` (entorno > bloque `pubsub` de `config.workspaces.json` > defecto) y
    `leerConfigEmulador`.
  - `@mr/core-dev/pubsub/descubrir`: `buscarDeclaraciones(raiz)`.
  - `@mr/core-dev/pubsub/emulador`: `EmuladorPubSub` (REST con `fetch`, sin librerías de Google): `aplicar` en modo
    `arranque` o `vigilancia`, `estado`, `purgar`, `limpiar`, `publicar`, `listar`, `disponible`. Marca lo que crea con las
    labels `mrpack-repo` y `mrpack-workspace` (el emulador las conserva) y nunca toca lo que no está en la topología.
  - `pubsub/evaluar.mjs`: empaqueta y evalúa los `mrpack.pubsub.ts` con esbuild y los `define` de desarrollo, y escribe
    `{"declaraciones": [...]}` en stdout (`yarn workspace @mr/core-dev node pubsub/evaluar.mjs <raiz> <workspace>...`).
- **Pruebas del workspace**: `spec/pubsub.spec.ts` (`node:test`), `tsconfig.spec.json` y script `test`
  (`yarn workspace @mr/core-dev test`). Compila a ESM, con `rewriteRelativeImportExtensions`, porque el paquete es `"type": "module"`.
- **Instrucciones de agente**: sección «Pub/Sub: topología local (`mrpack.pubsub.ts`)» en `copilot-instructions.md` y las
  líneas de `AGENTS.md` sobre `devel -p` y `mrpack pubsub`.

### Changed

- **`getDefine()` sale de `bundler/esbuild/esbuild.config.mjs` a `bundler/esbuild/define.mjs`**: el config compila al
  importarse y `evaluar.mjs` necesita solo los `define`. El comportamiento del bundler no cambia.

### Fixed

- **`EmuladorPubSub.aplicar` / `purgar` aceptan el 409 al crear una suscripción** (dos `mrpack devel -p` del mismo repo a la vez, o
  `pubsub -r` con una vigilancia en marcha, chocaban y el segundo abortaba el arranque). En `aplicar`, tras un 409 se vuelve a leer la
  suscripción y se compara, sin recrearla: `existia` si es igual, `difiere` si no. En `purgar`, un 409 tras el `DELETE` se da por bueno.
- **`aplicar` respeta al dueño**: una suscripción existente con la label `mrpack-repo` de **otro** repo y distinta de la declarada ya no
  se recrea ni se modifica en ningún modo; se informa `difiere` con «declarada también por el repo X». Los topics **deducidos** se crean
  sin labels, para que `limpiar` de un repo nunca borre un topic que es de otro.
- `EmuladorPubSub` codifica los nombres con `encodeURIComponent` en las rutas REST y cancela el cuerpo de las respuestas que no lee.
- `puertoPush(push)` (nueva, en `pubsub/declaracion`): el puerto de una suscripción push, resolviendo el del protocolo cuando `URL.port`
  es `""`; `endpointPush` la usa y `mrpack pubsub -s` también.
- **`pubsub/evaluar.mjs`**: pasa `build.database.test` del `mrpack.json` del workspace a `getDefine` (como el build de desarrollo), y los
  errores de esbuild incluyen sus `notes`; si no resuelve `@mr/core-dev/...` añade la pista de `devDependencies` + `yarn install`.

## 2026.10.19 09:40 — [Jose]

### Added

- **`deploy.lambda.labels`** (`IManifestDeploymentLambdaLabels`): labels `dpto` y `producto`, opcionales, de
  los despliegues `lambda`. La que falte se toma de la label homónima del proyecto de GCP; lo aplica
  `kustomizar.sh` de `@mr/cli`.

## 2026.10.8 09:20 — [Jose]

### Fixed

- **`AGENTS.md` describía otro monorepo y un `config.workspaces.json` antiguo**: nombraba `web-www`,
  `yarn@4.16.0` y rutas `services/www-*`, y las claves `packd.available`/`packd.disabled`, sustituidas por
  `workspaces.<grupo>.<nombre>.compilar`. Ahora remite al `package.json` raíz y a `yarn mrpack config`.
- **`AGENTS.md` y `copilot-instructions.md` se contradecían con `patch:apply`**: el primero mandaba lanzarlo
  siempre tras `update`, y `mrpack update` ya lo aplica cuando cambia un framework. Queda la versión del código.
- **`AGENTS.md` decía que solo `services-comun` tiene pruebas**; hay más workspaces con script `test`.
- **El ejemplo «correcto» de estructura de clases** usaba `this._nombre` sin declararlo ni inicializarlo.

### Changed

- **Instrucciones de agente más cortas** (~900 tokens menos por sesión y subagente): fuera las narraciones
  históricas (`haiku-mechanic`, contadores del `CHANGELOG`, traslados de `mrlang` y `Seccion`), el precio de
  Fable como cifra y el detalle de implementación ya documentado en los README y CODEMAP.
- **La configuración de confirmación de los subagentes caros** pasa de `delegacion-multimodelo.md` al
  `README.md`; en la política queda una referencia de dos líneas.

## 2026.10.7 16:47 — [Juan]

### Fixed

- **`.github/copilot-instructions.md` llevaba marcas de conflicto** (`||||||| BASE` … `>>>>>>> REMOTE`) y el
  apartado de «Nomenclatura» y «Líneas en blanco» repetido, publicados por error en la 2026.10.7+2. Los dos lados
  eran idénticos: se quitan las marcas y la copia.

## 2026.10.6 08:41 — [Jose]

### Fixed

- **rspack: los workspaces solo navegador quedaban sin salida**: con `deploy.runtime: browser` y sin
  `build.bundle.entries`, el bundle principal compilaba vacío y, al compartir `output/bundle` con `clean: true`,
  borraba lo que escribían los bundles web. `rspack.config.ts` ya no genera esa configuración en ese caso.

## 2026.10.1 14:16 — [Jose]

### Added

- **`deploy.lambda.authentication`** (`IManifestDeploymentLambda`), opcional y por defecto `true`. Con
  `false`, el servicio de Cloud Run se puede invocar sin autenticación («Allow public access» en la
  consola); lo aplica `kustomizar.sh` de `@mr/cli`. Solo servicios, no jobs.

## 2026.10.1 13:29 — [Jose]

### Changed

- **`manifest/README.md` documenta qué son `deploy.kustomize[].dir` y `.name` en un despliegue
  `lambda`**: las dos partes del nombre del servicio o job de Cloud Run, y que admiten `${ENTORNO}` y
  `${ZONA}` (lo resuelve `kustomizar.sh` de `@mr/cli`).

## 2026.9.29 08:15 — [David]

### Added

- **`deploy.buckets` admite `{buckets, basePath?}`**: nuevos `IManifestDeploymentBucket` y
  `TManifestDeploymentBucketValue`; `TManifestDeploymentBucketData` pasa a ser `Record<string, TManifestDeploymentBucketValue>`.
  Nombre suelto y lista siguen siendo válidos. El runtime (`@mr/core-workload`) lo aplana en `pod.buckets` y
  `pod.bucketsBasePath`. **Actualizar a la vez `@mr/core-workload` y `services-comun`**: las copias antiguas de
  `services-comun/modules/utiles/pod.ts` (aún presentes en algún monorepo) asignan `deploy.buckets` a un
  `Record<string, string | string[]>` y dejan de compilar con este tipo.

## 2026.9.23 11:39 — [Jose]

### Changed

- **Parámetros opcionales: uno solo al final puede quedarse posicional.** La excepción de
  `transaction?: Transaction` se generaliza a cualquier opcional único en última posición; con dos o más
  siguen yendo al objeto de configuración.

## 2026.9.23 09:05 — [Jose]

### Added

- **`@mr/core-lint` en `.github/copilot-instructions.md` y `yarn lint` en `AGENTS.md`**: los ficheros que
  toca un cambio tienen que quedar sin errores de lint. Todo `yarn lint` no, porque en un monorepo que
  acaba de recibir el linter hay errores en framework ajeno a la tarea. Los `warn` son deuda conocida.

### Changed

- **Código adaptado a `yarn lint`** (`@mr/core-lint`), sin cambios de comportamiento: `import type` en los
  imports que solo traen tipos, llaves en todos los `if`/`else`/`for`/`while`, bloques de imports en su orden
  y separados por una línea en blanco, fuera las dobles líneas en blanco, `Tipo[]` en vez de `Array<Tipo>` y
  sin `/* STATIC */` en las clases que no tienen estáticos. Casi todo con el autofix; el orden de imports,
  con un codemod que solo movía líneas enteras.
- Variables en `snake_case` renombradas a `camelCase` en `bundler/rspack/plugins.ts`.
- **Excepción a los parámetros opcionales: `transaction?: Transaction` como último parámetro.** Era el
  idiom de todo el acceso a datos (189 casos) y la convención no lo recogía; ahora sí, y la regla
  `mrpack/config-object-params` lo admite por nombre.

## 2026.9.23 07:52 — [Jose]

### Removed

- **Fuera `haiku-mechanic`.** Quedan tres subagentes: `opus-planner`, `fable-architect` y
  `sonnet-builder`, que absorbe lo mecánico determinista dentro de su propio cambio en vez de que se
  trocee en una subtarea aparte.

  Los números, medidos antes de decidirlo: **dos invocaciones en mes y medio**, frente a 86 de
  `sonnet-builder` y 25 de `opus-planner`. Haiku 4.5 cuesta la mitad que Sonnet 5 ($1/$5 por MTok
  frente a $2/$10) sobre subtareas que por definición son pequeñas —unos cuatro céntimos de
  diferencia por subtarea—, y cada vez que una tarea «mecánica» resultaba no serlo, su propio prompt
  mandaba rehacerla en `sonnet-builder`: se pagaba dos veces. Con la prioridad del proyecto
  —calidad > ausencia de errores > coste—, un agente cuya única justificación era el coste, y que
  ahorraba céntimos, estaba mal colocado en esa escala. También tenía una quinta parte de contexto
  que el resto (200K frente a 1M).

  Lo que sí queda pendiente, y es el hueco de verdad que destapó esta revisión: **las reglas de
  estilo de `copilot-instructions.md` no las hace cumplir nada**. No hay eslint, ni prettier, ni
  biome, ni un script `lint`/`format` en ningún workspace — solo un `.editorconfig` con charset,
  EOL e indentación. Sin dos líneas en blanco seguidas, llaves siempre, los tres bloques de
  imports, `Tipo[]`, SQL en mayúsculas: hoy dependen de quien escribe. Eso no se arregla eligiendo
  tier de modelo.

---

## 2026.9.22 17:52 — [Jose]

### Fixed

- **`claude doctor` no comprueba lo que la política decía que comprobara.** Lista reglas
  descartadas solo para las `mcp__` con paréntesis, no para una `Agent(<nombre>)` mal escrita.
  Tampoco ayuda el aviso de arranque: comprueba **el nombre de la herramienta**, y `Agent` es
  conocida, así que una regla que apunte a un subagente inexistente no salta — justo el fallo que
  habría que cazar. Lo que sí lo enseña es `/permissions`, que lista las reglas en efecto y el
  `settings.json` del que sale cada una.

---

## 2026.9.22 17:34 — [Jose]

### Fixed

- **Las reglas de permisos pasan a la forma documentada, `Agent(<nombre-del-subagente>)`.** La
  entrada de las 16:25 las escribió como `Agent(subagent_type:opus-planner)`; esa forma no aparece
  en la documentación de permisos, que para subagentes documenta `Agent(my-custom-agent)`. El
  razonamiento sobre por qué las reglas de `model` no bastan sigue siendo correcto —un parámetro
  que la llamada omite no casa nunca— y se mantienen para cubrir un override explícito; lo que
  estaba mal era el vehículo.
- **«No hay aviso» era falso, y el motivo de la sustitución estaba incompleto.** La entrada de las
  17:16 decía que un modelo no permitido corre con el heredado *en silencio*. La documentación de
  subagentes dice lo contrario: «In interactive sessions, Claude Code shows a warning naming the
  requested model and the model the subagent runs on». Y la sustitución tiene dos escalones: un
  alias de familia bloqueado cae primero a la versión más nueva de esa familia que la allowlist
  permita, y solo al modelo heredado si no permite ninguna. Para `fable` el resultado coincide, así
  que la recomendación no cambia — el motivo sí.
- **Quien lo decide es la allowlist `availableModels` de la organización, no la licencia
  individual.** La entrada anterior lo atribuía a los «puestos estándar» y marcaba como inferencia
  algo que ya estaba documentado. Corregido en la política, en el prompt del agente y en el CODEMAP.
- **«Comprueba antes que quien va a contestar es Fable» no daba ningún mecanismo.** Ahora sí: el
  aviso de sesión interactiva que nombra los dos modelos. Se advierte además de que en headless la
  documentación no lo menciona, y de que `permissions.ask` no vale para esto, porque casa por
  nombre de subagente y no dice nada del modelo.
- **`haiku-mechanic` no podía crear ficheros.** Su `description` le asigna «generar documentación
  simple ya especificada palabra por palabra», pero sus `tools` eran `Read, Edit, Grep, Glob`: sin
  `Write`, esa parte de su encargo era imposible. Añadido, con una línea en el prompt que acota
  para qué es.
- `.claude/agents/opus-planner.md` → la revisión final se describía como suya «siempre», y en la
  política es condicional (solo si la tarea activó el criterio del paso 1). Alineado con la política.

---

## 2026.9.22 17:16 — [Jose]

### Changed

- **`fable-architect` no está disponible en todos los puestos, y eso ahora está escrito.** Fable no
  entra en los puestos estándar, y `.claude/` viaja por symlink a todos los monorepos consumidores,
  así que hay quien lo tiene y quien no. El modo de fallo es el peor posible: la llamada **no da
  error**. Según la documentación de subagentes, cuando el modelo del frontmatter no está permitido
  el subagente se ejecuta con el modelo heredado del hilo principal, sin avisar y devolviendo un
  informe con la misma forma — y `permissions.ask` sigue pidiendo confirmación igual, porque casa
  por `subagent_type`, así que confirmar tampoco significa que Fable haya corrido.

  La política (sección «Si tu cuenta no tiene Fable») manda, en ese caso, no invocarlo: la revisión
  va a `opus-planner` con encuadre adversarial explícito y el informe dice que no corrió en Fable.
  El prompt de `fable-architect` sigue valiendo como guion con cualquier modelo; lo que no vale es
  dar por hecho de qué modelo viene un informe.

  Medido lo de la allowlist de organización; que un puesto sin Fable sustituya en silencio en vez
  de dar error es inferencia, y así queda marcado en el documento.

---

## 2026.9.22 16:25 — [Jose]

### Added

- **Cuarto subagente de delegación: `fable-architect` (`model: fable`).** Los otros tres responden
  a «¿cómo hacemos esto bien?»; este responde a «¿qué estamos dando por cierto que no lo es?». Se
  invoca cuando un fallo ya se ha intentado arreglar dos o más veces y cada intento destapó una
  causa distinta —señal de que se está depurando contra un modelo equivocado del sistema—, para
  una revisión adversarial antes de mergear, cuando el invariante cruza muchos subsistemas, o
  cuando se depende de un comportamiento que nadie ha medido. Su prompt le dice explícitamente
  dónde suelen estar las suposiciones frágiles de este monorepo (qué hace de verdad `mrpack`, cómo
  resuelve TypeScript los paths heredados entre workspaces, dónde hace falta de verdad la extensión
  `.ts` en un import, a qué apunta cada credencial «local», el ciclo de vida de las cachés en Cloud
  Build, y que editar «en la raíz» es editar el framework de todos los consumidores por symlink).
  Sin ese anclaje el agente degenera en escepticismo genérico, que es justo lo que no hace falta.

  Va con `tools` acotadas —`Read, Grep, Glob, Bash, WebFetch`—: necesita poder **medir**, que es el
  núcleo de su encargo, pero no escribir. Dejarle `Edit`/`Write` al agente más caro contradecía su
  propio prompt («no lo uses para implementar»).

  No se le escriben prompts prescriptivos: los procedimientos paso a paso y las listas de
  comprobación que funcionan con los otros agentes le **bajan** la calidad a este.

### Changed

- `.claude/agents/opus-planner.md` → el cuarto agente entra en su vocabulario. Sin esto,
  `fable-architect` quedaba **fuera del único circuito capaz de invocarlo**: quien produce los
  planes con agente asignado es `opus-planner`, y su paso 2 solo enumeraba tres. Se añade también
  el criterio de traspaso en la revisión final, y en «Reglas generales» de la política, la señal de
  que hay que dejar de reasignar a `opus-planner` (mismo fallo, dos o más intentos, una causa
  distinta cada vez).
- `.claude/settings.json` → `permissions.ask` pasa a pedir confirmación por `subagent_type`
  (`opus-planner`, `fable-architect`), no solo por `model`. **Las reglas `Agent(model:opus)` que
  había no se disparaban nunca:** `Tool(param:valor)` casa contra un parámetro de la llamada y
  «a parameter the model omits is never matched», así que al despachar por `subagent_type` —que es
  como se despacha siempre— el parámetro `model` no viaja; lo fija el frontmatter del subagente. Se
  mantienen `Agent(model:opus)` y `Agent(model:fable)` para cubrir un override explícito de modelo
  en la llamada. `sonnet-builder` y `haiku-mechanic` siguen sin interrupciones.
- `.claude/delegacion-multimodelo.md` → el apartado de gasto ya no habla solo de Opus y explica el
  matiz de arriba, que llevaba mal escrito desde que se introdujo la regla de Opus. Se desempata
  además la zona gris con `opus-planner`: la revisión final es siempre suya, y los criterios que se
  solapaban («revisión adversarial antes de mergear», «cruza muchos ficheros») se acotan a cambios
  difíciles de revertir y a invariantes que cruzan varios workspaces.

---

## 2026.9.22 09:02 — [Jose]

### Fixed

- **El valor por defecto documentado de `deploy.arch` no era el que se aplica.** El README del
  manifest y el JSDoc de `IDeployment` decían `["linux/amd64","linux/arm64"]`, pero el modelo no le
  pone ninguno (`this.arch = deploy.arch`) y quienes resuelven la omisión son `contenedor.sh` y
  `kustomizar.sh`, los dos con `["linux/amd64"]`. Quien omitiera el campo esperando una imagen
  multiarch se llevaba solo amd64 — y quien lo escribiera confiando en el README, una rama arm64
  emulada que cuesta trece veces más. Ver la sección «Arquitecturas» de
  `@mr/cli/deployment/README.md`.

---

## 2026.9.3

### Changed — convenciones

- [Jose] `CONTRIBUTING.md` → «`CHANGELOG.md`»: **la entrada lleva hora, y el contador `(N)` queda
  prohibido.** El formato documentado era `## 2026.8.5 — [Jose]`, sin desambiguador; como en un día hay
  varias entradas, las sesiones se inventaron un contador que no estaba escrito en ninguna parte. Y falla
  donde más duele: para saber qué número toca hay que leer lo que han escrito los demás, así que dos
  sesiones que escriben a la vez eligen el mismo. **Cinco colisiones en un solo día**, cada una arreglada a
  mano renumerando la propia —nunca la del otro, que ya está comiteada—.

  La hora local en `HH:MM` se sabe sin preguntarle a nadie, ordena igual de bien y no hay que acertar al
  minuto. Las entradas antiguas con contador se dejan como están: son historial publicado y renumerarlas no
  arregla nada.

### Added — convenciones

- [Jose] `.github/copilot-instructions.md` → «Preferencias de flujo de trabajo»: **se pueden y conviene
  escribir pruebas cuando la tarea lo permita y se considere oportuno**, sin esperar a que las pidan, con el
  criterio de si un fallo ahí pasaría desapercibido. Recoge además las reglas del arnés: `node:test` y el
  `typescript` del workspace, **no añadir Jest ni Vitest** (es decisión de cadena de suministro del usuario,
  no del agente), `*.spec.ts` en `spec/` y nunca dentro de `modules/`, no dar por buena una prueba sin
  haberla visto fallar, y anotar como `todo` los fallos que no toque arreglar en esa tarea.
- `AGENTS.md` — corregido «No hay script raiz `test` descubierto», que dejó de ser cierto: ahora se lanzan
  por workspace con `yarn run <workspace> test`, y de momento solo los tiene `services-comun`.

### Fixed — `tsconfig/node.json`

- [Jose] **Quitado el `exclude`, que no excluía nada.** Los cuatro patrones (`node_modules`,
  `**/*.spec.ts`, `output/*`, `output/**/*`) estaban en el tsconfig base, pero TypeScript resuelve las
  rutas relativas heredadas **contra el fichero que las declara**, así que en cualquier workspace que
  extienda este config resolvían a `@mr/core/dev/tsconfig/…` —un directorio con dos ficheros `.json`— y no
  filtraban nada. Comprobado con `tsc --showConfig` desde `status-frontend`.
- Salía **peor que no poner nada**: con la clave presente, TypeScript no aplica sus exclusiones por defecto
  (`node_modules`, `bower_components`, `jspm_packages` y el `outDir`), así que cada workspace se quedaba con
  cuatro rutas muertas en lugar de con las buenas. Al quitarla vuelven las de TypeScript.
- Se detectó al escribir las primeras pruebas del monorepo: puestas junto al fichero que probaban, los cinco
  `.spec.ts` de `services-comun` entraban en la compilación de `status-frontend`, que se trae esos módulos
  por ruta explícita (`../../framework/services-comun/modules/**/*.ts`). El `**/*.spec.ts` del base estaba
  ahí justo para evitarlo.
- Sin efecto medible sobre lo que ya había: `status-frontend` y `services-comun` ven exactamente los mismos
  ficheros que antes (5003 y 1299) y siguen compilando sin errores. Lo que cambia es que un `exclude` que
  aparentaba proteger y no protegía ya no está, y que quien lo necesite lo declare en su propio tsconfig,
  que es donde las rutas relativas funcionan. Documentado en el `README.md`.
- [Jose] Borrado `.mr-ignore`: solo declaraba `tsconfig.tsbuildinfo`, que `mrpack` ya ignora de forma
  incorporada (ver el `CHANGELOG` de `@mr/cli`).

---

## 2026.8.26

### Added — `bundler/esbuild`

- Documentado que **`external: Object.keys(dependencies)`**, o sea que la lista de `dependencies`
  del `package.json` de un workspace **es** su lista de externals de esbuild. No estaba escrito en
  ningún sitio, y es la clase de regla que no se descubre leyendo el `package.json`: convierte
  declarar una dependencia en una decisión de build. Lo que no se declara se empaqueta dentro del
  `app.js` — medido en `svc-status`, `sparkpost` sin declarar añadía 1,6 MB al bundle de dos
  servicios.
- Documentadas las **dos trampas** al auditar dependencias sin usar, las dos por falso positivo al
  grepear solo el bundle: el **lanzador** `app.js` requiere `source-map-support` (y `dd-trace` bajo
  `DATADOG`) fuera del bundle, así que quitarlas no engorda nada — rompe el arranque; y **`tslib`**
  no aparece nunca en el bundle porque esbuild mete sus propios helpers, pero los tsconfig base
  llevan `importHelpers: true` y `tsc --noEmit` falla en cuanto un fichero emite un helper.
- Añadido el procedimiento de comprobación en cuatro pasos, con el cuarto —recompilar y verificar
  que el bundle no crece— como el que cierra el asunto, porque no depende de haber acertado con los
  tres anteriores.

---

## 2026.8.18

### Added — `.github/copilot-instructions.md`

- [Jose] **Convención de SQL:** las palabras reservadas de MySQL/PostgreSQL van siempre en
  MAYÚSCULAS, tanto en las consultas embebidas en `.ts` como en los ficheros `.sql` de
  `mapping/`. Aplica a DML, DDL, funciones y tipos de datos; los identificadores (tablas,
  columnas, alias) y los valores literales se dejan en su capitalización original. Con ejemplos
  de correcto/incorrecto en ambos formatos, como el resto de convenciones de la lista.

---

## 2026.8.5

### Added — `CONTRIBUTING.md`

- [Jose] **Nuevo fichero canónico `CONTRIBUTING.md`** (renombrado desde el `SVC.md` inicial),
  expuesto en la raíz de cada monorepo consumidor mediante symlink — nueva `initContributing()`
  de `@mr/cli`, mismo patrón que `AGENTS.md`/`CLAUDE.md` (ver su changelog). Documenta las
  convenciones de ramas del monorepo (git-flow: `master`/`main`, `develop`, `hotfix/<nombre>`
  como rama personal empujada a `origin`, `feature/<fecha>_<nombre>_<ticket>_<desc>` mergeada
  en `develop`, y `version/<desarrollador>` como rama de release efímera y local que nunca se
  empuja, creada desde `develop` para promover su contenido a `master`), el esquema de
  versionado (paquetes de negocio vía CI/CD de despliegue; paquetes de framework vía la
  cabecera `Editor/Fecha/Hash/Versión` de `mrpack framework --send`) y el pipeline de
  despliegue real: disparado por push a `develop`/`feature/test` (test) o `master`/`main`
  (producción), ejecutado con Google Cloud Build sobre
  `@mr/cli/deployment/std/build.yaml` (ver su changelog).

### Changed — `CLAUDE.md`, `.github/copilot-instructions.md`, `README.md`

- [Jose] `CLAUDE.md` importa ahora también `@CONTRIBUTING.md`, junto a `@AGENTS.md` y
  `@.github/copilot-instructions.md`. La nota de cabecera de `copilot-instructions.md`
  enlaza al nuevo fichero. `README.md` añade la entrada correspondiente en la tabla de
  módulos y una nueva sección `## CONTRIBUTING.md`.

## 2026.8.3

### Added — `.claude/delegacion-multimodelo.md`, `.claude/agents/`

- [Jose] **Nueva política de delegación multi-modelo basada en subagentes**, en sustitución del
  protocolo anterior de pausas manuales de cambio de modelo (`protocolo-multimodelo.md`,
  eliminado). En vez de detener el turno para que la persona cambie de modelo a mano, se definen
  tres subagentes de **modelo fijo** en `@mr/core/dev/.claude/agents/`, invocados con la
  herramienta `Agent`:
  - **`opus-planner`** (`model: opus`) — planificación de tareas complejas, arquitectura,
    ambigüedad, seguridad, debugging difícil y revisión final antes de cerrar una tarea.
  - **`sonnet-builder`** (`model: sonnet`) — implementación estándar, refactors medios, tests,
    integración; agente por defecto una vez el plan está claro.
  - **`haiku-mechanic`** (`model: haiku`, `tools: Read, Edit, Grep, Glob` — sin `Bash`
    deliberadamente) — tareas mecánicas deterministas de riesgo nulo.

  `delegacion-multimodelo.md` documenta el criterio para decidir si una tarea necesita
  planificación con `opus-planner`, cómo despachar subtareas a cada agente y cuándo cerrar con
  una revisión final. Orden de prioridad si hay conflicto: calidad del código > ausencia de
  errores > coste.
- [Jose] `@mr/core/dev/.claude/settings.json` — añadida regla `permissions.ask:
  ["Agent(model:opus)"]` para pedir confirmación solo al invocar el subagente con `model: opus`,
  sin interrumpir las llamadas a `sonnet-builder`/`haiku-mechanic`.
- [Jose] `@mr/core/dev/.claude/CODEMAP.md` actualizado con el árbol de `agents/` y una sección
  que documenta los tres subagentes y la regla de permisos.

### Changed — `CLAUDE.md`

- [Jose] `@mr/core/dev/CLAUDE.md` deja de contener el protocolo embebido y pasa a importarlo con
  `@.claude/delegacion-multimodelo.md`, manteniendo `@AGENTS.md` y
  `@.github/copilot-instructions.md` como imports base.

## 2026.7.22

### Added — `manifest/deployment/index.ts`, `manifest/README.md`, `manifest/CODEMAP.md`

- [Jose] **Nueva propiedad `deploy.env` en `mrpack.json`**: `IManifestDeployment`/`ManifestDeployment`
  añaden `env?: Record<string, string>`, variables de entorno adicionales a inyectar en el
  contenedor (`{ NOMBRE: valor }`). Por ahora solo aplica a workspaces `SERVICE`/`CRONJOB`/`JOB`
  con `target: "lambda"` (Cloud Run) — el path k8s/kustomize no la consume todavía. Documentada
  en `manifest/README.md` (tabla de `IManifestDeployment` + nueva sección `env` con ejemplo de
  uso) y en `manifest/CODEMAP.md` (interfaz, clase y jerarquía de composición). Consumida por el
  loader de workspace y por `kustomizar.sh` en `@mr/cli` (ver su changelog).

## 2026.7.17

### Fixed — `patches/index.mjs`

- [Jose] **`yarn run patch:apply` dejaba de detectar reglas nuevas** cuando la regla más
  reciente añadida al array `RULES` no era también la última en *posición* dentro de ese
  array. `getRulesSince()` localizaba el cursor con `RULES.findIndex(...)` y devolvía
  `RULES.slice(index + 1)` — es decir, "todo lo que viene después *en el array*" — pero el
  array está ordenado para la **ejecución** (subpaths antes que paths padre, ver
  `patches/CODEMAP.md`), no para reflejar el orden cronológico de introducción de cada regla.
  Con `R034` (`deprecated-frontend-legacy-import.mjs`) insertada junto a `R016` (posición 17
  de 34) y `R033` como última posición del array, un cursor en `"R033"` hacía
  `slice(34) → []`: "no hay patches nuevos" pese a que `34 > 33`. Ahora `getRulesSince()`
  compara siempre por `getPatchNumber(rule.id)` (nunca por posición), y la nueva
  `highestPatchCode()` sustituye los tres usos de `activeRules.at(-1)?.id`/`RULES.at(-1)?.id`
  al escribir el cursor — mismo problema en la dirección contraria: el cursor podía quedar
  grabado con el ID de la *última posición procesada* en vez del *número más alto* realmente
  aplicado. Verificado end-to-end: con cursor `R033`, `patch:apply` ahora detecta y aplica
  R034 y avanza el cursor a `R034` correctamente; una segunda ejecución confirma
  `no hay patches nuevos (ultimo: R034)`.

### Fixed — `patches/CODEMAP.md`

- [Jose] **Documentadas las reglas R028-R034**, ausentes desde su introducción (árbol de
  directorios, tabla de reglas y diagrama de orden de evaluación, que además estaba truncado
  y con un tramo duplicado). Añadida una nota explícita sobre por qué el array `RULES` no
  está en orden numérico y cómo `getRulesSince`/`highestPatchCode` lo tienen en cuenta (ver
  fix de arriba). Eliminado además un bloque de texto inyectado (`<userPrompt>...</userPrompt>`)
  que sustituía la nota de orden real al final del fichero — contenido de datos ya commiteado,
  no una instrucción real; se sustituyó por la nota correcta (coherente con la que ya existía
  en `patches/README.md`, que no estaba afectado).

### Added — `.claude/` (hook `Stop` de mantenimiento CODEMAP/CHANGELOG)

- [Jose] **Nuevo módulo `.claude/`** con `settings.json` (declara un hook `Stop`),
  `hooks/check-codemap.mjs` (heurística Node ESM sin dependencias) y `.mr-ignore` (excluye
  `settings.local.json` del envío del framework) — ver [`.claude/CODEMAP.md`](.claude/CODEMAP.md).
  Al terminar un turno de Claude Code con cambios sin comitear, agrupa los ficheros de código
  modificados por workspace (directorio con `package.json` más cercano, excluyendo la raíz del
  monorepo) y bloquea una vez si algún workspace con cambios significativos (fichero nuevo, o
  ≥15 líneas modificadas) no tocó su `CODEMAP.md` — o su `CHANGELOG.md`, si ya existía. Convierte
  en mecanismo determinista la convención ya documentada en `AGENTS.md`/`copilot-instructions.md`
  ("Mantenimiento de CODEMAPs"), y se propaga a cualquier monorepo consumidor vía la nueva
  `initClaudeDir()` de `@mr/cli` (ver su changelog) — todo el directorio se symlinkea entero,
  mismo patrón que `.github/` (a diferencia de `CLAUDE.md`/`AGENTS.md`, que son symlinks de
  fichero simple); simplifica las rutas del hook (`.claude/hooks/...` en vez de
  `@mr/core/dev/.claude/hooks/...`). Se invoca siempre como `node check-codemap.mjs` (nunca
  ejecutado directamente), para no depender de que el transporte GCS/zip de `mrpack framework`
  preserve el bit ejecutable. Solo analiza working tree (no commits); por el guardrail
  `stop_hook_active` de Claude Code, el bloqueo ocurre como máximo una vez por intento de parada.

### Added — `CLAUDE.md`

- [Jose] **Nuevo fichero canónico `CLAUDE.md`**, expuesto en la raíz del monorepo mediante
  symlink (gestionado por la nueva `initClaude()` de `@mr/cli`, ver su changelog). Claude
  Code no lee `AGENTS.md` ni `.github/copilot-instructions.md` automáticamente — ni siquiera
  de forma transitiva, ya que la mención a este último dentro de `AGENTS.md` es solo texto
  entre backticks, no un import — así que `CLAUDE.md` los importa explícitamente con
  `@AGENTS.md` y `@.github/copilot-instructions.md` para que Claude reciba las mismas
  instrucciones que Copilot/Codex sin duplicar contenido.

### Changed — `AGENTS.md`, `.github/copilot-instructions.md`

- [Jose] Documentado el esquema de symlinks/imports anterior en ambos ficheros: la nota de
  cabecera de `copilot-instructions.md` ahora menciona también `CLAUDE.md` (symlink de
  fichero, igual que `AGENTS.md`), y `AGENTS.md` aclara en "Convenciones no obvias" que solo
  `CLAUDE.md` importa realmente su contenido y el de `copilot-instructions.md` para Claude
  Code.

### Changed — `AGENTS.md`

- [Jose] **"Flujos de trabajo criticos" documenta ahora la compilación de un único
  workspace**, distinguiéndola de la ejecución. Verificado directamente en
  `@mr/cli/src/mrpack/clases/workspace/service.ts` (líneas ~491/608: los `spawn` que lanza
  `mrpack devel` por cada workspace): compilar uno solo es `yarn run <workspace> run packd`
  (una sola vez, sin watch); ejecutarlo/depurarlo es `yarn run <workspace> run devel`
  (`run dev` en Next.js) y requiere que `output/` ya esté compilado. También se corrige la
  descripción de `yarn run packd` (compilación de todos los habilitados): por defecto es
  **una sola vez** (termina al acabar), no "watch" — el watch solo se activa con `-w`.
- [Jose] **Un agente de IA que compile todo el proyecto debe añadir siempre `-f`/`--forzar`
  junto a `-c`**: `yarn mrpack devel -c -f` (= `yarn run packd-f`), no solo `yarn mrpack devel -c`
  (= `yarn run packd`). Sin `-f`, la compilación solo cubre los workspaces marcados como
  habilitados en `config.workspaces.json` (`packd.available`/`packd.disabled`), que es una
  configuración local por desarrollador — sin `-f` un agente podría dar por buena una
  compilación que en realidad se saltó services/jobs/cronjobs deshabilitados en esa máquina.

### Changed — `patches/index.mjs`, `patches/README.md`, `patches/CODEMAP.md`

- [Jose] **El cursor de patch de `config.workspaces.json` pasa de `patch` (nivel raíz) a
  `framework.patch`**, como primera propiedad del objeto `framework` (antes de
  `framework.updates`) — coherente con que `@mr/cli` ya agrupa ahí el resto de configuración
  de frameworks (ver su changelog). Nueva `getPatchFromConfig(json)` en `index.mjs` centraliza
  la lectura aceptando ambas ubicaciones (`framework.patch` o el `patch` legacy a nivel raíz);
  `writePatchCursor()` reconstruye `framework` para que `patch` quede como primera clave y
  limpia el `patch` legacy de la raíz en la misma escritura, sin esperar a una migración
  aparte. La migración del lado `@mr/cli` (`initConfig()`) es independiente y automática.

---

## 2026.7.13

### Fixed — `bundler/esbuild/esbuild.config.mjs`

- **`tscBin` fallaba con `ERR_PACKAGE_PATH_NOT_EXPORTED` tras actualizar a TypeScript 7**:
  `require.resolve("typescript/bin/tsc")` dejó de funcionar porque TypeScript 7 ya no
  expone el subpath `./bin/tsc` en el campo `exports` de su `package.json` (aunque el
  fichero sigue existiendo físicamente). Ahora `tscBin` se resuelve componiendo la ruta a
  partir de `typescript/package.json` (`dirname(require.resolve("typescript/package.json"))`
  + `bin/tsc`), evitando depender de subpaths restringidos por `exports`.

### Changed — `package.json`, `bundler/esbuild/README.md`

- **`typescript` revertido de `^7.0.2` a `^6.0.3`**: el compilador nativo de TypeScript 7
  (Go, "Corsa"/`tsgo`) todavía no soporta resolución de módulos bajo Yarn PnP (ver
  [microsoft/typescript-go#460](https://github.com/microsoft/typescript-go/issues/460),
  PR [#1966](https://github.com/microsoft/typescript-go/pull/1966) sin fusionar). Con TS7,
  `tsc --noEmit`/`--watch` no resolvía ningún módulo de workspace (`services-comun/...`,
  `@mr/core-*`, etc.), aunque esbuild sí compilaba correctamente. Documentada la limitación
  en `bundler/esbuild/README.md` para no repetir el upgrade hasta que el soporte de PnP esté
  publicado en una versión estable de TS7.

---

## 2026.6.26

### Added

- `patches/rules/breaking-user-tiempo-domain-default-import.mjs` — nueva regla **R032**
  que migra los imports por defecto de `@mr/user-tiempo-domain` (cuyo `export default`
  fue eliminado) al export nombrado `Dominio`. Cubre tres variantes:

  | Entrada | Salida |
  |---------|--------|
  | `import Foo from "@mr/user-tiempo-domain"` | `import {Dominio as Foo} from "@mr/user-tiempo-domain"` |
  | `import type Foo from "@mr/user-tiempo-domain"` | `import type {Dominio as Foo} from "@mr/user-tiempo-domain"` |
  | `import Foo, {Bar} from "@mr/user-tiempo-domain"` | `import {Dominio as Foo, Bar} from "@mr/user-tiempo-domain"` |

  Imports ya nombrados (`{Dominio as Foo}`), subpaths (`@mr/user-tiempo-domain/sites/…`)
  y otros módulos no se modifican.

- `patches/rules/breaking-dominio-tiempo-list-rename.mjs` — nueva regla **R033** que
  renombra el especificador `DominioTiempoList` en imports de `@mr/user-tiempo-domain/loader`:

  ```ts
  // antes
  import {DominioTiempoList} from "@mr/user-tiempo-domain/loader";
  import {type DominioTiempoList} from "@mr/user-tiempo-domain/loader";

  // después
  import {DominioList as DominioTiempoList} from "@mr/user-tiempo-domain/loader";
  import {type DominioList as DominioTiempoList} from "@mr/user-tiempo-domain/loader";
  ```

  Usa `createSpecifierRenameRule` con lookbehind `(?<! as )` para garantizar idempotencia.

- `patches/rule-factory.mjs` — nueva función exportada **`createSpecifierRenameRule({id, summary, module, detect, regex, replacement})`**.
  Factoría para el patrón "renombrar un especificador dentro de imports de un módulo concreto".
  Aplica `collapseMultilineImports` automáticamente antes de procesar, gestiona el
  conteo de reemplazos y es idempotente si la regex incluye el lookbehind adecuado.

- `patches/rule-factory.mjs` — nueva constante exportada **`SKIP_DIRS`** (`Set<string>`):
  el conjunto de directorios ignorados por el runner (`.git`, `node_modules`, `output`, etc.).
  Antes estaba duplicado en `index.mjs` y en `sync-mr-devdeps.mjs`; ahora ambos lo
  importan de la misma fuente.

### Changed

- `patches/rules/breaking-dominio-tiempo-rename.mjs` (**R031**) — simplificado usando
  `createSpecifierRenameRule`. El fichero pasa de ~35 líneas con implementación manual
  a una llamada declarativa de 10 líneas. Comportamiento idéntico.

- `patches/index.mjs` — elimina la definición local de `SKIP_DIRS` e importa la
  constante desde `rule-factory.mjs`.

- `patches/rules/sync-mr-devdeps.mjs` — elimina la definición local de `SKIP_DIRS`
  y la regexp `MODULE_LINE_RE`; ahora importa `{isModuleLine, SKIP_DIRS}` desde
  `rule-factory.mjs`. El filtrado de líneas de comentario mejora ligeramente
  (evita contar `// import @mr/foo` como import real).


### Added

- `patches/rules/deprecated-engine-server-import.mjs` — nueva regla **R024** que migra
  imports de `services-comun/modules/engine_server`:

  ```ts
  import {EngineServer} from "services-comun/modules/engine_server";
  ```

  a:

  ```ts
  import {Engine as EngineServer} from "@mr/core-workload/engine/server";
  ```

  La regla usa `createLineRegexRule`, mantiene `import type` si existiese y evita
  auto-aplicarse sobre `@mr/core/dev/patches/*`.

- `patches/index.mjs` — registrada la regla **R024** en `RULES`.

- `patches/README.md` y `patches/CODEMAP.md` — tablas de reglas y orden de ejecución
  actualizados para incluir **R024**.

## 2026.6.15+1

### Added

- `/.github/git-commit-instructions.md` (canónico en `@mr/core/dev/.github/git-commit-instructions.md`) —
  nuevo archivo de instrucciones para commits que indica usar español (España)
  al generar mensajes de commit.

## 2026.6.10+2

### Added

- `patches/rules/sync-mr-devdeps.mjs` — nueva **regla de workspace WS001**.
  Escanea todos los ficheros `.ts` de cada workspace del monorepo, extrae los
  paquetes `@mr/<scope>` que se importan y, si alguno no está declarado en
  `dependencies`, `devDependencies`, `peerDependencies` u `optionalDependencies`
  del `package.json` del workspace, lo añade en `devDependencies` con
  `"workspace:*"`. El resultado de `devDependencies` queda ordenado
  alfabéticamente. La regla es idempotente y no usa el cursor de patch.

- `patches/rule-factory.mjs` — nueva función exportada `createWorkspaceRule({id, summary, run})`.
  Devuelve un objeto `{id, summary, type: "workspace", run}` para reglas que
  operan a nivel de workspace en lugar de a nivel de fichero individual.

- `patches/index.mjs` — nuevo array `WORKSPACE_RULES`. Tras el bucle de ficheros,
  se ejecutan todas las workspace-rules siempre que `activeRules.length > 0`
  (es decir, cuando hay algún patch pendiente). El informe final distingue
  cambios de ficheros (`R0xx`) y cambios de workspace (`WS001`):

  ```
  mrpack-patch: actualizados 3 archivo(s) (R020=3) + workspace (WS001=2)
  ```

- `patches/rules/deprecated-portal-idiomas-import.mjs` — nueva regla **R020** que
  migra imports de `services-comun-meteored/modules/portal/idiomas` a
  `@mr/user-mr-domain/idiomas`. Se ubica antes de R018 en `RULES` para evitar
  que el patrón genérico `/meteored/*` la capture primero.

- `patches/README.md` — tabla de reglas actualizada con R016-R020; nueva subsección
  **"Reglas de workspace (`WORKSPACE_RULES`)"** con la tabla de WS001; nueva
  subsección **"Regla de workspace (opera sobre `package.json`)"** con ejemplo
  de uso de `createWorkspaceRule`.

---

## 2026.6.10+1

### Added

- `patches/rules/deprecated-frontend-device-import.mjs` — nueva regla **R016** que
  migra imports de `services-comun/modules/frontend/device` a
  `@mr/core-templates/device`.

- `patches/rules/deprecated-portal-seccion-import.mjs` — nueva regla **R017** que
  migra imports de `services-comun-meteored/modules/portal/meteored/seccion/*` a
  `@mr/user-mr-domain/section/*`.

- `patches/rules/deprecated-portal-meteored-import.mjs` — nueva regla **R018** que
  migra imports de `services-comun-meteored/modules/portal/meteored/*` a
  `@mr/user-mr-domain/*` (patrón genérico, aplicado después de R017 y R019).

- `patches/rules/deprecated-portal-config-import.mjs` — nueva regla **R019** que
  migra imports de `services-comun-meteored/modules/portal/meteored/config/*` a
  `@mr/user-mr-domain/config/*`.

- `patches/index.mjs` — registradas las reglas R016, R017, R018 y R019.

---

## 2026.6.3+4

### Changed

- `README.md` — sección **"Parches de migración"** actualizada: añadida nota de que
  `yarn run patch:apply` se ejecuta automáticamente después de instalar, actualizar o
  resetear frameworks mediante `yarn mrpack framework` o `yarn mrpack update`, por lo
  que normalmente no es necesario invocarlo a mano.

---

## 2026.6.3+3

### Changed

- `package.json` — `mrpack:patch:apply` simplificado de
  `node patches/index.mjs --write` a `node patches/index.mjs`.

- `patches/index.mjs` — eliminado el modo dual `--write/--check`; el script
  funciona siempre en modo apply incremental (cursor `config.workspaces.json.patch`).
  Se mantiene `--verbose` como opción opcional de salida detallada.

- `patches/README.md` — actualizado el ejemplo de uso de `--verbose` sin `--check`.

---

## 2026.6.3+2

### Changed

- `patches/index.mjs` — `yarn run patch:apply` pasa a usar el campo opcional
  `patch` de `config.workspaces.json` como cursor de migración:
  - Solo ejecuta reglas posteriores al ID indicado (ej.: `R012` => aplica `R013+`).
  - Si no hay reglas nuevas, finaliza sin escanear (`mrpack-patch: no hay patches nuevos`).
  - Tras ejecutar en modo `--write`, actualiza `config.workspaces.json.patch` al último
    patch procesado, incluso cuando no hubo cambios en archivos.

- `patches/README.md` — documentado el flujo incremental por cursor `patch`.

---

## 2026.6.3+1

### Changed

- `/.github/copilot-instructions.md` (canónico en `@mr/core/dev/.github/copilot-instructions.md`) —
  añadida la sección **"Frameworks del monorepo"** para dejar explícito que `@mr/cli`,
  `@mr/core/*`, `@mr/user/*` y `framework/*` se tratan como frameworks y se gestionan
  mediante `yarn mrpack framework` / `yarn mrpack framework --send`.

---

## 2026.5.27+2

### Added

- `manifest/deployment/lambda/index.ts` — nueva propiedad `vpc: boolean` en
  `IManifestDeploymentLambda` y `ManifestDeploymentLambda`. Cuando es `true`, el servicio
  Cloud Run se conecta a la VPC del proyecto; la anotación `vpc-access-egress` y la
  configuración de `network-interfaces` solo se aplican si este flag está activo.
  Por defecto su valor es `false`.

### Changed

- `manifest/deployment/lambda/index.ts` — añadidos bloques JSDoc a los tipos `Egress`,
  `Ingress` e `IManifestDeploymentLambda`, y corregido el JSDoc de la clase
  `ManifestDeploymentLambda` (antes referenciaba incorrectamente `deploy.annotations`).

- `manifest/deployment/index.ts` — añadida la propiedad `lambda` al bloque `@property` del
  JSDoc de `IManifestDeployment`.

- `manifest/README.md` — tabla `IManifestDeploymentLambda` actualizada con la fila `vpc` y
  el ejemplo JSON ampliado con `"vpc": true`.

---

## 2026.5.27+1

### Added

- `manifest/deployment/lambda/index.ts` — nuevo módulo con el modelo `ManifestDeploymentLambda`
  y los tipos auxiliares `Egress` / `Ingress` (type + const namespace).
  Permite configurar el tráfico entrante (`ingress`) y saliente (`egress`) de un servicio
  Cloud Run al desplegar con `target: "lambda"`.

  ```ts
  export type Egress = "all-traffic" | "private-ranges-only";
  export type Ingress = "all" | "internal-and-cloud-load-balancing";

  export interface IManifestDeploymentLambda {
      egress?: Egress;
      ingress: Ingress;
  }
  ```

### Changed

- `manifest/deployment/index.ts` — añadido el campo `lambda?: IManifestDeploymentLambda` a
  `IManifestDeployment` y `ManifestDeployment`. El constructor hidrata el campo usando
  `ManifestDeploymentLambda.build(...)` cuando está presente, y `toJSON()` lo serializa de vuelta.

- `manifest/deployment/annotations.ts` — el módulo pasa de
  `manifest/deployment/annotations/index.ts` a `manifest/deployment/annotations.ts`
  (directorio eliminado). El comportamiento es idéntico; la ruta de import ha sido actualizada
  en `deployment/index.ts`.

- `manifest/README.md` — árbol de modelos actualizado con la nueva ruta de `annotations.ts`,
  la entrada `lambda` en el árbol y en la tabla de `IManifestDeployment`, y la nueva sección
  `IManifestDeploymentLambda` con tablas de `Ingress` / `Egress` y ejemplo JSON.

---

## 2026.5.22+1

### Added

- `patches/rules/deprecated-net-request-parser-json-import.mjs` — nueva regla **R015** que
  migra imports de `services-comun/modules/net/request/parser/json` a
  `@mr/core-network/client/http/parser/json`.
- `patches/index.mjs` — registrada la regla R015.
- `patches/README.md` — añadida fila R015 en la tabla de reglas.

### Fixed

- `patches/rule-factory.mjs` — los imports multilínea ahora son procesados correctamente
  por todas las reglas.

  **Problema:** `isModuleLine` solo reconocía líneas que empezaban por `import`, `export` o
  `require(`. La línea de cierre de un import multilínea (`} from "ruta";`) no superaba
  ese filtro y quedaba sin transformar, dejando el path deprecado intacto.

  **Solución en dos partes:**

  1. Nueva constante `MULTILINE_CLOSE_RE = /^\s*\}\s+from\s+["']/` añadida a `isModuleLine`.
     Permite que `createSimpleRule` reemplace el path en la línea de cierre preservando el
     formato multilínea:

     ```ts
     // Antes: sin cambios
     import {
         ConfiguracionNet,
         IConfiguracionNet,
     } from "services-comun/modules/net/config/config";

     // Después: path corregido, formato respetado
     import {
         ConfiguracionNet,
         IConfiguracionNet,
     } from "@mr/core-network/server/http/config/config";
     ```

  2. Nueva función exportada `collapseMultilineImports(content, source)` que, antes del
     procesamiento línea a línea en `createSplitRule`, colapsa a una sola línea únicamente
     los bloques import que contienen el `source` buscado. Esto permite que la lógica de
     extracción de símbolos (`{...}`) funcione también con imports multilínea.

---

## 2026.5.21+3

### Changed

- `bundler/rspack/module.ts` — `sass-loader` migrado a `sass-embedded` con la API
  `"modern-compiler"`.

  | Antes | Después |
  |-------|---------|
  | `implementation: require.resolve("sass")` | `implementation: require.resolve("sass-embedded")` |
  | `api` no especificado (legacy por defecto) | `api: "modern-compiler"` |

  **Por qué mejora:**

  - **`sass-embedded`** ejecuta el motor Dart Sass compilado a binario nativo (AoT) en lugar
    del paquete `sass` que corre el mismo motor transpilado a JavaScript. El binario nativo es
    considerablemente más rápido en proyectos con muchas hojas de estilo.

  - **`api: "modern-compiler"`** permite que `sass-loader` reutilice una única instancia del
    compilador para todos los ficheros del build en lugar de arrancar una nueva por cada
    entrada. Esto elimina el overhead de inicialización repetida y reduce el tiempo total de
    compilación SCSS, especialmente notable en modo watch donde se recompila en caliente.

---

## 2026.5.21+2

### Added

- `manifest/deployment/annotations/index.ts` — nuevo modelo `ManifestDeploymentAnnotations`
  con su interfaz `IManifestDeploymentAnnotations` para representar `deploy.annotations`.

### Changed

- `manifest/deployment/index.ts` — `IManifestDeployment` y `ManifestDeployment` incluyen
  ahora la propiedad opcional `annotations`, con serialización en `toJSON()`.
- `manifest/README.md` — documentada la nueva sección `IManifestDeploymentAnnotations`
  y el campo `deploy.annotations` en la tabla de referencia.

### Fixed

- `bundler/rspack/rspack.config.ts` — `dir` ahora se sanitiza con `replaceAll('"', "")` antes de
  usarla como ruta base.

  **Motivo:** cuando rspack recibe la ruta a través de `--env dir=...` desde la línea de comandos,
  en determinados entornos (Windows, rutas con espacios o según la shell) puede envolver el valor
  entre comillas dobles literales. Ese carácter llegaba intacto a las llamadas a `readJSONSync`,
  provocando que los ficheros `package.json` y `mrpack.json` no se encontrasen y la compilación
  fallase con `No se encontró package.json en: "ruta"`.

  El cambio sustituye la destructuración directa `dir: basedir` por la expansión `...resto` más
  la sanitización explícita, de modo que la ruta queda limpia independientemente del entorno de
  invocación.

---
## 2026.5.21+1

### Removed

- `package.json` — eliminada la dependencia `ts-node` de `devDependencies`. `@rspack/cli`
  carga `rspack.config.ts` a través de su propio motor SWC integrado (via pirates/`@swc/core`),
  por lo que `ts-node` nunca se invoca en el pipeline de compilación. Su presencia solo añadía
  peso y confusión sobre qué transformador TypeScript estaba activo.

---

## 2026.5.20+1

### Fixed

- `manifest/deployment/index.ts`, `manifest/build/index.ts`, `manifest/build/bundle/componentes.ts` —
  sustituidos todos los `const enum` (`Runtime`, `ManifestDeploymentKind`, `Target`, `BuildFW`,
  `ManifestBuildComponentesCSS`) por el patrón `type` + `const` con propiedades tipadas como
  el propio tipo unión.

  **Motivo:** En CI (Docker con Node 24), Yarn PnP carga su `pnp.loader.mjs` como loader ESM
  (`--import`). Cuando está activo este loader ESM, Node 24 intercepta la carga de ficheros `.ts`
  con su motor nativo en modo **strip-only** antes de que los hooks SWC/pirates de `@rspack/cli`
  puedan actuar. El modo strip-only elimina anotaciones de tipo pero **no puede transformar
  `const enum`** (que requiere inlining completo en tiempo de compilación), provocando el error:
  ```
  SyntaxError [ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX]: TypeScript enum is not supported in strip-only mode
  ```

  El patrón adoptado replica exactamente el comportamiento de `const enum`:
  - Cada miembro (`Runtime.browser`, etc.) tiene el tipo completo de la unión, no el literal
    estrecho `"browser"`, de modo que `.includes(value)` con valores de tipo `Runtime` compila
    sin errores `TS2345`.
  - Los valores en runtime son idénticos a los strings originales.
  - La API pública no cambia: los imports y usos existentes son compatibles sin modificación.

- `manifest/deployment/index.ts`, `manifest/build/index.ts`, `manifest/build/bundle/index.ts`,
  `manifest/build/bundle/base.ts`, `manifest/build/bundle/componentes.ts`,
  `manifest/build/database.ts`, `manifest/deployment/credenciales.ts`,
  `manifest/deployment/imagen/index.ts`, `manifest/deployment/imagen/entorno.ts`,
  `manifest/deployment/kustomize/index.ts`, `manifest/deployment/storage/index.ts`,
  `manifest/deployment/storage/buckets.ts`, `manifest/index.ts`, `manifest/root.ts`,
  `manifest/development.ts`, `bundler/rspack/configuracion.ts`, `bundler/rspack/devtool.ts`,
  `bundler/rspack/entry.ts`, `bundler/rspack/externals.ts`, `bundler/rspack/module.ts`,
  `bundler/rspack/optimization.ts`, `bundler/rspack/output.ts`, `bundler/rspack/plugins.ts`,
  `bundler/rspack/target.ts` —
  añadida extensión `.ts` explícita en todos los imports relativos (p.ej. `"./credenciales"` →
  `"./credenciales.ts"`, `"./imagen"` → `"./imagen/index.ts"`, etc.).

  **Motivo:** Yarn PnP en modo strip-only no añade `.ts` automáticamente a imports sin extensión,
  produciendo `ERR_QUALIFIED_PATH_RESOLUTION_FAILED`. El flag `allowImportingTsExtensions` en los
  tsconfigs permite el uso de estas extensiones explícitas en el código fuente.

### Changed

- `tsconfig/node.json`, `tsconfig/browser.json` — añadido `allowImportingTsExtensions: true`.
  Habilita extensiones `.ts` explícitas en los imports (require `moduleResolution: "bundler"`
  ya activo).

- `tsconfig.json` — añadido `allowImportingTsExtensions: true` para activar la opción en el
  tsconfig raíz del paquete.

- `bundler/rspack/tsconfig.json` — cambiado `extends` de `@tsconfig/node20` a `@tsconfig/node24`;
  añadido `allowImportingTsExtensions: true`.

---

## 2026.5.18+next

### Added

- `patches/rules/deprecated-net-service-import.mjs` — nueva regla **R011** que migra imports de
  `services-comun/modules/net/service` a `@mr/core-network/server/http/service`.
- `patches/index.mjs` — registrada la regla R011.
- `patches/README.md` — añadida fila R011 en la tabla de reglas.

- `patches/README.md` — añadida sección **"Instrucciones para agentes de IA"** al inicio
  del documento. Explica que cuando un agente reciba la indicación
  *"aplica los patches"* o *"aplica los parches"* debe ejecutar
  `yarn workspace @mr/core-dev mrpack:patch:apply`, y documenta el flujo completo
  recomendado tras `yarn mrpack update`.
- `README.md` — añadida entrada `Parches de migración` en la tabla de módulos y sección
  `## Parches de migración (mrpack:patch)` con nota para agentes de IA y tabla de comandos.

---

## 2026.5.13+1

### Added
- `bundler/rspack/README.md` — documentación completa del módulo rspack (arquitectura, ficheros,
  uso desde `rspack.config.ts`, descripción de cada builder).

### Changed
- `bundler/rspack/devtool.ts` — refactorizado de clase `Devtool` a función exportada `Devtool`.
  JSDoc fusionado en un único bloque con `@param` y `@returns`.
- `bundler/rspack/target.ts` — refactorizado de clase `Target` a función exportada `Target`.
  JSDoc fusionado en un único bloque con tabla comparativa de runtimes.
- `bundler/rspack/entry.ts` — refactorizado de clase `Entry` a funciones standalone.
  JSDoc de descripción movido al bloque de la función exportada `Entry`; añadidos `@param`.
- `bundler/rspack/module.ts` — refactorizado de clase `Module` a función exportada `Module`.
  JSDoc fusionado en un único bloque; eliminada sangría incorrecta del bloque `@param`.
- `bundler/rspack/optimization.ts` — refactorizado de clase `Optimization` a funciones standalone.
  JSDoc de descripción (con tabla) movido al bloque de la función exportada `Optimization`;
  corregida sangría de JSDoc de helper `buildNode`.
- `bundler/rspack/externals.ts` — refactorizado de clase `Externals` a funciones standalone;
  `ES_MODULES` y `checkVersion` como constante/función de módulo. JSDoc flotante movido a la
  función exportada `Externals`.
- `bundler/rspack/output.ts` — `css_critico` → `cssCritico` (camelCase). Propiedades de clase
  `implements TOutput` declaradas en el cuerpo sin JSDoc inline; documentación movida al bloque
  JSDoc de la clase con `@property`.
- `bundler/rspack/plugins.ts` — variable singleton renombrada `ok` → `tsCheckerRegistered`;
  `for...in` → `for...of Object.keys`; JSDoc completo de `IPluginsConfig`, función `buildBrowser`
  y función de fábrica principal.
- `bundler/rspack/configuracion.ts` — actualizado para usar `cssCritico`; corregido
  `**@mr/cli/**/*` → `**/@mr/cli/**/*` en `watchOptions.ignored`; JSDoc completo.
- `bundler/rspack/rspack.config.ts` — JSDoc completo de `IEnv`, `IPackageJson` y función de
  entrada; documentada la lógica de bundles secundarios web.

---

## 2026.5.12+1

### Added
- `README.md` completo del paquete con documentación de todos los módulos.
- `manifest/README.md` con referencia completa de todas las interfaces del modelo.
- JSDoc detallado en `types.d.ts` para todas las variables globales (`PRODUCCION`, `TEST`,
  `DESARROLLO`, `NEXTJS`, `ENTORNO`, `DATABASE`), incluyendo tabla de combinaciones válidas de entorno.

### Changed
- `tsconfig/node.json` — base actualizada a `@tsconfig/node24` (antes `@tsconfig/node20`).
  Añadidas opciones: `allowUnusedLabels: false`, `isolatedModules: false`, `resolveJsonModule: true`.
- `tsconfig/node.json` / `tsconfig/browser.json` — añadida opción `noImplicitOverride: true`,
  `noImplicitReturns: true` y `noPropertyAccessFromIndexSignature: true`.
- `tsconfig/browser.json` — añadida opción `resolveJsonModule: true`.
