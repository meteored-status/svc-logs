/**
 * Editor: Bixus
 * Fecha: Tue, 24 Nov 2026 15:40:16 GMT
 * Hash: f2ee03793edc52fbd74ca03a9e1ab4ca
 * Versión: 2026.11.24+1-bixus
 * Proyecto: https://github.com/meteored-status/svc-status.git
 */

/**
 * Rutas que un paquete de framework ya ha borrado.
 *
 * Un fichero que se borra de un framework puede volver a subirse sin que nadie lo pretenda. La vía más
 * frecuente es un merge de git entre ramas con versiones distintas del framework: conserva los ficheros
 * que solo tiene una de ellas y se queda con la `version` más nueva del `package.json`, sin que el update
 * que los borraba llegue a ejecutarse. Para `mrpack` son ficheros locales, y el envío los sube como nuevos.
 * También pasa con ficheros que git ignora (llegan los borrados por `git pull`, pero ellos se quedan).
 *
 * Por eso cada paquete lleva en el bucket, junto a `stable.txt`, un `borrados.json` con cada ruta que ha
 * borrado y los hashes con los que se borró (el hash de nodo del `status.json`, que es el mismo que
 * calcula el update sobre el disco). Va aparte del ZIP a propósito: un `@mr/cli` anterior que envíe
 * reescribe el `status.json` y no la conocería; este fichero no lo toca.
 *
 * - El **envío** se niega a subir como nueva una ruta de la lista, salvo que se pida con `--resucitar`.
 * - El **update** borra las que siguen en disco con un hash de la lista (son exactamente lo que el paquete
 *   ya publicó, no trabajo de nadie) y avisa de las que tienen otro contenido.
 */

import {compararVersiones} from "../../utiles/version";

/**
 * Una ruta borrada.
 *
 * @property hashes  - Hashes de nodo con los que se ha borrado (uno por cada vez, si se borró más de una).
 * @property version - Versión del paquete que la borró por última vez.
 */
export interface IBorrado {
    hashes: string[];
    version: string;
}

/** Rutas borradas de un paquete, relativas a su raíz. */
export type TBorrados = Record<string, IBorrado>;

/**
 * Qué hacer con un fichero local que no es del paquete ni en la versión anterior ni en la nueva.
 *
 * - `Borrar` — su ruta está borrada y su contenido es uno de los que se borraron.
 * - `Avisar` — su ruta está borrada pero el contenido es otro: puede ser trabajo de alguien.
 */
export const enum EHuerfano {
    Borrar = "borrar",
    Avisar = "avisar",
}

/**
 * Cómo está en el disco local una ruta borrada (para `yarn mrpack framework --borrados`).
 *
 * - `Ausente`   — no está.
 * - `Publicado` — está con uno de los contenidos con los que el paquete la publicó (un resto).
 * - `Distinto`  — está con otro contenido.
 */
export const enum EEstadoLocal {
    Ausente = "ausente",
    Publicado = "publicado",
    Distinto = "distinto",
}

/**
 * Las rutas de un directorio, para presentarlas agrupadas.
 *
 * @property dir   - Directorio, relativo al paquete (`""` para la raíz).
 * @property rutas - Sus rutas borradas, en orden.
 */
export interface IGrupoBorrados {
    dir: string;
    rutas: string[];
}

/**
 * Ordena las claves, para que el JSON no cambie de orden entre envíos.
 *
 * @param borrados - Rutas borradas.
 * @returns Una copia con las claves en orden.
 */
function ordenar(borrados: TBorrados): TBorrados {
    const salida: TBorrados = {};
    for (const ruta of Object.keys(borrados).sort()) {
        salida[ruta] = borrados[ruta];
    }
    return salida;
}

/**
 * La lista tras un envío: añade lo que estaba en la versión anterior y ya no está, y quita lo que vuelve
 * a estar (si un envío trae una ruta de la lista, es que se ha resucitado a propósito).
 *
 * @param borrados - Lista actual.
 * @param antes    - Ficheros de la versión anterior (ruta → hash).
 * @param despues  - Ficheros de la versión que se envía (ruta → hash).
 * @param version  - Versión que se envía.
 * @returns La lista nueva y si ha cambiado.
 */
