# `@mr/cli` — Herramientas de línea de comandos

CLI del monorepo `web-www`. Proporciona un ejecutable:

| Comando | Descripción |
|---------|-------------|
| `mrpack` | Gestión del ciclo de vida del proyecto (compilación, despliegue, frameworks…) |

> **`mrlang` estuvo aquí hasta el 2026-09-04.** Ahora vive en
> [`@mr/core-i18n`](../core/i18n/README.md), con su propio bin, y lo que las dos CLI compartían
> está en [`@mr/core-cli`](../core/cli/README.md). Los dos paquetes dependen de él y ninguno del
> otro.

> **Código fuente:** ver [`CODEMAP.md`](CODEMAP.md) para el mapa completo del paquete (bin/, manifest/, deployment/), con enlace a [`src/CODEMAP.md`](src/CODEMAP.md) para el detalle de clases, funciones exportadas y grafo de dependencias del módulo.

---

## `mrpack`

```
yarn mrpack <modulo> [opciones]
```

### Módulos disponibles

| Módulo | Descripción |
|--------|-------------|
| [`devel`](#devel) | Compila y/o ejecuta los workspaces en modo desarrollo (watch opcional con `-w`) |
| [`deploy`](#deploy) | Compila todos los workspaces para un entorno de producción o test |
| [`config`](#config) | Gestión interactiva de `config.workspaces.json` |
| [`framework`](#framework) | Operaciones sobre los frameworks compartidos (añadir, actualizar, resetear, enviar…) |
| [`init`](#init) | Inicializa la configuración del proyecto |
| [`pubsub`](#pubsub) | Emulador de Pub/Sub local: alta, estado, purga y limpieza de la topología declarada en los `mrpack.pubsub.ts` |
| [`update`](#update) | Actualiza las librerías del proyecto |
| [`autodoc`](#autodoc) | Genera la documentación automática del proyecto |

> Usa `-h` / `--help` en cualquier módulo para ver su ayuda específica:
> ```
> yarn mrpack devel --help
> ```

### Formato de logs

Cada línea de log de `mrpack` se muestra como `[hora][TIPO][etiqueta]`, con los corchetes
`[ ]` coloreados en morado. La etiqueta representa el anidamiento lógico de la operación en
curso: al entrar en una subsección (p.ej. comprobar el cliente dentro de `init`, o Yarn
dentro de esa comprobación) la etiqueta compone el camino completo separado por espacios,
sin depender de la indentación de `console.group()`:

```
[11:00:12][ENTORNO ][init] Inicializando
[11:00:12][ENTORNO ][init cliente] Comprobando cliente
[11:00:12][ENTORNO ][init cliente yarn] Reinstalando dependencias
```

Si una llamada usa la misma etiqueta que la sección en la que ya está anidada, no se
duplica (p.ej. varias líneas seguidas dentro de `yarn` no producen `"yarn yarn"`).

---

### `devel`

Inicia la compilación y/o ejecución de los workspaces habilitados en modo desarrollo.

Por defecto (sin `-w`) los compiladores (`tsc`, `esbuild`, `rspack`) compilan **una única vez**
y el proceso termina en cuanto todos han finalizado. Con `-w` se activa el modo **watch** del
bundler configurado (`rspack` o `esbuild`): recompila automáticamente al detectar cambios y el
proceso permanece en ejecución.

```
yarn mrpack devel [opciones] [adicional]
```

| Opción | Descripción |
|--------|-------------|
| `-c` / `--compilar` | Compila los workspaces habilitados |
| `-e` / `--ejecutar` | Ejecuta los workspaces habilitados |
| `-f` / `--forzar` | Fuerza la operación en **todos** los workspaces (incluso los deshabilitados) |
| `-w` / `--watch` | Activa el modo watch: los compiladores quedan observando cambios y el proceso no termina por sí solo |
| `-p` / `--pubsub` | Ejecuta contra el emulador de Pub/Sub local (requiere `-e`; ver [Ejecutar contra el emulador de Pub/Sub](#ejecutar-contra-el-emulador-de-pubsub--p)) |
| `--solo=<ws>[,<ws>]` | Ejecuta **solo** esos workspaces, aunque `config.workspaces.json` diga otra cosa (requiere `-e`; ver [Ejecutar solo algunos workspaces](#ejecutar-solo-algunos-workspaces---solo)) |

> **Patches automáticos:** al arrancar con `-c`, `mrpack devel` ejecuta siempre
> `yarn run patch:apply` antes de iniciar los compiladores, independientemente de si
> se han actualizado frameworks o no. Si no hay patches pendientes el comando finaliza
> de inmediato. Consulta [`@mr/core/dev/patches/README.md`](../core/dev/patches/README.md)
> para la documentación completa del sistema de parches.

#### `config.workspaces.json`

El fichero `config.workspaces.json` en la raíz del monorepo controla qué workspaces se
compilan/ejecutan en modo desarrollo. Se genera y actualiza con `mrpack init`.

`workspaces.i18n` (primera propiedad, solo presente si el proyecto tiene workspace `i18n`)
controla la generación de internacionalización:

| Flag | Significado |
|------|-------------|
| `enabled` | `true` (o ausente) = al arrancar la compilación se inicia el paso de generación de i18n; `false` = se omite por completo |
| `watch` | `true` = la generación de i18n permanece observando cambios en los ficheros de traducción del workspace; `false` (o ausente) = genera una única vez |

El resto de la propiedad `workspaces` agrupa los demás workspaces del proyecto según su
`deploy.type` (`browser`, `cronjobs`, `jobs`, `services`; ver
[`@mr/core/dev/manifest/README.md`](../core/dev/manifest/README.md) para
`ManifestDeploymentKind`), **no** según el directorio físico que los contiene. Cada
workspace tiene dos flags booleanos opcionales:

| Flag | Significado | Solo aplica a |
|------|-------------|---------------|
| `compilar` | `true` (o ausente) = se compila; `false` = no se compila | workspaces compilables (`deploy.runtime !== "php"`) |
| `ejecutar` | `true` (o ausente) = se ejecuta en modo devel; `false` = no se ejecuta | workspaces ejecutables (`deploy.runtime === "node"`) |

Todas las propiedades dentro de `workspaces` (`i18n`, los 4 grupos, y `ejecutar`/`compilar`
de cada workspace) son opcionales: un grupo sin workspaces gestionables, o un flag no
aplicable a un workspace concreto, simplemente se omiten.

La propiedad `framework` agrupa la configuración relativa a los paquetes framework:

| Flag | Significado |
|------|-------------|
| `patch` | Último patch aplicado (`RXXX`) por `yarn run patch:apply` (ver [`@mr/core/dev/patches/README.md`](../core/dev/patches/README.md)). Ausente **o cadena vacía `""`** = ningún patch registrado; `patch:apply` reprocesa todas las reglas desde cero. |
| `updates` | Frecuencia de **preselección** de paquetes de framework con update disponible al arrancar `devel -c` (tabla siguiente). |

| Valor de `updates` | Comportamiento |
|-------|----------------|
| `"all"` *(por defecto)* | Todos los paquetes con update quedan preseleccionados en `actualizar` |
| `"daily"` | Solo se preselecciona `actualizar` si la versión instalada tiene **1 día o más** de antigüedad |
| `"weekly"` | Igual que `daily` pero con umbral de **7 días** |

En los modos `daily` y `weekly`, si la versión local no aparece en el historial de `stable.txt`
(publicada hace más de 7 días), se preselecciona `actualizar` igualmente. Un valor no reconocido
se normaliza automáticamente a `"all"`.

La propiedad `pubsub` es opcional: solo hace falta si el emulador de Pub/Sub local no es el de por
defecto. `mrpack init` la conserva al regenerar el fichero.

| Clave | Significado | Por defecto |
|-------|-------------|-------------|
| `host` | `host:puerto` del emulador (el `PUBSUB_EMULATOR_HOST` con el que se lanzan los servicios) | `localhost:8085` |
| `proyecto` | Proyecto con el que se crean los recursos (`PUBSUB_PROJECT_ID`) | `meteored-local` |
| `pushHost` | Host por el que el emulador, que corre en un docker, llega a los servicios de la máquina | `host.docker.internal` |

Las variables de entorno `PUBSUB_EMULATOR_HOST`, `PUBSUB_PROJECT_ID` y `MRPACK_PUBSUB_PUSH_HOST` mandan sobre el
fichero. Ver [`pubsub`](#pubsub).

Ejemplo de `config.workspaces.json`:

```json
{
  "workspaces": {
    "i18n": { "enabled": true, "watch": false },
    "browser": {
      "www-frontend": { "compilar": true, "ejecutar": true }
    },
    "services": {
      "www-legacy": { "compilar": true, "ejecutar": false }
    }
  },
  "framework": {
    "patch": "R034",
    "updates": "daily"
  },
  "pubsub": {
    "host": "localhost:8085"
  }
}
```

> **Migración desde formatos antiguos:** hasta 2026.7, `config.workspaces.json` usaba
> `devel`/`packd` como listas planas `{available: string[], disabled: string[]}` a nivel
> raíz (sin agrupar por `deploy.type`), un `i18n: boolean` también a nivel raíz (equivalente
> solo a `workspaces.i18n.enabled`; no existía nada equivalente a `watch`), más una propiedad
> `services` (mapa de variables de entorno por servicio) que nunca llegó a consumirse en
> ningún sitio. `mrpack init`/`devel -c` migra automáticamente ese formato antiguo a
> `workspaces`, y `services` deja de generarse. Los flags por workspace se llamaron
> brevemente `packd`/`devel` (dentro ya de `workspaces`) antes de renombrarse a
> `compilar`/`ejecutar`; esa migración también es automática. El cursor de patches también
> vivió a nivel raíz como `patch` antes de trasladarse a `framework.patch`; también se migra
> automáticamente (y `yarn run patch:apply`, que lee el mismo cursor, acepta ambas ubicaciones).

#### Timeout de pausa del compilador

> Solo aplica en modo watch (`-w`); sin él, el compilador termina por sí solo tras compilar.

Para los frameworks `meteored` y `nextjs`, el compilador se pausa automáticamente
tras **5 minutos de inactividad** para liberar recursos. Se reactiva en el siguiente
cambio de fichero.

#### Edición manual de `mrpack.json` durante `devel`

> Solo aplica en modo watch (`-w`); sin él no se registra ningún watcher de ficheros.

El watcher de cada workspace **solo observa** los cambios de `mrpack.json` mientras
`mrpack devel` está en marcha: recarga el manifest en memoria (de forma síncrona y sin
tocar disco) para decidir si debe reiniciar el compilador (p. ej. si cambia el bundler
coherente) o aplicar cambios de habilitación/ejecución, pero **no escribe** ni normaliza
`mrpack.json` ni sincroniza `package.json` (`scripts.dev`, `scripts.packd`, etc.) en este
ciclo. Esa normalización/escritura solo ocurre en la fase de primera lectura: al arrancar
el proceso (construcción inicial del workspace) y en `yarn mrpack init`.

Además, si al guardar el fichero queda momentáneamente con un JSON sintácticamente
inválido (habitual mientras se edita a mano), **no se resetea ni se sobrescribe** con los
valores por defecto: el error se registra en el log y se conserva la configuración previa
hasta que el fichero vuelva a ser JSON válido. Solo se regenera con los valores por
defecto cuando el fichero no existe.

#### Log de compilación (`output/compilar.md`)

En modo `-c`, la salida del compilador de cada workspace se persiste en
`<workspace>/output/compilar.md` además de mostrarse por consola.

- Al arrancar el compilador se crea (o rota) el fichero:
  si ya existe `compilar-old.md` se elimina, `compilar.md` se renombra a `compilar-old.md`
  y se abre un nuevo `compilar.md` con la fecha/hora local de inicio.
- Cada evento de salida del compilador genera un bloque Markdown independiente:
  ```
  **HH:MM:SS**
  ` `` `
  …líneas de salida…
  ` `` `
  - [`archivo.ts:línea:col`](ruta/relativa)

  ---
  ```
- Las referencias a ficheros de código detectadas en la salida (`*.ts`, `*.scss`, etc.)
  aparecen como **enlaces** al final del bloque en el `.md` (rutas relativas al directorio
  `output/`) y como **rutas absolutas clicables** (`archivo:línea:columna`) en el stdout de la consola.
  Los duplicados se eliminan y el listado se ordena por nombre/fila/columna.
- Todas las marcas temporales usan la **hora local** del sistema (no UTC).

#### Ejemplos

```bash
# Compilar los workspaces habilitados una única vez (el proceso termina al acabar)
yarn mrpack devel -c

# Compilar en modo watch: recompila al detectar cambios, el proceso queda en ejecución
yarn mrpack devel -c -w

# Compilar y ejecutar todos los workspaces en modo watch
yarn mrpack devel -c -e -f -w

yarn mrpack devel -e

# Ejecutar contra el emulador de Pub/Sub local (da de alta y vigila la topología de los mrpack.pubsub.ts)
yarn mrpack devel -e -p

# Ejecutar solo `amateur` contra el emulador (aunque config.workspaces.json tenga más workspaces encendidos)
yarn mrpack devel -e -p --solo=amateur
```

#### Ejecutar contra el emulador de Pub/Sub (`-p`)

Con `-e -p` (el script raíz `yarn run devel-pubsub` es lo mismo), `devel` prepara el emulador **antes de lanzar ningún
servicio**, cuando ya existen todos los `Service` pero no se ha arrancado nada:

1. Si el repo no tiene ningún `mrpack.pubsub.ts`, termina con error (`Este repo no declara recursos de Pub/Sub …: usa "Ejecutar"`).
2. Comprueba que el emulador responde. **Nunca arranca el docker**: si no está levantado, lo dice y no hace nada más.
3. Evalúa los `mrpack.pubsub.ts`, fusiona la topología y la da de alta (modo `arranque`: crea lo que falta, corrige el
   push y recrea lo que difiere), con una línea de log por recurso (`[PUBSUB  ]`).
4. Lanza cada servicio con `PUBSUB_EMULATOR_HOST` y `PUBSUB_PROJECT_ID` en el entorno de su proceso de **ejecución**
   (no en el de los compiladores). Esas variables no se escriben en ningún fichero.
5. Deja una vigilancia (cada 15 s): si el emulador se reinicia (arranca vacío), repone la topología y lo registra
   (`topología restaurada: …`); si cambia algún `mrpack.pubsub.ts`, lo vuelve a evaluar (si falla, lo registra y sigue con
   la anterior). Con los servicios en marcha **solo crea lo que falta**: lo que difiere de la declaración se avisa una vez y no
   se toca, porque recrear una suscripción les quitaría los mensajes en vuelo. Si el emulador no responde, avisa una sola
   vez hasta que vuelva. Antes de cada reinicio automático de un servicio caído (a los 30 s) o de un cronjob (a los 10 min)
   hace una pasada más.

**Falla hacia el lado seguro:** si cualquiera de los pasos 1 a 3 falla (sin declaraciones, emulador caído, declaración
inválida o en conflicto), **no se lanza ningún servicio** y el proceso termina con código distinto de cero: con `-p` nunca
se ejecuta contra Google Cloud sin avisar. `-p` sin `-e` se ignora con un aviso.

#### Ejecutar solo algunos workspaces (`--solo`)

`--solo=<ws>[,<ws>]` ejecuta únicamente los workspaces indicados y **no mira** el flag `ejecutar` de
`config.workspaces.json` (un workspace apagado ahí se ejecuta igualmente si está en la lista). Todo lo demás se respeta:
`-e`, el runtime, `enabled` y `devel.enabled` del `mrpack.json`. Si algún nombre no es un workspace ejecutable, termina con
error y la lista de los disponibles, sin lanzar nada. No afecta a la compilación (`-c`).

---

### `deploy`

> Fichero: `services/www-frontend/mrpack.json`

Compila todos los workspaces para un entorno de producción o test.
No activa watch; produce los bundles finales optimizados.

```
yarn mrpack deploy --env=<entorno>
```

| Opción | Valores | Descripción |
|--------|---------|-------------|
| `--env` | `produccion` \| `test` | Entorno de compilación (obligatorio) |

#### Ejemplos

```bash
# Compilar para producción
yarn mrpack deploy --env=produccion

# Compilar para test/staging
yarn mrpack deploy --env=test
```

---

### `config`

Gestor interactivo de `config.workspaces.json`. Sin opciones abre un menú TUI.

```
yarn mrpack config
```

#### Workspaces

Una única pantalla (sin submenús) con una fila por entrada gestionable, cada una con sus
propias casillas:

| Fila | Casillas | Descripción |
|------|----------|-------------|
| **i18n** *(primera fila, solo si el proyecto tiene workspace `i18n`)* | `enabled`, `watch` | Persisten en `workspaces.i18n.enabled`/`.watch` |
| *(resto de workspaces, en orden alfabético)* | `compilar` y/o `ejecutar` (según aplique) | Persisten en `workspaces.<grupo>.<nombre>.compilar`/`.ejecutar` |

**Reglas de visibilidad de las casillas `compilar`/`ejecutar`** (las mismas que aplica `mrpack init`):

| Workspace | Casilla `compilar` | Casilla `ejecutar` |
|-----------|--------------------|--------------------|
| `deploy.runtime = "php"` | ✗ | ✗ |
| `deploy.runtime = "browser"` o `"cfworker"` | ✓ | ✗ |
| `deploy.runtime = "node"` (`build.framework = "meteored"` o `"nextjs"`) | ✓ | ✓ |

Un workspace sin ninguna casilla aplicable no aparece en la lista. Todo se edita y se guarda
desde esta misma pantalla, en una sola confirmación (`Intro`).

#### Framework

Submenú con dos acciones:

**Autoupdates** — selector de radio para `framework.updates`:

| Valor | Comportamiento |
|-------|----------------|
| `all` *(por defecto)* | Todos los paquetes con update quedan preseleccionados al arrancar `devel -c` |
| `daily` | Solo se preselecciona si la versión instalada tiene **≥ 1 día** de antigüedad |
| `weekly` | Igual que `daily` pero con umbral de **7 días** |

**Patches** — muestra el valor actual de `framework.patch` y permite eliminarlo para que `patch:apply` reaaplique todos los patches desde el inicio en el próximo arranque.

#### Navegación

| Tecla | Efecto |
|-------|--------|
| `↑` / `↓` | Navegar entre opciones (o entre filas, en "Workspaces") |
| `Intro` | Confirmar / seleccionar |
| `Esc` / `←` | Cancelar / volver al menú anterior *(en "Workspaces" solo `Esc`: `←` navega entre casillas)* |
| `Espacio` | Alternar checkbox o confirmar radio |
| `a` / `n` | Marcar todos / desmarcar todos (checkboxes o, en "Workspaces", todas las casillas) |
| `→` | Solo en "Workspaces": navegar hacia la siguiente casilla de la fila activa |

---

### `framework`

Gestiona los frameworks compartidos entre proyectos del monorepo.
Los frameworks son paquetes de código reutilizable almacenados en un bucket de GCS.

```
yarn mrpack framework [opciones]
```

| Opción | Descripción |
|--------|-------------|
| `-u` / `--update` | Abre la tabla interactiva filtrada a los paquetes con update disponible, preseleccionados en `actualizar`. |
| `-r` / `--reset`  | Abre la tabla interactiva filtrada a los paquetes instalados, preseleccionados en `resetear`. |
| `-s` / `--send`   | Abre la tabla interactiva filtrada a los paquetes con cambios locales, preseleccionados en `enviar` / `actualizar+enviar`. |
| `-y` / `--yes`    | Junto con `-u`, `-r` o `-s`: **omite la tabla** y aplica la acción directamente sobre todos los paquetes sin interacción. |
| `-b` / `--borrados` | Gestiona la lista de rutas borradas de un framework (`borrados.json`): sacar rutas para resucitarlas y recuperar su último contenido publicado. Ver «Rutas que el paquete ya ha borrado». |
| `--resucitar=<paquete>:<ruta>` | Deja enviar una ruta de la lista (o `<directorio>/`). Repetible. |

Sin opciones abre un **gestor interactivo** con la tabla completa de paquetes
disponibles: `@mr/cli`, `@mr/core/*`, `@mr/user/*` y los paquetes legacy `framework/services-*`
ya instalados.

> **Nota:** al arrancar el modo de desarrollo (`yarn mrpack devel -c`) también se comprueba si
> hay actualizaciones de frameworks. Si las hay, aparece la misma tabla interactiva en modo
> `--update`, mostrando **únicamente** los paquetes con update disponible (el resto no aparece
> en la tabla), con un **timeout de 5 segundos**: si no se interactúa, se confirma la selección
> automáticamente. La preselección de cada paquete depende de la propiedad `framework.updates`
> de `config.workspaces.json` (ver sección [`devel`](#devel)); con `"all"` (por defecto) todos
> los paquetes con update quedan preseleccionados en `actualizar`.

> **Patches automáticos:** tras instalar, actualizar o resetear cualquier framework,
> `mrpack framework` ejecuta automáticamente `yarn run patch:apply` con la salida visible
> en consola, **antes** de recompilar `@mr/cli`. Si no hay patches nuevos, el comando
> finaliza de inmediato sin escanear el monorepo.

> **Resolución automática de dependencias al instalar:** cuando se instala un framework,
> `mrpack` lee sus `devDependencies` de tipo `@mr/*` y, si alguna no está presente
> localmente, la descarga e instala. El proceso es recursivo: cada framework instalado
> por dependencia pasa por el mismo control, garantizando que el árbol completo de
> dependencias queda satisfecho antes de ejecutar `yarn install`.

> **Validación de dependencias al desinstalar:** antes de eliminar un framework se
> comprueba si otro framework instalado (que no se vaya a desinstalar en la misma
> operación) depende de él. Si existe algún bloqueador, la desinstalación se cancela con
> un aviso `⚠`. La validación es iterativa: si bloquear un framework libera o bloquea
> a otros en cadena, se repiten los pases hasta que el conjunto sea estable. Solo los
> frameworks que superan la validación se desinstalan; para ellos, `mrpack` elimina
> previamente sus entradas de `devDependencies` en los workspaces consumidores
> (`services/`, `cronjobs/`, `jobs/`, `packages/`) y a continuación ejecuta
> `yarn install` para reflejar los cambios.

> **Log HTML automático al enviar:** cuando se publica una versión (`--send`), `mrpack`
> genera un fichero HTML con el detalle del push (autor, versiones, ficheros creados /
> eliminados / modificados y diff unificado de cada fichero cambiado) y lo sube al mismo
> bucket de GCS en la ruta `logs/{framework}/{YYYY-MM-DD}/{datetime}_{version}_{autor}.html`.
> Este log está diseñado para ser legible en Chrome y procesable por agentes de IA.

> **Check preventivo de autoría al enviar:** cuando hay acciones `enviar` o
> `actualizar+enviar`, `mrpack` valida el autor git al inicio (antes de instalaciones,
> updates o reseteos). La resolución se hace en este orden: `git config user.name`
> (local), `git config --global user.name` y, como último recurso,
> `GIT_AUTHOR_NAME`/`USERNAME`.

#### Modos de tabla

Cada flag abre una vista restringida de la tabla con solo las columnas y paquetes relevantes:

| Modo | Paquetes mostrados | Acciones disponibles | Preselección |
|------|--------------------|---------------------|--------------|
| Sin flag (completo) | Todos | `nada`, `instalar/actualizar`, `desinstalar`, `resetear`, `enviar` | `nada` siempre |
| `--update` | Solo con update disponible | `nada`, `actualizar` | `actualizar` para los que corresponda según `framework.updates` |
| `--reset` | Solo instalados | `nada`, `resetear` | `resetear` |
| `--send` | Solo con cambios locales | `nada`, `enviar` / `actualizar+enviar` | `enviar` o `actualizar+enviar` según corresponda |

#### Columnas de la tabla

| Columna | Descripción |
|---------|-------------|
| `tipo` | `""` para `@mr/cli`, `core`, `user` o `legacy` |
| `nombre` | Nombre corto del paquete (sin tipo) |
| `instalada` | Versión instalada localmente, o `no instalado` |
| `disponible` | Versión más reciente en GCS, o `desconocido` |
| `acción` | Selector de radio buttons para la acción a aplicar |
| `enviar` | Solo aparece si algún paquete tiene cambios locales pendientes de publicar. La celda se muestra **en verde** cuando el paquete puede enviarse directamente (sin update remoto pendiente), o **en cyan** con el texto `"actualizar+enviar"` cuando hay un update remoto pendiente (proceso de dos pasos). Si ningún paquete tiene cambios locales, la columna no aparece. |

#### Acciones disponibles por paquete

Las opciones se muestran como radio buttons en orden fijo. Si una opción no aplica a un
paquete, se reserva el hueco para mantener la alineación visual de columnas.

| Acción | Cuándo aparece |
|--------|----------------|
| `nada` | Siempre |
| `instalar` / `actualizar` | Solo si hay versión remota disponible (y es más reciente). La columna completa se oculta si ningún paquete la tiene. |
| `desinstalar` | Solo si está instalado y no es `@mr/cli` ni `legacy` |
| `resetear` | Solo si está instalado |
| `enviar` | Solo si hay cambios locales y **no** hay update remoto pendiente. Se muestra en **verde**. |
| `actualizar+enviar` | Si hay cambios locales **y** un update remoto pendiente. Proceso de dos pasos: primero aplica el update y, si el merge no genera conflictos, envía los cambios. Se muestra en **cyan**. |

#### Detección de cambios locales

El gestor compara el hash del árbol de ficheros local con el hash almacenado
en el ZIP estable de GCS (`stable-${version}.zip`), exactamente igual que hace
`mrpack upload` antes de subir. Esta comprobación se realiza en paralelo durante
la carga inicial y no modifica ningún fichero local permanentemente.

Si el ZIP no existe en GCS (paquete nuevo o nunca publicado), se considera que
hay cambios pendientes (`enviar` disponible por defecto).

El hash de cada fichero `.ts` se calcula **sobre el cuerpo del fichero sin el bloque
de autoría**, de modo que cambiar únicamente la cabecera (fecha, versión…) no genera
un `send` innecesario.

#### Ficheros marcadores

Dentro de cada directorio de un paquete se pueden colocar ficheros especiales que
ajustan el comportamiento del empaquetado y la detección de cambios:

| Fichero | Efecto |
|---------|--------|
| `.mr-ignore` | Las entradas listadas se excluyen completamente del paquete (no se empaquetan ni contribuyen al hash). |
| `.mr-bin` | Las entradas listadas se tratan como binarias: al recibir un update se sobreescriben directamente sin intentar un merge 3-way. |
| `.mr-nohash` | Las entradas listadas se incluyen en el ZIP al publicar, pero su hash **no contribuye** al hash del directorio padre. Los cambios en esos hijos no disparan la detección de cambios del paquete. |

Además, en **cualquier nivel** del árbol se ignoran siempre, sin necesidad de declararlos:

| Entrada | Motivo |
|---------|--------|
| `.DS_Store` | basura de Finder |
| `node_modules` | dependencias instaladas |
| `tmp` | directorio de trabajo; ahí compilan, p. ej., las pruebas de `services-comun` (`tmp/spec`) |
| `*.tsbuildinfo` | caché incremental de `tsc`, en cualquiera de sus variantes de nombre |

Todos son transitorios y están ignorados por git en todo el monorepo, así que ningún paquete puede depender
de enviarlos: lo que hubiera dentro no sobreviviría a un clon limpio. También se descartan los ficheros cuyo
nombre contiene `~` o acaba en `.bak`.

> `*.tsbuildinfo` se declaraba antes paquete a paquete en los `.mr-ignore`, y eso fallaba en silencio en los
> que nadie se acordó de crear: `services-comun-status` y `@mr/core-workload` estaban enviando el suyo (87 y
> 74 KB). Al pasar a ser incorporado, los `.mr-ignore` que solo servían para eso se han borrado.

**Ejemplo de `.mr-nohash`:** para que los cambios en `bin/min/` no generen una nueva
versión del paquete, crear el fichero `bin/.mr-nohash` con el contenido:

```
min
```

#### Recompilación al enviar

Al enviar con `mrpack framework`, todo paquete que **envía** su `bin/min/` —el que lo lista en
`bin/.mr-bin` y no lo excluye en `bin/.mr-ignore`; hoy `@mr/cli`, porque `@mr/core-i18n` lo excluye—
se recompila en modo producción (`yarn run compile`) dentro de `Paquete.push()`, y se anota el
`bin/hash.md5` resultante. Si la compilación falla, ese paquete **no se envía**, se avisa al final y
se sigue con los demás.

El momento importa, y por dos motivos:

- **Después de estampar los bloques de autoría.** El sourcemap lleva el contenido de las fuentes,
  bloques incluidos. Un bundle compilado antes de estamparlos no es el que sale de compilar lo que
  queda en el repo, así que su `bin/hash.md5` no cuadraría con el de nadie que compile después y no
  serviría para detectar que el binario está al día.
- **Antes de empaquetar, rehaciendo los hashes de `bin/min` en el `status.json`.** El receptor solo
  sobrescribe un fichero `.mr-bin` si su hash cambia entre versiones; con los hashes de antes de
  compilar, el ZIP llevaría el bundle nuevo y nadie lo aplicaría. Se rehace solo ese nodo: está en
  `bin/.mr-nohash`, así que no altera el hash de la raíz.

El `bin/hash.md5` que queda modificado tras el envío se comitea con él.

#### Bloque de autoría

Al publicar una nueva versión, cada fichero `.ts` modificado recibe al inicio del
fichero un bloque de autoría con los siguientes campos:

```typescript
/**
 * Editor: <nombre-autor>
 * Fecha: <fecha-UTC>
 * Hash: <md5-del-cuerpo>
 * Versión: <YYYY.MM.DD+N-autor>
 * Anterior: <versión-publicada-anteriormente>  ← solo si existía una versión previa
 * Proyecto: <url-repositorio-git>              ← solo si hay remoto `origin` configurado
 */
```

| Campo | Descripción |
|-------|-------------|
| `Editor` | Nombre git del autor que realizó el `send` |
| `Fecha` | Fecha y hora UTC del momento de publicación |
| `Hash` | MD5 del cuerpo del fichero sin el bloque de autoría (sirve para verificar integridad) |
| `Versión` | Número de versión del paquete en que se publicó este cambio (formato completo `YYYY.MM.DD+N-autor`) |
| `Anterior` | Versión que figuraba en `Versión` en la publicación anterior del mismo fichero; permite trazar el historial directamente en el fuente |
| `Proyecto` | URL del repositorio git remoto (`origin`) desde el que se realizó el `send`, con credenciales eliminadas. Indica en qué proyecto se introdujo el cambio. Se omite si el repositorio no tiene remoto configurado. |

#### Visor de diff

Al pulsar `d` sobre un paquete instalado con cambios locales o update disponible, se abre
un visor de diff interactivo. El título del panel muestra el nombre del fichero y, cuando
está disponible, el nombre del autor del cambio en `·  por <nombre>` (extraído del
`status.json` del ZIP, no del bloque de autoría del fichero):

- **Diff local** (`enviar`): autor del ZIP base, es decir, quien publicó la versión actualmente
  instalada.
- **Diff remoto** (`actualizar`): autor del ZIP remoto, quien introdujo el cambio entrante.
- **Diff side-by-side** (`ambos`): se muestra el autor del lado remoto (el cambio del update).

La fuente de autoría es `status.json`, por lo que cubre **todos los tipos de fichero**,
no solo `.ts`. El `status.json` incluye también el campo `proyecto` con la URL del
repositorio desde el que se realizó el `send` (sin credenciales), lo que permite saber
en qué proyecto se introdujo cada cambio.

#### Verificación de versión antes de enviar

Justo antes de aplicar cualquier acción de envío (`enviar` o `actualizar+enviar`),
el gestor consulta de nuevo la versión remota actual de cada paquete afectado.
Si la versión cambió desde que se cargó la tabla (alguien más publicó mientras),
se muestra un aviso `⚠` y la tabla se recarga para que el usuario vuelva a elegir.

#### Logs de actualización

Cada vez que se aplica un `applyUpdate` (acciones `instalar`, `actualizar`, `resetear` o
`actualizar+enviar`), el resultado se persiste en:

```
tmp/log/<nombre-seguro>.pull.md
```

donde `<nombre-seguro>` es el nombre npm del paquete con los caracteres `@` y `/` sustituidos
por `-` y sin guiones iniciales (por ejemplo `mr-core-dev.pull.md`).

El fichero se sobreescribe en cada actualización con formato Markdown y enlaces
clickables a los ficheros afectados:

```markdown
# Update @mr/core-dev

- Fecha: 2026-05-14 10:30:00 UTC
- Versión local: 2026.5.1+1
- Versión remota: 2026.5.14+1

## Archivos

| Estado | Archivo |
|---|---|
| OK | [`src/index.ts`](../../@mr/core/dev/src/index.ts) |
| OK | [`package.json`](../core/dev/package.json) |
| Error | [`src/conflicto.ts`](../../@mr/core/dev/src/conflicto.ts) |

## Salida del proceso

<salida adicional del proceso>
```

Si `applyUpdate` lanza una excepción (por ejemplo, un fallo al descargar el paquete o al
aplicar el merge), no hay ficheros afectados (`entradas` queda vacío), pero el log se
escribe igualmente e incluye una sección `## Error` con el mensaje/stack de la excepción,
justo antes de `## Salida del proceso`:

```markdown
## Error

<mensaje o stack de la excepción>
```

En este caso se imprime también un aviso `⚠` con la ruta al log, y en el flujo
`actualizar+enviar` el envío (`push`) se omite para ese paquete.

#### Ficheros que la versión nueva borra

Un fichero que la versión nueva ya no trae se borra si está igual que en la versión anterior. Si no
—tiene cambios locales, o no era del paquete y estaba dentro de un directorio que se borra— se queda
en local con estado **`Conservado`** en el log, que además lo lista en una sección `## Conservados`.
Un directorio que se borra se recorre fichero a fichero: se borran los intactos y solo se quedan los
conservados (antes se quedaba entero, sin aviso, en cuanto uno de ellos no cuadraba).

Hay que ocuparse de ellos a mano: desde la versión nueva ya no constan como del paquete, así que
**ningún update posterior los borra y el siguiente envío los subiría como nuevos**. Por eso la línea
del paquete sale en `[CONFLICTO]`, se imprime un aviso `⚠` con la lista y el log, y en
`actualizar+enviar` el envío se omite.

#### Rutas que el paquete ya ha borrado (`borrados.json`)

La vía más frecuente por la que reaparecían en el bucket ficheros borrados no pasa por el update: un
merge de git entre ramas con versiones distintas del framework conserva los ficheros que solo tiene
una de ellas y adelanta la `version` del `package.json`, sin que `mrpack` llegue a aplicar el update
que los borraba. Lo mismo con un fichero que git ignora y que llega borrado por `git pull`. Para
`mrpack` son ficheros locales, y el envío los subía como nuevos.

Para cortarlo, cada paquete tiene en el bucket, junto a `stable.txt`, un `borrados.json` con cada ruta
que ha borrado y los hashes con los que se borró. Va aparte del ZIP a propósito: un `@mr/cli` anterior
que envíe no lo toca, así que no se pierde mientras queden repos sin actualizar.

- **El envío** lo actualiza (añade lo que la versión anterior tenía y la nueva no; quita lo que vuelve a
  enviarse) y **se niega a subir como nueva una ruta de la lista**: el paquete no se envía y el aviso
  lista las rutas. Casi siempre son restos que hay que borrar. Si de verdad hay que recuperar una,
  `yarn mrpack framework --resucitar=<paquete>:<ruta>` (una opción por fichero, o `<directorio>/` para
  todo lo que cuelga de él; p. ej. `--resucitar=@mr/cli:manifest/workspace/index.md`). Al enviarse, sale
  de la lista; mientras tanto, el update tampoco la borra.
- **Orden de subida del envío:** ZIP → `borrados.json` → `stable.txt`. Si se corta antes de
  `stable.txt`, la versión no llega a publicarse y el reintento vuelve a calcular la lista.
- Si `borrados.json` no se puede leer o no tiene la forma esperada, el update sigue sin él (los restos se
  quedan y queda dicho en el log) y el envío no se hace.
- **El update** borra los restos que siguen en disco con el mismo contenido que se publicó (no pueden
  ser trabajo de nadie), con estado **`Resto borrado`** y aviso, y deja como `Conservado`, con aviso, los
  que tienen otro contenido.
- **Un borrado también puede ser el accidente.** Un envío desde un árbol desfasado borra ficheros
  vigentes igual que otro los resucita (pasó con los `.run` de `@mr/cli` en octubre). Por eso cada envío
  avisa de lo que borra y queda vetado, y el bloqueo dice quién y cuándo borró cada ruta y plantea las
  dos hipótesis: restos que hay que borrar, o un borrado accidental que hay que deshacer con
  `--resucitar`. Si el mismo envío resucita rutas y borra otras vigentes, lo señala como árbol desfasado.
- Lo que cuelga de un directorio binario (`.mr-bin`, p. ej. `bin/min`) no entra: cambia de nombre en
  cada compilación.

**Gestionar la lista: `yarn mrpack framework --borrados`.** Para resucitar algo sin escribir rutas a mano:

1. Se elige el framework (sale cuántas rutas borradas tiene cada uno).
2. Sale su lista agrupada por directorio, con la versión que borró cada ruta y si sigue en tu disco
   (`resto`, con el contenido que se publicó, u `otro contenido`). Se marcan rutas sueltas o un
   directorio entero.
3. Para las que no están en disco, ofrece escribir en local su último contenido publicado, sacado del
   ZIP de la versión anterior a la que las borró (prueba las cinco anteriores). Solo toca el disco.
4. Después pregunta si sacarlas también de `borrados.json` en el bucket: desde ese momento ningún envío
   las frena y ningún update las borra, **en todos los monorepos**, aunque nadie llegue a enviarlas. Si
   se contesta que no, se envían igual con `--resucitar` (y salen de la lista al enviarse), sin dejar la
   protección quitada entre medias. **Pero si alguna está en disco con el contenido que se publicó**
   (recuperada en el paso 3, o un resto que ya estaba), sacarlas es la opción por defecto: mientras
   sigan en la lista, el siguiente update —también el que lanza `devel` solo— las borra como restos
   antes de que se envíen. Si aun así se dice que no, lo avisa con la lista de las que se borrarían. Si un envío ha cambiado la lista mientras tanto, no se guarda y hay
   que repetirlo (la escritura lleva precondición sobre la generación de GCS; el envío también).
5. Para que vuelvan al paquete hay que enviarlo: `yarn mrpack framework -s`.

Si hay conflictos de merge en algún fichero, la línea de progreso del paquete muestra
`[CONFLICTO]` (en morado) en lugar de `[OK       ]`. Una vez terminadas todas las
actualizaciones en paralelo, se imprimen los avisos con la ruta al fichero de log:

Además, `mrpack` mantiene automáticamente un índice en:

```
tmp/log/index.md
```

Este índice incluye enlaces clickables a todos los logs `.pull.md` y `.push.md` disponibles
en `tmp/log/` para abrirlos rápidamente desde el entorno.

#### Proceso `actualizar+enviar`

Cuando se selecciona esta acción para un paquete:
1. Se aplica el update remoto con mezcla 3-way (`applyUpdate`).
2. Si el merge **no** genera conflictos → se envían los cambios locales (`push`).
3. Si el merge **genera conflictos** → se muestra un aviso con los ficheros afectados
   y **no** se realiza el push. El usuario debe resolver los conflictos manualmente
   antes de volver a enviar. Los ficheros con conflictos quedan registrados en el log.

#### Navegación

| Tecla | Modo completo | Modo `--update` | Modo `--reset` | Modo `--send` |
|-------|---------------|-----------------|----------------|---------------|
| `↑` / `↓` | Moverse entre paquetes | ✓ | ✓ | ✓ |
| `←` / `→` | Cambiar acción del paquete activo | ✓ | ✓ | ✓ |
| `Intro` | Aplicar todos los cambios | ✓ | ✓ | ✓ |
| `Esc` / `Ctrl+C` | Cancelar sin cambios | ✓ | ✓ | ✓ |
| `n` | Seleccionar **nada** en todos | ✓ | ✓ | ✓ |
| `a` | Seleccionar **actualizar** en todos | ✓ | ✓ | — |
| `r` | Seleccionar **resetear** en todos | ✓ | — | ✓ | — |
| `e` | Seleccionar **enviar** en todos | ✓ | — | — | ✓ |

#### Tipos de paquete y ubicación

| Formato npm | Tipo | Directorio local |
|-------------|------|------------------|
| `@mr/cli` | *(cli)* | `@mr/cli/` |
| `@mr/core-<name>` | `core` | `@mr/core/<name>/` |
| `@mr/user-<name>` | `user` | `@mr/user/<name>/` |
| `services-<name>` | `legacy` | `framework/services-<name>/` |

> Los paquetes `legacy` solo aparecen en el listado si ya están instalados localmente.
> No se puede desinstalar ni `@mr/cli` ni paquetes `legacy` desde este gestor.

#### Ejemplos

```bash
# Abrir el gestor interactivo completo
yarn mrpack framework

# Elegir qué paquetes actualizar (tabla filtrada, preseleccionados)
yarn mrpack framework --update

# Actualizar todos sin preguntar
yarn mrpack framework --update --yes

# Elegir qué paquetes resetear
yarn mrpack framework --reset

# Resetear todos sin preguntar
yarn mrpack framework --reset --yes

# Elegir qué paquetes enviar
yarn mrpack framework --send

# Enviar todos los paquetes con cambios sin preguntar
yarn mrpack framework --send --yes
```

---

### `init`

Inicializa la configuración del proyecto. Crea o regenera los ficheros de configuración
necesarios para que el monorepo funcione correctamente.

Entre otras acciones:
- Descarga automáticamente los paquetes `@mr/core/*` ausentes.
- En **todos** los workspaces, las `devDependencies` que apuntan a otro workspace del mismo monorepo
  pasan a `workspace:*` (`init/workspace-deps.ts → checkWorkspaceDeps()`). Con `"*"`, Yarn podría
  resolverlas contra npm si el nombre o la versión dejaran de casar con el workspace local.
- Deja la raíz preparada para `yarn lint` (`init/lint.ts → checkLint()`): fija sus
  `devDependencies` a `eslint` y `@mr/core-lint` —la versión de `eslint` sale de
  `@mr/core/lint/package.json`—, escribe los scripts `lint`/`lint:fix` y un `eslint.config.mjs` de una
  línea que reexporta `@mr/core-lint/config`. Cualquier otra `devDependency` de la raíz desaparece: la
  raíz no es sitio para dependencias de nadie. Si faltara `@mr/core/lint`, la deja sin linter, como antes.
- Crea (o corrige) el enlace `.github` → `@mr/core/dev/.github`. En **Linux/macOS** se
  crea un symlink relativo estándar; en **Windows** se usa una *junction* de directorio,
  que no requiere permisos de administrador ni Developer Mode.
- Crea (o corrige) el enlace `AGENTS.md` → `@mr/core/dev/AGENTS.md`.
- Crea (o corrige) el enlace `CLAUDE.md` → `@mr/core/dev/CLAUDE.md`. Este fichero canónico
  contiene los imports `@AGENTS.md` y `@.github/copilot-instructions.md`, ya que Claude Code
  no lee ninguno de los dos automáticamente (ni siquiera de forma transitiva: la mención a
  `.github/copilot-instructions.md` dentro de `AGENTS.md` es texto entre backticks, no un
  import) y así reutiliza las mismas instrucciones sin duplicarlas.
- Crea (o corrige) el enlace `CONTRIBUTING.md` → `@mr/core/dev/CONTRIBUTING.md` (nueva
  `initContributing()`, mismo patrón que `initAgents()`/`initClaude()`). Ese fichero
  canónico documenta las convenciones de ramas (git-flow del monorepo), versionado y
  despliegue (Cloud Build) — enlazado desde `CLAUDE.md` (import `@CONTRIBUTING.md`) y
  desde `.github/copilot-instructions.md`.
- Por cada workspace en `services/`, `packages/`, `jobs/` y `cronjobs/`, propaga de forma
  recursiva las `dependencies` **y** `optionalDependencies` de producción de todos sus
  `devDependencies` de tipo `@mr/*` (incluidas las dependencias transitivas), resolviendo
  conflictos de versión eligiendo siempre la más reciente.
- `bufferutil` se elimina de `dependencies` si estuviera presente (por propagación transitiva
  o por declaración previa), ya que este módulo nativo solo debe aparecer en `optionalDependencies`.
- Escribe el `.node-version` de la raíz con la versión mayor de Node del framework (`NODE_VERSION`
  en `init/node.ts`, hoy `26`), que usan `fnm` en local y el pipeline: ver
  [«Versión de Node»](deployment/README.md#versión-de-node).
- Elimina artefactos legacy en `@mr/cli` si existen (`status.json`, `bin/mrdev.js`, las configuraciones de
  ejecución antiguas `.run/develop =_ Ejecutar (Todos).run.xml` y `.run/cli =_ PUSH.run.xml` y los directorios
  `manifest/workspace/` y `src/mrlang/`, que hay copias locales que siguen restaurando al enviar el framework).
- Gestiona el campo `resolutions` del `package.json` raíz: elimina entradas obsoletas
  (`@elastic/elasticsearch`, `@types/node`, `mysql2`, `gaxios`, `node-fetch`) y
  borra el campo si queda vacío.
- En la autocorrección de `Dockerfile` por workspace, solo inserta `ENV NODE_ENV=production`
  (junto a `COPY ./yarn.lock ./`) cuando `deploy.runtime = "node"`.
- Con `deploy.runtime = "node"`, deja Yarn preparado en el `Dockerfile` propio igual que en los de
  `deployment/std` (`init/dockerfile.ts → parchearCorepack()`), para que el pod no lo descargue al
  arrancar: en cada etapa que usa Yarn, `npm install -g corepack && corepack enable` (sustituye el
  antiguo `corepack prepare yarn@latest --activate`) y `corepack install` detrás del `COPY` del
  `package.json` raíz; en la etapa intermedia que instala las dependencias, si el Dockerfile es de
  Alpine, `apk add --no-cache build-base python3` (para `bufferutil` en arm64); en la última etapa,
  `COREPACK_HOME` fijo y la comprobación sin red `COREPACK_ENABLE_NETWORK=0 yarn --version`. Por qué, en
  [«Yarn ya preparado en la imagen»](deployment/README.md#yarn-ya-preparado-en-la-imagen). Una etapa
  que habilita corepack de otra forma, o que no copia el `package.json` raíz, no se toca y sale un
  aviso en rojo para revisarla a mano.
- Con `deploy.runtime = "node"`, deja también el arranque del `Dockerfile` propio como el de `deployment/std`
  (`init/dockerfile.ts → parchearArranque()`), para que SIGTERM llegue a Node: la línea
  `RUN echo "yarn workspace ${WS} …" >> run.sh` de la etapa final, con o sin `exec`, pasa a arrancar
  `exec node <yarnPath> workspace ${WS} …` (o `exec yarn …` sin `yarnPath`). Por qué, en el párrafo del entrypoint
  de [`deployment/README.md`](deployment/README.md). Si la etapa final arranca con Yarn de otra forma, no se
  toca y sale un aviso en rojo.
- En los workspaces `framework: nextjs` con `deploy.runtime = "node"`, genera `instrumentation.ts` (`init/instrumentation.ts →
  comprobarInstrumentation()`): el `register()` que arranca el heartbeat de pods de `@mr/core-workload/heartbeat/next`
  (ver «Servicios Next» en el README de `@mr/core-workload`), y deja `@mr/core-workload` en sus `devDependencies`
  (`workspace:*`, se empaqueta como `@mr/core-network`; `dd-trace` ya lo asegura para todos). **Solo lo crea si no existe ningún
  `instrumentation.*` (raíz o `src/`, cualquier extensión) y nunca reescribe uno existente**: es idempotente. Si hay uno que no llama a
  `iniciarHeartbeatNext()`, no lo pisa y sale un aviso en rojo (ese servicio no emitirá heartbeat hasta que se añada la llamada a mano).
  Solo en workspaces habilitados (`enabled`) y solo si el monorepo trae `@mr/core/workload/heartbeat/next/index.ts`; si no, avisa de actualizar el framework. El `next.config.js` de `services-comun` mete el emisor en el `buildId` cuando existe `instrumentation.*` **en la raíz** (misma lista de extensiones); si el válido está solo en `src/`, `init` avisa.
- Normaliza `build.bundler` en `mrpack.json` según runtime/framework:
  `browser -> rspack`, `php/cfworker -> none`, `node+nextjs -> none`, `node+componentes -> rspack`,
  `node+bundle.web -> rspack`. La condición de `componentes` mira tanto el bundle principal
  (`build.bundle.componentes`) como cualquier entrada de `build.bundle.web[]`; la de `bundle.web`
  se cumple con que exista al menos un bundle web adicional, tenga o no `componentes`, ya que
  esbuild no soporta `bundle.web` en absoluto (solo compila una única entrada Node).
  En los casos `node` donde el valor por defecto es `esbuild`, si el usuario establece
  manualmente `rspack` se respeta (no se corrige automáticamente).
  Excepción: si el workspace declara `reflect-metadata` en `dependencies`, o declara algún
  `build.bundle.web[]`, se fuerza `rspack` aunque el runtime/framework apunte a `esbuild` o el
  manifest lo indique explícitamente, ya que esbuild no emite `decoratorMetadata` (necesario
  para que `reflect-metadata` funcione en tiempo de ejecución) ni soporta `bundle.web`,
  mientras que rspack sí soporta ambos (`decoratorMetadata` vía `builtin:swc-loader`, y
  `bundle.web` generando una configuración de bundle adicional por cada entrada).
- En workspaces `node+nextjs`, normaliza `scripts.dev` a `NEXTJS_PORT=<puerto> yarn g:nextjs`
  preservando el puerto legacy detectado en el script anterior: `NEXTJS_PORT=<n>` o
  cualquier invocación que contenga `next dev` seguido de `-p <n>` / `--port <n>` /
  `--port=<n>` (con o sin `yarn`/`yarn run` delante, y con posibles flags adicionales antes
  o después del puerto). Si no encuentra puerto previo, usa `8080` por defecto. El script
  raíz `g:nextjs` ejecuta `next dev` en `$INIT_CWD` con `-p ${NEXTJS_PORT:-8080}`.

  > **Nota:** La resolución `node-fetch` (shim de compatibilidad para Node.js 24.0–24.17)
  > fue necesaria durante el desarrollo pero quedó obsoleta con Node.js **24.18**, que
  > corrige el comportamiento de streams que rompía `node-fetch@2.x`.

- Regenera `.run/` con una acción de depuración (`{type}-{service}.run.xml`) por cada workspace
  cuyo `deploy.type` sea `service`/`cronjob`/`job` y que tenga `enabled: true`,
  `devel.enabled: true` y `build.framework: "meteored"`, permitiendo depurarlo individualmente
  desde el IDE (ver [Integración con IDEs](#integración-con-ides-jetbrains--vs-code)). Si el
  directorio no existe se crea; si ya existe, se eliminan las acciones de workspaces que ya no
  cumplan esas condiciones y se regeneran las vigentes, dejando intactos otros ficheros
  `.run.xml` no gestionados por `mrpack`. Si el monorepo tiene algún `mrpack.pubsub.ts`, genera además las
  acciones de Pub/Sub (ver [`pubsub`](#acciones-del-ide-y-script-raíz)) y el script raíz `devel-pubsub`.
- Conserva el bloque `pubsub` de `config.workspaces.json` (datos del emulador de Pub/Sub local) al regenerar el fichero.
- Regenera el `.yarnrc.yml` con claves ordenadas alfabéticamente y una línea en blanco entre
  cada campo de nivel raíz. Garantiza la presencia de las siguientes opciones de seguridad:

  | Opción | Valor  | Descripción |
  |--------|--------|-------------|
  | `checksumBehavior` | `la`   | Aborta si el checksum de un paquete no coincide |
  | `enableHardenedMode` | `true` | Verifica integridad y bloquea ataques de confusión de dependencias |
  | `enableStrictSsl` | `true` | Valida certificados SSL en todas las descargas |
  | `npmMinimalAgeGate` | `1440` | Rechaza paquetes publicados hace menos de 24 h |
  | `unsafeHttpWhitelist` | `[]`   | Bloquea cualquier descarga por HTTP sin cifrar |

```
yarn mrpack init
```

---

### `pubsub`

Gestiona en el emulador de Pub/Sub local (docker `pubsub` de mrenv, `localhost:8085`, proyecto `meteored-local`) la
topología que los workspaces declaran en su `mrpack.pubsub.ts`. El formato de la declaración y el motor (evaluación,
fusión, cliente REST del emulador) están en
[`@mr/core/dev/README.md`](../core/dev/README.md#topología-pubsub-local-mrpackpubsubts); aquí, el comando.

```
yarn mrpack pubsub <opción>
```

| Opción | Qué hace |
|--------|----------|
| `-u` / `--up` | **Alta**: crea los topics y suscripciones que faltan, corrige el endpoint push (`modifyPushConfig`) y recrea las suscripciones cuyo topic, filtro o `ackDeadline` difieren. Idempotente. |
| `-s` / `--status` | **Estado**: cada recurso declarado (`ok`, `falta`, `difiere` con el detalle), lo que hay en el emulador y no está declarado (con su repo dueño, si lo tiene) y, para cada suscripción push, a qué modo responde el servicio que la recibe. Solo lee. |
| `-r` / `--reset` | **Purgar**: borra y recrea las suscripciones declaradas (con su configuración declarada), descartando sus mensajes pendientes. Los consumidores pull conectados pierden su stream y se reconectan. |
| `-l` / `--limpiar` | **Limpiar**: borra del emulador lo que **este repo** dio de alta y ya no declara. Lo creado a mano, con otra herramienta o por otro repo no se toca nunca. |
| `-h` / `--help` | Ayuda |

Una sola opción por llamada; sin ninguna, muestra la ayuda. Reglas comunes:

- `repo` es el nombre de la carpeta raíz del monorepo: es lo que `mrpack` escribe en la label `mrpack-repo` de lo que da de alta
  y lo que decide qué es «suyo» para `-l`.
- **Repo sin declaraciones** (ningún `mrpack.pubsub.ts`): `-u`, `-s`, `-r` y `-l` dicen
  ``Este repo no declara recursos de Pub/Sub (`mrpack.pubsub.ts`)`` y terminan **sin error y sin comprobar el emulador**.
- **Nunca arranca el docker.** Si el emulador no responde, muestra `mensajeEmuladorCaido(host)` y sale con código distinto de cero.
- Una declaración inválida o en conflicto con otra también termina con error (con el `stderr` del evaluador, líneas
  `<workspace>: <mensaje>`).
- El emulador se busca en `PUBSUB_EMULATOR_HOST` / `PUBSUB_PROJECT_ID` / `MRPACK_PUBSUB_PUSH_HOST`, si no en el bloque
  `pubsub` de `config.workspaces.json` ([ver](#configworkspacesjson)) y, si no, en `localhost:8085` / `meteored-local` /
  `host.docker.internal`.
- La evaluación de las declaraciones va fuera de proceso (`yarn workspace @mr/core-dev node pubsub/evaluar.mjs <raíz> <ws>…`):
  son TypeScript que hay que empaquetar y ejecutar.
- `-r` antes da de alta lo que falte (los topics tienen que existir para recrear las suscripciones).

La comprobación de destino de `-s` hace `GET http://localhost:<puerto>/admin/pubsub/` (timeout de 2 s; el puerto es el de
`push.base`) y lo cuenta, sin fallar por ello:

| El servicio… | Significa |
|--------------|-----------|
| `responde en modo emulador <host> (<proyecto>)` | Correcto: habla con el emulador esperado. |
| `responde contra Google Cloud` | Arrancado sin `-p`: sus mensajes irían a GCP. |
| `responde con otro emulador` | Otro host o proyecto distinto del esperado. |
| `no expone /admin/pubsub/ (framework antiguo)` | Framework sin la ruta (404): actualizar `@mr/core-workload`. |
| `no responde (servicio parado)` | No hay nadie escuchando en ese puerto. |

#### Acciones del IDE y script raíz

Si el monorepo tiene algún `mrpack.pubsub.ts`, `mrpack init` genera además:

| Fichero (`.run/`) | Acción en el IDE | Comando |
|-------------------|------------------|---------|
| `{type}-{service}.pubsub.run.xml` | `ejecutar + pubsub => {type} => {service}` | `devel -e -p --solo={service}` |
| `mrpack-pubsub-ejecutar.run.xml` | `develop => Ejecutar + PubSub` | `devel -e -p` |
| `mrpack-pubsub-compilar-ejecutar.run.xml` | `develop => Compilar + Ejecutar + PubSub` | `devel -c -e -w -p` |
| `mrpack-pubsub-estado.run.xml` | `cli => PubSub estado` | `pubsub -s` |
| `mrpack-pubsub-reset.run.xml` | `cli => PubSub reset` | `pubsub -r` |

- La de cada servicio solo se genera si, entre las `dependencies`/`devDependencies` con protocolo `workspace:` del propio
  workspace y las de todo lo que arrastra (recursivamente), hay algún workspace con `mrpack.pubsub.ts`: es lo que hace que
  el servicio publique o consuma.
- Las cuatro de la raíz se generan siempre que haya alguna declaración en el monorepo.
- Un repo **sin declaraciones** no recibe nada de esto, y si antes lo tenía (porque se retiraron las declaraciones), `init`
  borra estos ficheros (`service-*`/`cronjob-*`/`job-*` y `mrpack-pubsub-*`); los `.run.xml` ajenos no se tocan.
- El script raíz `devel-pubsub` (`yarn mrpack devel -e -p`) tiene el mismo criterio: solo existe si hay declaraciones.

---

### `update`

Inicializa la configuración del proyecto y actualiza las librerías (`yarn install` + configuración).

```
yarn mrpack update
```

> **Patches automáticos:** `yarn mrpack update` aplica automáticamente `yarn run patch:apply`
> después de actualizar los frameworks. No es necesario ejecutarlo a mano salvo que se
> quiera relanzar de forma explícita.
>
> Consulta [`@mr/core/dev/patches/README.md`](../core/dev/patches/README.md) para
> la documentación completa del sistema de parches.

---

### `autodoc`

Genera la documentación automática del proyecto a partir del código fuente.

```
yarn mrpack autodoc --env=<entorno>
yarn mrpack autodoc --out=tmp/autodoc [--servicio=<workspace>]
```

| Opción | Descripción |
|--------|-------------|
| `--env` | Entorno de las credenciales de MySQL donde se guarda la documentación (tablas `openapi_service` y `openapi_version` de la base `doc`) |
| `--out` | Directorio donde escribir `<deployment>.openapi.json`, sin MySQL. Para probar en local |
| `--dry-run` | Genera y valida sin escribir nada |
| `--servicio` | Solo documenta ese workspace de `services/` |
| `--strict` | Los avisos (rutas no legibles, duplicadas...) hacen fallar el servicio |

Cada servicio se genera aislado: los correctos se guardan, los fallidos se informan y el comando termina con
código 1. Se documentan todas las rutas salvo las de grupos o bloques con `documentable: false`; las
`internal: true` salen con `x-internal: true`. `internal` tiene que ser un booleano literal (o una constante): si es
una expresión (`!PRODUCCION`, un ternario), la ruta se documenta como interna, con aviso. Los `tags` salen por nombre.

**Tipos de las rutas (`contract`).** Para que una ruta salga con su `requestBody`, parámetros y respuestas
tipadas, se le asocia un contrato con los tipos TypeScript (ver «Contrato de tipos» en
[`@mr/core/network/server/http/README.md`](../core/network/server/http/README.md)):

```ts
contract: Contract<{post: IRegisterIN; response: IRegisterOUT}>({errors: [400, 401, 500]})
```

Los tipos se leen con el type checker y se vuelcan en `components.schemas` (con `$ref`; el JSDoc del tipo y
`@property nombre - texto` pasan a `description`). La respuesta correcta se documenta envuelta en
`RespuestaOK_<Nombre>` (`{ok, expiracion, data}`) y cada código de `errors` apunta a `RespuestaKO`;
`envelope: false` documenta una respuesta cruda. Un tipo sin resolver es un error (el servicio no se
documenta); lo que no se puede describir (`bigint`, `Buffer`, clases con getters...) sale como `{}` con aviso.

**Qué sale y qué no.**

- `documentacion: {enabled: false}` **no** oculta una ruta: solo `documentable: false` (en el bloque o en el segundo
  argumento del `super()`) la deja fuera.
- Un `resumen` con query string (`/a/?x=1&y={v}`) se documenta sin ella (con aviso) y cada `k=v` pasa a parámetro
  `query` obligatorio salvo que el `query` del literal o del contrato ya lo declare.
- La cabecera `Authorization` no es un parámetro (OpenAPI lo ignora): sale como `securitySchemes.IdToken`
  (`apiKey` en cabecera) y `security` en la operación. `Accept` y `Content-Type` se omiten con aviso.
- `RespuestaOK_<Nombre>` se nombra por el tipo de `data` (`_opcional` si `data` es opcional; hash del contenido si la
  respuesta va en línea); sin `response` en el contrato vale el `response` literal. `RespuestaKO` y `RespuestaOK*`
  son nombres reservados.
- Dos tipos con el mismo nombre (`IProductOffer` en dos ficheros) no pueden compartir componente: uno se queda el
  nombre limpio y el otro lleva como sufijo la ruta de su fichero (`IProductOffer_bi_oferta`). El limpio es para el que
  usan las operaciones **públicas** (sin `internal: true` y fuera de `/private/`); entre dos públicos, para el de la
  operación que va antes por path y método. Lo mismo con un `operationId` repetido (`_2`) y con la `description` de
  `IdToken`. Así el documento `public` de API Docs no cambia por cambios solo privados. Excepción: una ruta privada
  con el mismo método y path que una pública (`internal: true` en `/z` y una pública en `/z/{a?}`), declarada antes,
  se queda la operación por «repetida» y la pública la pierde; no lo hagas.
- Limitación conocida: `E | null` con enums sale en línea (`enum` + `null`), no como `$ref` al enum.

**Almacenamiento en MySQL (`--env`).** La documentación se guarda en la base `doc`, en dos tablas (DDL en
[`src/clases/auto-doc/mapping/ddl-create.sql`](src/clases/auto-doc/mapping/ddl-create.sql); los cambios futuros irán en
`mapping/alter/ddl-alter-NNNN.sql`). Cada entorno (test, producción) es un proyecto GCP con su propia base, así que no
hay columna de entorno.

| Tabla | Contenido |
|-------|-----------|
| `openapi_service` | Un registro por deployment (`info.title`, único): `repository` (`propietario/nombre`), `workspace` (`services/<ws>`), `current_version`, `first_seen_at`, `last_seen_at` y `removed_at` (baja) |
| `openapi_version` | Contratos distintos de cada servicio: `hash` (SHA-256 del documento canónico), `version` (`version.txt` del workspace), `commit_sha` (`COMMIT_SHA`), `doc` (JSON) y `created_at` |

- **El DDL se aplica a mano, antes del primer build**, en la base `doc` de cada proyecto (test y producción). El
  comando no crea tablas.
- **La tabla `openapi` anterior deja de escribirse.** Se puede conservar o retirar a mano.
- Cada documento se guarda en **una transacción por deployment**: se bloquea su fila (`SELECT ... FOR UPDATE`), se
  actualizan `repository`, `workspace` y `last_seen_at` (y `removed_at = NULL`) y solo se inserta una versión nueva si no
  hay versión vigente o su `hash` difiere. Un contrato que no cambia no genera versiones.
- El hash se calcula en Node sobre el documento en forma canónica (claves de objeto ordenadas recursivamente, arrays en
  su orden), nunca sobre lo que devuelve MySQL (el tipo `JSON` reordena las claves). Versión, commit y fecha viven solo
  en columnas, nunca dentro del documento (`info.version` es fijo), para que el hash sea estable entre despliegues.
  Volver a un contrato anterior crea una versión nueva (no reutiliza la antigua).
- **Bajas:** tras guardar, se marca `removed_at` en los `openapi_service` del mismo `repository` cuyo `deployment` ya no
  aparece en ningún `mrpack.json` de `services/` (habilitado o no). El conjunto de vigentes sale de los manifests, no de
  los documentos generados: un servicio que falla al generar no se da de baja. Si algún `mrpack.json` no se puede leer, o
  se ejecuta con `--servicio`, no se marca ninguna baja (se avisa).
- `repository` sale de `REPO_FULL_NAME` (URL, `git@...` o `propietario/nombre`; se normaliza y se quitan credenciales) y,
  si falta o no tiene esa forma (Cloud Build pasa `https://github.com/` con la sustitución vacía), de
  `git remote get-url origin`. Sin ninguno de los dos, error. Un documento de más de 1 MB solo avisa.
- **Un fallo no corta el resto.** Si un deployment no se puede guardar, se registra, se sigue con los demás (los
  correctos se guardan), las bajas se calculan igualmente y el comando termina con código 1. Ante `ER_DUP_ENTRY` (dos
  builds insertando el mismo servicio nuevo) o `ER_LOCK_DEADLOCK` se reintenta una vez.
- **El orden de `enum` y `anyOf` es determinista** (valores y alternativas ordenados): sin eso el hash dependía del
  orden interno de TypeScript. Los enums salen en orden alfabético. Cambiar de versión del generador puede crear una
  versión nueva por servicio una sola vez.
- **Conexión.** Lee `kustomizar/tmp/credenciales/mysql-services-socket-<env>.json`. Si existe la variable de entorno
  `MYSQL_SOCKET`, sustituye el socket de esas credenciales (master, slaves y plano, como `mrpack deploy`) usando un fichero
  temporal fuera del repo, que se borra al acabar.

**Cloud Build.** El paso «Generar Documentación» solo se ejecuta si el trigger define `_MYSQL_DOC` (vacía por defecto
en `build.yaml`), la instancia con la base `doc`. Es a propósito: generar la documentación es una decisión explícita
de cada trigger, y la `_MYSQL` de los servicios **no** se usa aunque exista. Sin `_MYSQL_DOC` el paso escribe «no se
genera documentación» y termina sin hacer nada.
**Solo cambia el socket**: usuario y contraseña siguen siendo los de `mysql-services-socket-<env>.json`, así que ese
usuario tiene que existir en esa instancia y tener permisos sobre `doc`.
`descargas.sh` baja `cloud_sql_proxy` si está `_MYSQL` (para `Compilar`) o `_MYSQL_DOC`; el
`docker run` recibe `REPO_FULL_NAME`, `COMMIT_SHA` y `MYSQL_SOCKET=/root/<socket>`. El paso tiene `timeout: 600s` propio
(`allowFailure` no cubre el de 1800 s del build). La imagen de Node (alpine) no trae `git`: en Cloud Build, sin
`REPO_FULL_NAME` (trigger sin repositorio asociado) el guardado falla con un mensaje claro en vez de adivinar el repo.

> **Orden de envío obligatorio de frameworks:** `services-comun` y `@mr/core-network` **antes** que `@mr/cli`. Con un
> `@mr/cli` nuevo y un `services-comun` antiguo, el consumidor no compila (49 errores de `tsc`: el auto-doc usa
> `RouteGroup`/`Contract` y `IOpenAPI` nuevos).

---

## Referencia rápida

| Tarea | Comando |
|-------|---------|
| Compilar workspaces habilitados (una única vez) | `yarn mrpack devel -c` |
| Compilar workspaces habilitados en modo watch | `yarn mrpack devel -c -w` |
| Compilar **todos** los workspaces en modo watch | `yarn mrpack devel -c -f -w` |
| Compilar y ejecutar workspaces habilitados en modo watch | `yarn mrpack devel -c -e -w` |
| Compilar y ejecutar **todos** los workspaces en modo watch | `yarn mrpack devel -c -e -f -w` |
| Solo ejecutar (sin recompilar) | `yarn mrpack devel -e` |
| Ejecutar contra el emulador de Pub/Sub local | `yarn mrpack devel -e -p` (o `yarn run devel-pubsub`) |
| Ejecutar solo un workspace contra el emulador | `yarn mrpack devel -e -p --solo=<ws>` |
| Dar de alta la topología de Pub/Sub en el emulador | `yarn mrpack pubsub -u` |
| Estado de la topología de Pub/Sub y de los servicios push | `yarn mrpack pubsub -s` |
| Purgar las suscripciones declaradas (descarta mensajes pendientes) | `yarn mrpack pubsub -r` |
| Borrar del emulador lo que este repo ya no declara | `yarn mrpack pubsub -l` |
| Build de producción | `yarn mrpack deploy --env=produccion` |
| Build de test/staging | `yarn mrpack deploy --env=test` |
| **Gestión de config.workspaces.json** | `yarn mrpack config` |
| Gestor interactivo de frameworks | `yarn mrpack framework` |
| Elegir qué frameworks actualizar | `yarn mrpack framework --update` |
| Actualizar frameworks sin interacción | `yarn mrpack framework --update --yes` |
| Elegir qué frameworks resetear | `yarn mrpack framework --reset` |
| Resetear frameworks sin interacción | `yarn mrpack framework --reset --yes` |
| Elegir qué frameworks enviar | `yarn mrpack framework --send` |
| Enviar frameworks con cambios sin interacción | `yarn mrpack framework --send --yes` |
| Instalar nuevo framework | `yarn mrpack framework` → acción `instalar` |
| Actualizar librerías | `yarn mrpack update` |
| **Aplicar parches de migración** | `yarn run patch:apply` |
| Inicializar proyecto | `yarn mrpack init` |

---

## Changelog

Consulta [`CHANGELOG.md`](./CHANGELOG.md) para el historial de cambios del paquete.

---

## Sub-módulos documentados

| Módulo | Documentación |
|--------|---------------|
| Manifest raíz (`mrpack.json` del monorepo) | [`manifest/README.md`](./manifest/README.md) |

---

## Estructura interna — `clases/framework/`

El módulo de gestión de frameworks está dividido en tres ficheros bajo `src/clases/framework/`:

| Fichero | Responsabilidad |
|---------|-----------------|
| `cliente.ts` | Operaciones de cliente: `add(basedir, frameworks, visitados?)`, `remove`, `checkCliente`, `recompilarCliente`, `getAutor`, `getClienteHash`, `getClienteMD5`, `pullPackage`; helpers de dependencias: `leerDepsMrFramework(localDir)`, `encontrarWorkspacesConDep(basedir, npmName)`, `limpiarDevDepsConsumidores(basedir, npmNames)` |
| `gestor.ts` | Todo el ciclo de vida de paquetes: `gestionar`, `actualizarTodo`, `enviarTodo`, `resetearTodo`; `GestorTabla`, `construirInfoPaquetes`, `ejecutarAcciones`; `const enum Accion`, `type GestorModo`, `IPaqueteGestion` |
| `index.ts` | Barrel que re-exporta todo lo anterior |

Además, `src/clases/patches.ts` expone la función compartida `aplicarPatches(basedir)`
usada tanto por el gestor de frameworks como por el comando `update`.

### `GestorTabla`

La tabla interactiva soporta cuatro modos configurables en el constructor:

| Parámetro | Tipo | Por defecto | Descripción |
|-----------|------|-------------|-------------|
| `infos` | `IPaqueteGestion[]` | — | Lista de paquetes a mostrar |
| `modo` | `GestorModo` | `"todos"` | Modo de operación (ver tabla de modos) |

**Modos disponibles (`GestorModo`):**

| Valor | Acciones disponibles | Preselección | Atajos de teclado |
|-------|---------------------|--------------|-------------------|
| `"todos"` | `nada`, `instalar/actualizar`, `desinstalar`, `resetear`, `enviar` | `nada` siempre | `n`, `a`, `r`, `e` |
| `"update"` | `nada`, `actualizar` | `actualizar` si hay update | `n`, `a` |
| `"reset"` | `nada`, `resetear` | `resetear` | `n`, `r` |
| `"send"` | `nada`, `enviar` / `actualizar+enviar` | `enviar` o `actualizar+enviar` | `n`, `e` |

> `actualizarTodo`, `enviarTodo` y `resetearTodo` filtran `infos` antes de construir la tabla,
> de modo que en modo interactivo solo se muestran los paquetes relevantes para la operación
> (con update disponible, con cambios locales, o instalados, respectivamente). Las acciones
> elegidas se remapean después al array completo de paquetes para aplicarlas con `ejecutarAcciones`.

El método `run(autoConfirmMs?)` acepta un timeout de auto-confirmación en milisegundos:
- Sin parámetro → espera indefinidamente (modo `gestionar`).
- Con valor (e.g. `5000`) → muestra una cuenta atrás en la tabla y confirma automáticamente al expirar; el primer keypress cancela el timer.

Los **slots** de acciones se pre-calculan en el constructor para evitar allocaciones durante el renderizado.

### `ejecutarAcciones`

Función interna que aplica un array de acciones sobre los paquetes cargados. Características:
- **Despacho O(n)**: un único bucle `switch` en lugar de 6 pases `filter+map`.
- **`getAutor()` preventivo y único**: cuando hay algún paquete a enviar, el autor git se valida una sola vez al inicio para fallar rápido antes de ejecutar acciones costosas.
- **Fallback de autor git**: `getAutor()` resuelve en cascada con config local, global y variables de entorno (`GIT_AUTHOR_NAME`/`USERNAME`), y muestra instrucciones de configuración si no encuentra valor.
- **Paralelización total**: instalaciones+actualizaciones, resets y envíos corren con `Promise.all`.
- **Resolución de dependencias al instalar, actualizar o resetear**: tras el bloque paralelo de instalaciones/actualizaciones y tras los resets, se recopilan las `devDependencies` `@mr/*` de todos los paquetes afectados (`aInstalar`, `aActualizar`, `aResetear`) y se llama a `add()` para instalar las que falten. `add()` es recursiva: aplica el mismo proceso a cada framework instalado por dependencia, garantizando el árbol completo antes del `yarn install`.
- **Validación de dependencias al desinstalar**: antes de eliminar un framework se construye el mapa inverso de dependencias entre todos los frameworks instalados. Se calcula iterativamente el subconjunto que puede desinstalarse (aquellos cuyos dependientes también se van a desinstalar o no existen). Los frameworks bloqueados reciben un aviso `⚠` y no se eliminan. Para los que pasan la validación, se limpian sus entradas de `devDependencies` en los workspaces consumidores (`services/`, `cronjobs/`, `jobs/`, `packages/`) y luego se eliminan sus directorios.
- **`yarn install` solo si hubo cambios reales**: `necesitaInstall` se computa sobre las instalaciones, actualizaciones y reseteos reales. Para desinstalaciones, solo se activa si al menos un framework fue efectivamente eliminado.
- **Consola reciclada en resets**: `setupConsolaParaUpdate` se invoca antes del bloque de reset, igual que en instalaciones, actualizaciones y envíos, de modo que cada paquete actualiza su propia línea en lugar de crear líneas nuevas.
- **Estado `[CONFLICTO]`**: cuando el merge 3-way produce conflictos, la línea de progreso muestra `[CONFLICTO]` en morado en lugar de `[ERROR    ]`.
- **Avisos diferidos**: los mensajes de conflicto/error ya no se imprimen dentro del `Promise.all` (lo que descolocaba las líneas de progreso). Se acumulan en un array `avisos[]` y se muestran todos juntos al finalizar todas las acciones.
- **`patch:apply` automático antes de recompilar**: tras cada `yarn install` (flujo principal y flujo de resolución de conflictos), `aplicarPatches(basedir)` ejecuta `yarn run patch:apply` con `stdio: "inherit"` (salida en tiempo real), garantizando que cualquier cambio introducido por los patches quede incorporado antes de la recompilación de `@mr/cli`.
- **Parámetro `reiniciar`** (`true` por defecto): controla si se permite el reinicio automático del proceso tras recompilar `@mr/cli`. Se pasa `false` desde `mrpack framework` para evitar el bucle de reinicio infinito cuando el CLI se actualiza con conflictos.

Los imports externos (`from "./framework"`) resuelven automáticamente a `framework/index.ts`.

### `initYarnRC` (en `clases/init.ts`)

Regenera el `.yarnrc.yml` del monorepo usando `js-yaml`:
- Parsea el fichero existente a un objeto `IYarnRC` tipado con `yamlLoad`.
- Añade o actualiza los campos de seguridad requeridos.
- Elimina las `packageExtensions` obsoletas y añade las nuevas.
- Serializa con `yamlDump({ sortKeys: true, lineWidth: -1 })` y añade una línea en blanco
  entre cada clave de nivel raíz para mejorar la legibilidad.

---

## Compilación del paquete

El ejecutable de `@mr/cli` se genera con **[esbuild](https://esbuild.github.io/)**
a partir del código TypeScript en `src/`. La configuración vive en
[`@mr/core-cli/esbuild`](../core/cli/README.md), compartida con `mrlang`; en
`src/esbuild.config.mjs` solo queda el entry y el enganche del watch. El resultado es un fichero en `bin/min/`:

| Fichero | Origen |
|---------|--------|
| `bin/min/mrpack-run.js` | `src/main.ts` |

### Scripts disponibles

| Script | Descripción |
|--------|-------------|
| `yarn workspace @mr/cli run compile` | Build de producción: esbuild (minificado) + `tsc --noEmit` en paralelo. Falla si hay errores de tipos. |
| `yarn workspace @mr/cli run compile:watch` | Watch: esbuild reconstruye en ~50 ms al guardar; `tsc --watch` muestra errores de tipos en tiempo real. **Arranca también el watch de `mrlang`** si `@mr/core-i18n` está instalado. |
| `yarn workspace @mr/cli test` | Pruebas de `spec/` con `node:test`: compila con `tsconfig.spec.json` a `tmp/spec` y las ejecuta. |

> **Nota de rendimiento:** esbuild tarda ~70 ms en bundlear; el tiempo total del script
> `compile` (~0.85 s) lo determina `tsc --noEmit`, que corre en paralelo.

### El watch arrastra a `mrlang`

Antes de separar los dos CLI, un solo `compile:watch` construía `mrpack` y `mrlang`. Al mudarse
`mrlang` a `@mr/core-i18n`, quien toca las herramientas se quedó con dos watches que arrancar a
mano; esto lo devuelve.

`src/esbuild.config.mjs` mira si existe `@mr/core/i18n/` en la raíz del monorepo y, si está, lanza
**su propio** script (`yarn workspace @mr/core-i18n run compile:watch`) como proceso hijo, con la
salida heredada. No se importa su configuración: cada CLI tiene sus externals, su entry y su
tsconfig, y esto no vuelve a acoplar los paquetes — si `@mr/core-i18n` no está instalado, no pasa
nada.

**Solo en `compile:watch`, no en `compile`.** El segundo está en el camino caliente de
el arranque, que lo lanza automáticamente cuando falta `bin/min/mrpack-run.js`: compilar allí un
CLI que nadie ha pedido sería trabajo de más en el arranque.

Ctrl+C cierra los dos. El aviso de que el hijo ha terminado se calla cuando el cierre es nuestro,
porque `yarn` traduce la señal a un código de salida (129) y si no se distinguiera, cada Ctrl+C
parecería un error.

### Características del bundle

- **Target:** `node24` — aprovecha las APIs nativas de Node 24 sin transpilación innecesaria.
- **Externals:** solo las `dependencies` de `package.json` se marcan como externas (no se
  bundlean). Los workspace devDeps (`services-comun`, `@mr/core-cli`…) se bundlean inline
  porque son TypeScript puro sin compilar. `typescript` se excluye explícitamente para
  evitar incluir sus 9 MB de fuente.
- **Sin code splitting:** el ejecutable es un único fichero CJS autocontenido, sin chunks
  intermedios. Tamaño resultante: `mrpack-run.js` ~205 kB.
- **Source maps:** ficheros `.js.map` adyacentes; `source-map-support` los carga
  automáticamente al arrancar.

> **Resolución de `tscBin`:** el binario de `tsc` se localiza componiendo la ruta a partir
> de `typescript/package.json` (`require.resolve("typescript/package.json")` +
> `bin/tsc`), en lugar de `require.resolve("typescript/bin/tsc")`. Este último subpath dejó
> de estar expuesto en el campo `exports` del `package.json` de TypeScript 7, por lo que
> fallaba con `ERR_PACKAGE_PATH_NOT_EXPORTED`.
>
> **Versión de `typescript` fijada en `^6.x`:** TypeScript 7 (compilador nativo en Go,
> "Corsa"/`tsgo`) todavía no soporta resolución de módulos bajo Yarn PnP (ver
> [microsoft/typescript-go#460](https://github.com/microsoft/typescript-go/issues/460) y el
> PR [#1966](https://github.com/microsoft/typescript-go/pull/1966), sin fusionar). Con TS7,
> `tsc --noEmit`/`--watch` no encuentra ningún módulo de workspace (`services-comun/...`,
> `@mr/core-*`, etc.), aunque esbuild sí compila correctamente. No actualizar a `^7.x` hasta
> que ese soporte se publique en una versión estable.

---

## Integración con IDEs (JetBrains / VS Code)

Para facilitar la ejecución y depuración de las herramientas del monorepo, este paquete incluye configuraciones de ejecución compartidas que se sincronizan entre todos los proyectos:

### JetBrains (PhpStorm, WebStorm, etc.)
* **Ubicación**: `.run/`
* Al abrir cualquier proyecto que incorpore este CLI, el IDE importará automáticamente las configuraciones de la barra de herramientas superior (ej. `develop => Ejecutar`, `develop => Compilar`, `cli => Actualizar`, etc.).
* `yarn mrpack init` regenera además, en la raíz del proyecto, una acción `ejecutar => {type} => {service}`
  (fichero `.run/{type}-{service}.run.xml`) por cada workspace cuyo `deploy.type` sea
  `service`/`cronjob`/`job`, esté habilitado para desarrollo (`enabled` + `devel.enabled`) y use
  el framework `meteored`, permitiendo depurarlo individualmente (`yarn workspace {service} run devel`)
  desde el IDE sin configuración manual.
* Si el monorepo declara su topología de Pub/Sub, `yarn mrpack init` genera también, para cada uno de esos
  workspaces que dependa (por el protocolo `workspace:`) de alguno con `mrpack.pubsub.ts`, una acción
  `ejecutar + pubsub => {type} => {service}` (`.run/{type}-{service}.pubsub.run.xml`, `devel -e -p --solo={service}`),
  y cuatro acciones en la raíz: `develop => Ejecutar + PubSub`, `develop => Compilar + Ejecutar + PubSub`,
  `cli => PubSub estado` y `cli => PubSub reset` (`.run/mrpack-pubsub-*.run.xml`). Detalle y criterio en
  [`pubsub`](#acciones-del-ide-y-script-raíz). Un repo sin declaraciones no las recibe.

### VS Code
* **Ubicación**: `.vscode/`
* Cuando se abre un espacio de trabajo multi-root (como `vscode.code-workspace`), VS Code cargará automáticamente:
  * **Tareas (`tasks.json`)**: accesibles con `Cmd+Shift+B` o a través del menú de tareas, permitiendo lanzar comandos `mrpack devel` o `mrpack update` directamente en la terminal integrada.
  * **Lanzadores (`launch.json`)**: accesibles con `Cmd+Shift+D` para iniciar depuración con breakpoints de `mrpack` o conectarse (*Attach*) a puertos de inspección de Node.js.

---

## Troubleshooting

### `No se puede obtener el usuario de git`

Al intentar enviar un framework (`enviar` / `actualizar+enviar`), `mrpack` necesita el nombre
del autor para sellar el bloque de autoría de cada fichero. Si no puede resolver el nombre,
muestra este error y aborta la operación.

**Causa más habitual:** git no tiene configurado `user.name` ni a nivel de repositorio ni
a nivel global.

**Solución:**

```bash
git config --global user.name "Tu Nombre"
```

O bien, si solo quieres configurarlo para este repositorio:

```bash
git config user.name "Tu Nombre"
```

El orden de resolución que sigue `mrpack` es:
1. `git config user.name` (configuración local del repositorio)
2. `git config --global user.name` (configuración global)
3. Variable de entorno `GIT_AUTHOR_NAME` o `USERNAME`

---

### `Error: spawn yarn ENOENT` (Windows)

En Windows, `yarn` se instala como wrapper `.cmd` y Node no lo encuentra sin shell.
Esta corrección ya está incluida desde la versión `2026.6.12+2`; si sigues viendo el error,
verifica que la versión del CLI está actualizada con:

```powershell
yarn mrpack framework --send
```

---

### Enlace simbólico `.github` falla con `EPERM` (Windows)

Los symlinks de directorio en Windows requieren privilegios de administrador o el
modo desarrollador activado. `mrpack init` crea automáticamente una **junction** en su
lugar (que no necesita permisos especiales). Si el error persiste, comprueba que estás
ejecutando con la versión `2026.6.12+2` o superior.

---

### Cambios en frameworks no detectados / credenciales de GCS caducadas (Windows)

Si `mrpack framework --send` no muestra tus cambios locales, puede que el token de
Application Default Credentials haya caducado. Ejecuta:

```bash
gcloud auth application-default login
```

`mrpack` intentará relanzar este comando automáticamente cuando detecte el error
(`invalid_grant`, `UNAUTHENTICATED`, etc.), pero si el proceso falla o no hay terminal
interactiva disponible, es necesario ejecutarlo manualmente.