export function registrarBorrados(borrados: TBorrados, antes: Record<string, string>, despues: Record<string, string>, version: string): {borrados: TBorrados; cambio: boolean} {
    const salida: TBorrados = {};
    for (const [ruta, borrado] of Object.entries(borrados)) {
        salida[ruta] = {hashes: [...borrado.hashes], version: borrado.version};
    }
    let cambio = false;
    for (const [ruta, hash] of Object.entries(antes)) {
        if (despues[ruta] !== undefined) {
            continue;
        }
        const borrado = salida[ruta] ?? {hashes: [], version};
        if (!borrado.hashes.includes(hash)) {
            borrado.hashes.push(hash);
        }
        borrado.version = version;
        salida[ruta] = borrado;
        cambio = true;
    }
    for (const ruta of Object.keys(despues)) {
        if (salida[ruta] !== undefined) {
            delete salida[ruta];
            cambio = true;
        }
    }

    return {borrados: ordenar(salida), cambio};
}

/**
 * `true` si `ruta` está entre las que se ha pedido resucitar, directamente o por un directorio (`dir/`).
 *
 * @param ruta       - Ruta relativa al paquete.
 * @param permitidas - Rutas de `--resucitar` de ese paquete.
 * @returns Si se permite.
 */
export function estaPermitida(ruta: string, permitidas: Set<string>): boolean {
    return permitidas.has(ruta) || [...permitidas].some((p) => p.endsWith("/") && ruta.startsWith(p));
}

/**
 * Rutas que un envío trae como nuevas y que el paquete ya había borrado.
 *
 * @param borrados   - Rutas borradas del paquete.
 * @param antes      - Ficheros de la versión anterior (ruta → hash).
 * @param despues    - Ficheros de la versión que se envía (ruta → hash).
 * @param permitidas - Rutas que se ha pedido resucitar (una acabada en `/` cubre su directorio).
 * @returns Las rutas, en orden.
 */
export function resucitados(borrados: TBorrados, antes: Record<string, string>, despues: Record<string, string>, permitidas: Set<string>): string[] {
    return Object.keys(despues)
        .filter((ruta) => antes[ruta] === undefined && borrados[ruta] !== undefined && !estaPermitida(ruta, permitidas))
        .sort();
}

/**
 * Comprueba que un `borrados.json` tiene la forma esperada. Se sube a mano al menos una vez, y uno mal
 * formado no puede tumbar los updates de todos los monorepos: quien lo lee decide qué hacer con el error.
 *
 * @param valor - JSON ya parseado.
 * @returns La lista, tipada.
 * @throws Error si no es un objeto de `ruta → {hashes: string[], version: string}`.
 */
export function validarBorrados(valor: unknown): TBorrados {
    if (typeof valor !== "object" || valor === null || Array.isArray(valor)) {
        throw new Error("borrados.json no es un objeto");
    }
    for (const [ruta, borrado] of Object.entries(valor as Record<string, unknown>)) {
        const b = borrado as Partial<IBorrado> | null;
        if (typeof b !== "object" || b === null || !Array.isArray(b.hashes) || !b.hashes.every((h) => typeof h === "string") || typeof b.version !== "string") {
            throw new Error(`borrados.json: la entrada "${ruta}" no tiene la forma {hashes: string[], version: string}`);
        }
    }
    return valor as TBorrados;
}

/**
 * Qué hacer con un fichero local que no es del paquete ni en la versión anterior ni en la nueva.
 *
 * @param borrados - Rutas borradas del paquete.
 * @param ruta     - Ruta del fichero, relativa al paquete.
 * @param hash     - Su hash de nodo.
 * @returns `undefined` si la ruta nunca se ha borrado: es un fichero local cualquiera.
 */
export function huerfano(borrados: TBorrados, ruta: string, hash: string): EHuerfano | undefined {
    const borrado = borrados[ruta];
    if (borrado === undefined) {
        return undefined;
    }
    return borrado.hashes.includes(hash) ? EHuerfano.Borrar : EHuerfano.Avisar;
}

/**
 * `true` si alguna ruta borrada cuelga de `dir`.
 *
 * @param borrados - Rutas borradas del paquete.
 * @param dir      - Directorio, relativo al paquete.
 * @returns Si hay que bajar a mirarlo.
 */
export function hayBorradosBajo(borrados: TBorrados, dir: string): boolean {
    const prefijo = `${dir}/`;
    return Object.keys(borrados).some((ruta) => ruta.startsWith(prefijo));
}

/**
 * Quita las rutas que cuelgan de un directorio binario (`.mr-bin`): son salida de compilación, cambian de
 * nombre en cada compilación y ni se resucitan ni se pueden quedar huérfanas de forma útil.
 *
 * @param ficheros - Ruta → hash.
 * @param binarios - Directorios binarios, relativos al paquete.
 * @returns Una copia sin ellas.
 */
export function sinBinarios(ficheros: Record<string, string>, binarios: string[]): Record<string, string> {
    const salida: Record<string, string> = {};
    for (const [ruta, hash] of Object.entries(ficheros)) {
        if (!binarios.some((dir) => ruta.startsWith(`${dir}/`))) {
            salida[ruta] = hash;
        }
    }
    return salida;
}

/**
 * La lista sin unas rutas: lo que hace la gestión de borrados al resucitarlas.
 *
 * @param borrados - Lista actual.
 * @param rutas    - Rutas que salen.
 * @returns Una copia sin ellas.
 */
export function quitarRutas(borrados: TBorrados, rutas: string[]): TBorrados {
    const fuera = new Set(rutas);
    const salida: TBorrados = {};
    for (const [ruta, borrado] of Object.entries(borrados)) {
        if (!fuera.has(ruta)) {
            salida[ruta] = borrado;
        }
    }
    return salida;
}

/**
 * Las rutas de la lista que cubre una selección: rutas sueltas y directorios (acabados en `/`).
 *
 * @param borrados  - Lista.
 * @param seleccion - Lo elegido.
 * @returns Las rutas, en orden y sin repetir.
 */
export function expandirSeleccion(borrados: TBorrados, seleccion: string[]): string[] {
    const elegidas = new Set(seleccion);
    return Object.keys(borrados).filter((ruta) => estaPermitida(ruta, elegidas)).sort();
}

/**
 * Agrupa las rutas por su directorio.
 *
 * @param rutas - Rutas relativas al paquete.
 * @returns Los grupos, en orden de directorio.
 */
export function agruparPorDirectorio(rutas: string[]): IGrupoBorrados[] {
    const grupos = new Map<string, string[]>();
    for (const ruta of [...rutas].sort()) {
        const corte = ruta.lastIndexOf("/");
        const dir = corte < 0 ? "" : ruta.slice(0, corte);
        grupos.set(dir, [...grupos.get(dir) ?? [], ruta]);
    }
    return [...grupos.keys()].sort().map((dir) => ({dir, rutas: grupos.get(dir)!}));
}

/**
 * Versiones anteriores a una dada, de la más reciente a la más antigua: dónde buscar el último contenido
 * publicado de una ruta que esa versión borró.
 *
 * @param versiones - Versiones publicadas, en cualquier orden.
 * @param version   - Versión que la borró.
 * @returns Las anteriores, de la más nueva a la más vieja.
 */
export function versionesAnteriores(versiones: string[], version: string): string[] {
    return versiones
        .filter((v) => compararVersiones(v, version) < 0)
        .sort((a, b) => compararVersiones(b, a));
}

/**
 * Rutas elegidas en `--borrados` que quedan en disco con el contenido que se publicó: las recuperadas y los
 * restos que ya estaban. Son justo las que el update borra mientras sigan en la lista.
 *
 * @param rutas       - Rutas elegidas.
 * @param estados     - Estado de cada una en disco antes de recuperar.
 * @param recuperados - Las que se acaban de recuperar.
 * @returns Las expuestas, en el orden de `rutas`.
 */
export function expuestasAlUpdate(rutas: string[], estados: Record<string, EEstadoLocal>, recuperados: string[]): string[] {
    return rutas.filter((r) => recuperados.includes(r) || estados[r] === EEstadoLocal.Publicado);
}
