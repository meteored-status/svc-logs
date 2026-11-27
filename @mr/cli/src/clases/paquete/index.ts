/**
 * Editor: Bixus
 * Fecha: Tue, 24 Nov 2026 15:40:16 GMT
 * Hash: 9a33c5c11ba45b6e20c3cce2c38c5730
 * Versión: 2026.11.24+1-bixus
 * Anterior: 2026.11.16+4-bixus
 * Proyecto: https://github.com/meteored-status/svc-status.git
 */

import {confirm} from "@inquirer/prompts";
import path from "node:path";

import {isDir, isFile, mkdir, readDir, readFileString, readJSON, safeWrite} from "@mr/core-cli/fs";
import {Colors} from "@mr/core-cli/colors";

import {compararVersiones, maquetarVersion} from "../../utiles/version";
import type {IPackageJson} from "../packagejson";
import {EEstadoLocal, EHuerfano, estaPermitida, huerfano, quitarRutas, registrarBorrados, resucitados, sinBinarios, type TBorrados, versionesAnteriores} from "./borrados";
import {PaqueteDirectoryRoot, type PaqueteDirectoryRootFiles} from "./root";
import {type IBorradosRemotos, PaqueteStorage} from "./storage";
import {type IEntradaActualizacion, PaqueteFile, stripAutoria} from "./file";
import {compilarBinMin, enviaBinMin} from "./bin";
import {capturarDatosPush, type IPushLogData, subirLogHtmlPush} from "./push-log";
import {combinarArchivosCambiados, EstadoArchivo, type IArchivoCambiado, OrigenArchivo} from "./archivos-cambiados";
import {ConsolaEstado, PaqueteConsola} from "./consola";

export {EstadoArchivo, OrigenArchivo, type IArchivoCambiado} from "./archivos-cambiados";

/**
 * Elimina el bloque de autoría de un fichero `.ts` y devuelve también cuántas
 * líneas se eliminaron, para que el visor de diff pueda mostrar números de línea correctos.
 */
function stripAutoriaConOffset(texto: string): {texto: string; offset: number} {
    const stripped = stripAutoria(texto);
    if (stripped.length === texto.length) {
        return {texto: stripped, offset: 0};
    }
    const quitado = texto.slice(0, texto.length - stripped.length);
    return {texto: stripped, offset: (quitado.match(/\n/g) ?? []).length};
}

/**
 * Categoría de un paquete dentro del monorepo.
 *
 * - `root`   — paquete raíz (`@mr/cli`).
 * - `core`   — paquete de core (`@mr/core-*`).
 * - `user`   — paquete de usuario (`@mr/user-*`).
 * - `legacy` — paquete legacy en `framework/`.
 */
export const enum PaqueteTipo {
    root   = "root",
    core   = "core",
    user   = "user",
    legacy = "legacy",
}

interface IPaqueteCFG {
    bucket: string;
    subible: boolean;
    tipo: PaqueteTipo;
}

/**
 * `package.json` de un paquete gestionado por mrpack,
 * con el campo `config` obligatorio que describe el tipo y bucket del paquete.
 */
export interface IPackageFW extends IPackageJson {
    config: IPaqueteCFG;
}

/**
 * Snapshot del estado de cambios pre-calculado por `checkCambiosLocales`.
 * Se reutiliza en `push` para evitar re-escanear el árbol de ficheros y re-descargar el ZIP.
 *
 * @property status      - Clone del status local con los hashes actualizados.
 * @property hayCambios  - Resultado de `calcularHashCambiado`.
 * @property versionBase - Versión del ZIP descargado (antes del incremento de autor).
 * @property antiguo     - Contenido del ZIP de la versión anterior, para calcular diffs sin re-descargar.
 */
interface ISnapshotPrevio {
    status: PaqueteDirectoryRoot;
    hayCambios: boolean;
    versionBase: string;
    antiguo: PaqueteDirectoryRootFiles;
}

/**
 * Directorios binarios de una versión publicada, leídos de los `.mr-bin` de su ZIP.
 *
 * @param version - Versión publicada.
 * @returns Sus rutas, relativas al paquete.
 */
async function binariosDelZip(version: PaqueteDirectoryRootFiles): Promise<string[]> {
    const salida: string[] = [];
    for (const [ruta, fichero] of Object.entries(version.files)) {
        if (ruta !== ".mr-bin" && !ruta.endsWith("/.mr-bin")) {
            continue;
        }
        const dir = ruta.slice(0, -".mr-bin".length);
        for (const linea of (await fichero.async("text")).split("\n").map(l => l.trim()).filter(l => l.length > 0)) {
            salida.push(`${dir}${linea}`);
        }
    }
    return salida;
}

/**
 * Ficheros que el paquete ya no trae pero se han quedado en local (ver `"conservado"` en
 * {@link IEntradaActualizacion}).
 *
 * @param entradas - Entradas de una actualización.
 * @returns Sus rutas, relativas al paquete.
 */
export function archivosConservados(entradas: IEntradaActualizacion[]): string[] {
    return entradas.filter(({estado}) => estado === "conservado").map(({archivo}) => archivo);
}

/**
 * Restos que el update ha borrado porque el paquete ya los había borrado (ver `"resto"` en
 * {@link IEntradaActualizacion}).
 *
 * @param entradas - Entradas de una actualización.
 * @returns Sus rutas, relativas al paquete.
 */
export function archivosRestos(entradas: IEntradaActualizacion[]): string[] {
    return entradas.filter(({estado}) => estado === "resto").map(({archivo}) => archivo);
}

/**
 * Mensaje de consola para una actualización que ha dejado ficheros borrados en local. La línea del paquete
 * recorta el mensaje a 30 caracteres (`consola.ts`), así que solo lleva la cuenta: la lista va en el aviso del
 * final y en el `.pull.md`.
 *
 * @param conservados - Rutas de esos ficheros.
 * @returns El mensaje.
 */
function mensajeConservados(conservados: string[]): string {
    const n = conservados.length;
    return `Actualizado; ${n} conservado${n === 1 ? "" : "s"}`;
}

/**
 * Representa un paquete mrpack del monorepo con sus operaciones de ciclo de vida:
 * descarga (`pull`), publicación (`push`), reseteo y verificación de cambios.
 * Gestiona la comparación de versiones con GCS y la consola de progreso interactiva.
 */
export class Paquete {
    /* STATIC */
    private static SIMULAR: boolean = false;
    private static RESUCITAR: Set<string> = new Set();

    /**
     * Rutas que el envío puede subir aunque el paquete ya las haya borrado (ver `borrados.ts`), como
     * `<paquete>:<ruta>` (p. ej. `@mr/cli:manifest/workspace/index.md`). Las da `--resucitar`.
     *
     * @param rutas - Rutas permitidas.
     */
    public static setResucitar(rutas: string[]): void {
        Paquete.RESUCITAR = new Set(rutas);
    }

    public static async build(basedir: string): Promise<Paquete> {
        const paquete = await readJSON<Partial<IPackageFW>>(`${basedir}/package.json`).catch(()=>Promise.reject(new Error(`No existe package.json en ${basedir}`)));

        return new this(basedir, paquete);
    }

    public static async loadAll(basedir: string, indexCli=true): Promise<[Paquete, ...Paquete[]]> {
        const paquetes: Promise<Paquete>[] = [
            this.build(`${basedir}/@mr/cli`),
        ];

        const [coreDirs, userDirs, fwDirs] = await Promise.all([
            isDir(`${basedir}/@mr/core`).then(ok => ok ? readDir(`${basedir}/@mr/core`) : []),
            isDir(`${basedir}/@mr/user`).then(ok => ok ? readDir(`${basedir}/@mr/user`) : []),
            isDir(`${basedir}/framework`).then(ok => ok ? readDir(`${basedir}/framework`) : []),
        ]);
        for (const dir of coreDirs) { paquetes.push(this.build(`${basedir}/@mr/core/${dir}`)); }
        for (const dir of userDirs) { paquetes.push(this.build(`${basedir}/@mr/user/${dir}`)); }
        for (const dir of fwDirs)   { paquetes.push(this.build(`${basedir}/framework/${dir}`)); }

        const [cli, ...resto] = await Promise.all(paquetes);

        const len = resto.reduce((len, actual)=>Math.max(len, actual.nombre.length), cli.nombre.length);
        cli.ajustarConsolaPadding(len);
        if (indexCli) {
            cli.consolaUI.configurarPosicion(0, resto.length+1);
            console.log("");
        } else {
            cli.consolaUI.configurarPosicion(0, 1);
        }
        const extra = indexCli ? 1 : 0;
        for (let i=0, length=resto.length; i<length; i++) {
            resto[i].ajustarConsolaPadding(len);
            resto[i].consolaUI.configurarPosicion(i+extra, length+1);
            console.log("");
        }

        return [cli, ...resto];
    }

    /**
     * Formatea una cadena de versión con el mismo relleno que usa la consola de progreso.
     * Útil para mostrar versiones fuera de los métodos internos de `Paquete`.
     *
     * @param version - Versión en formato `YYYY.MM.DD+INDEX`.
     * @returns Cadena de 13 caracteres rellena con espacios.
     */
    public static formatVersion(version: string): string {
        return maquetarVersion(version);
    }

    /**
     * Construye una instancia virtual de `Paquete` sin `package.json` local.
     * Útil para consultar la versión remota de paquetes no instalados.
     *
     * @param npmName - Nombre npm completo, p.e. `@mr/core-dev`.
     * @param tipo    - Tipo de paquete (`core`, `user`, `root`, `legacy`).
     * @param bucket  - Bucket GCS; por defecto `meteored-yarn-packages`.
     * @returns Nueva instancia virtual de `Paquete`.
     */
    public static buildVirtual(npmName: string, tipo: PaqueteTipo, bucket = "meteored-yarn-packages"): Paquete {
        return new this("", {
            name: npmName,
            version: "0.0.0+0",
            config: {
                subible: false,
                bucket,
                tipo,
            },
        });
    }

    /* INSTANCE */
    public readonly nombre: string;
    protected version: string;
    protected readonly config: IPaqueteCFG;
    private readonly gcs: PaqueteStorage;

    private readonly consolaUI: PaqueteConsola;
    public readonly logs: string[];
    public error: string | undefined;
    private _snapshot: ISnapshotPrevio | undefined;
    private _pushLogData: IPushLogData | undefined;
    /** Rutas que ha borrado el último envío: quedan vetadas para los siguientes (ver `borrados.ts`). */
    public borradosEnvio: string[];

    protected constructor(protected readonly basedir: string, protected paquete: Partial<IPackageFW>) {
        if (paquete.name === undefined) {
            throw new Error(`El package.json de ${basedir} no tiene la propiedad "name"`);
        }
        this.nombre = paquete.name;
        this.version = paquete.version ?? "0.0.0.0+0";
        const config: Partial<IPaqueteCFG> = paquete.config ?? {};
        this.config = {
            subible: config.subible ?? true,
            bucket: config.bucket ?? "meteored-yarn-packages",
            tipo: config.tipo ?? PaqueteTipo.legacy,
        };

        const nombre = this.nombre.split("/").pop()!;
        let repo: string;
        switch(this.config.tipo) {
            case PaqueteTipo.root:
                if (!["client", "core", "legacy"].includes(nombre)) {
                    repo = `@mr/${nombre}`;
                } else {
                    repo = `@mr/legacy/${nombre}`;
                }
                break;

            case PaqueteTipo.core:
                repo = `@mr/core/${nombre}`;
                break;

            case PaqueteTipo.user:
                repo = `@mr/user/${nombre}`;
                break;

            default:
                repo = `@mr/legacy/${nombre}`;
                break;
        }
        this.gcs = new PaqueteStorage(this.config.bucket, repo, this.nombre, this.basedir);

        this.consolaUI = new PaqueteConsola(this.nombre, this.version);
        this.logs = [];
        this.error = undefined;
        this._snapshot = undefined;
        this._pushLogData = undefined;
        this.borradosEnvio = [];
    }

    /**
     * Ajusta el padding del nombre en la consola de progreso al ancho máximo `len`.
     *
     * @param len - Longitud máxima entre todos los nombres de paquete en la lista.
     */
    protected ajustarConsolaPadding(len: number): void {
        this.consolaUI.ajustarPadding(len);
    }

    /** Versión local actualmente instalada. */
    public get versionPublica(): string {
        return this.version;
    }

    /** `true` si el paquete está configurado para publicarse en GCS. */
    public get esSubible(): boolean {
        return this.config.subible;
    }

    /** Invalida el caché de versión remota para forzar una nueva consulta a GCS en la siguiente llamada. */
    public invalidarCacheVersion(): void {
        this.gcs.invalidarCache();
    }

    /** Descarga `stable.txt` del bucket y devuelve la versión remota más reciente, o `undefined` si no existe.
     *
     * @returns Versión remota más reciente, o `undefined` si no hay publicación.
     */
    public async getVersionRemota(): Promise<string | undefined> {
        return this.gcs.getLatest();
    }

    /** Devuelve (y cachea) el historial de versiones publicadas de `stable.txt`, o `[]` si no existe.
     *
     * @returns Lista de versiones publicadas (la más reciente en índice 0).
     */
    public getVersionesRemota(): Promise<string[]> {
        return this.gcs.getListaCache();
    }

    private async reloadPaquete(): Promise<void> {
        this.paquete = await readJSON<Partial<IPackageFW>>(`${this.basedir}/package.json`);
    }

    private async savePaquete(): Promise<void> {
        await safeWrite(`${this.basedir}/package.json`, `${JSON.stringify(this.paquete, null, 2)}\n`, true, true);
    }

    /**
     * Descarga la última versión disponible de GCS y la aplica sobre el árbol local.
     * Si hay diferencias, muestra un prompt de confirmación (con timeout de 5 s) antes de aplicar.
     *
     * @param actualizar - Si `true`, omite el prompt de confirmación y actualiza directamente.
     * @returns `true` si la versión local fue actualizada.
     */
    public async pull(actualizar: boolean): Promise<boolean> {
        const latest = await this.gcs.getLatest();
        if (latest===undefined || !this.anticuado(latest)) {
            this.consolaUI.render({
                estado: ConsolaEstado.OK,
                actual: true,
                mensaje: "Nada que actualizar",
            });
            return false;
        }

        const [antiguo, nuevo] = await Promise.all([
            this.getPaqueteAntiguo(),
            this.getPaqueteNuevo(latest),
        ]);

        if (nuevo===undefined) {
            this.consolaUI.render({
                estado: ConsolaEstado.KO,
                actual: true,
                nueva: latest,
                mensaje: "Paquete no disponible",
            });
            return false;
        }
        this.consolaUI.render({
            estado: ConsolaEstado.PENDING,
            actual: true,
            nueva: latest,
            mensaje: "Nueva versión disponible",
        });

        if (!actualizar) {
            actualizar = await confirm({
                message: "¿Desea actualizar? (5s)",
                default: true,
            }, {
                signal: AbortSignal.timeout(5000),
            }).catch(()=>true);
        }

        if (!actualizar) {
            return false;
        }

        let status: PaqueteDirectoryRoot;
        if (antiguo.status!==undefined) {
            status = antiguo.status.clone();
        } else {
            status = PaqueteDirectoryRoot.build(this.nombre, this.basedir);
            status.version = this.version;
        }

        const {actualizado, entradas} = await status.actualizarVersion(nuevo, antiguo, {borrados: await this.borradosParaUpdate()});
        if (actualizado) {
            await this.reloadPaquete();
            this.version = status.version;
        }
        this._snapshot = undefined;
        const conservados = archivosConservados(entradas);
        if (conservados.length > 0) {
            this.consolaUI.render({
                estado: ConsolaEstado.CONFLICTO,
                actual: true,
                nueva: latest,
                mensaje: mensajeConservados(conservados),
            });
        }

        return true;
    }

    /**
     * Calcula el hash del árbol local y, si hay cambios respecto del último ZIP publicado,
     * empaqueta y sube la nueva versión a GCS actualizando también `stable.txt`.
     * Si `Paquete.SIMULAR` está activo, solo actualiza `package.json` sin subir.
     *
     * @param autor - Nombre del autor que se registra en los metadatos de la versión.
     * @returns `true` si se subió una nueva versión.
     */
    public async push(autor: string): Promise<boolean> {
        this.consolaUI.render({
            estado: ConsolaEstado.PENDING,
            actual: this.config.subible,
            mensaje: "Comprobando actualización",
        });

        if (!this.config.subible) {
            this.consolaUI.render({
                estado: ConsolaEstado.OK,
                mensaje: "Desactivado por configuración",
            });
            return false;
        }

        const latest = await this.gcs.getLatest();

        if (latest!==undefined &&  this.anticuado(latest)) {
            this.consolaUI.render({
                estado: ConsolaEstado.KO,
                actual: true,
                nueva: latest,
                mensaje: "Existe una nueva versión",
            });
            return false;
        }

        let status: PaqueteDirectoryRoot;
        let hayCambios: boolean;
        let antiguo: PaqueteDirectoryRootFiles;

        if (this._snapshot !== undefined) {
            ({hayCambios} = this._snapshot);
            status = this._snapshot.status;
            antiguo = this._snapshot.antiguo;
            if (hayCambios) {
                status.actualizarAutor(this._snapshot.versionBase, autor);
            }
            this._snapshot = undefined;
        } else {
            const actual = await this.getPaqueteAntiguo();
            antiguo = actual;
            if (actual.status !== undefined) {
                // Clonado: `calcularHashCambiado()` reescanea el disco sobre `status`, y `antiguo` tiene que
                // seguir siendo la versión publicada (`comprobarBorrados()` y el log del envío comparan con ella).
                status = actual.status.clone();
            } else {
                status = PaqueteDirectoryRoot.build(this.nombre, this.basedir);
                status.version = this.version;
            }
            hayCambios = await this.calcularHashCambiado(status, autor);
        }

        if (hayCambios) {
            for (const archivo of status.getArchivosCambiados()) {
                this.logs.push(archivo);
            }
        }

        const borrados = await this.comprobarBorrados(status, antiguo);
        if (borrados === null) {
            return false;
        }

        if (!hayCambios && latest!==undefined && !this.adelantado(latest)) {
            this.consolaUI.render({
                estado: ConsolaEstado.OK,
                actual: true,
                mensaje: "No hay cambios que subir",
            });
            return false;
        }

        this.consolaUI.render({
            estado: ConsolaEstado.PENDING,
            actual: true,
            nueva: status.version,
            mensaje: "Subiendo la nueva versión"
        });

        if (!Paquete.SIMULAR) {
            const versionAnterior = this.version;
            if (hayCambios) {
                this._pushLogData = await capturarDatosPush(this.basedir, this.nombre, autor, status.version, versionAnterior, this.logs.slice(), antiguo);
            }
            this.version = status.version;
            await status.prepararParaPush(autor);
            if (!await this.compilarBinParaPush(status, autor)) {
                this.version = versionAnterior;
                this._pushLogData = undefined;
                return false;
            }
            this.paquete.version = this.version;
            await this.savePaquete();
            await this.gcs.subirPaquete(this.version, status);
            // Antes que `stable.txt`: si se corta aquí, la versión no llega a publicarse y el reintento vuelve a
            // calcular los borrados; al revés, quedaría publicada sin ellos y no habría forma de recuperarlos.
            if (borrados !== undefined) {
                try {
                    await this.gcs.subirBorrados(borrados.borrados, borrados.generacion);
                } catch (err) {
                    // Sin `stable.txt` la versión no llega a publicarse: el reintento vuelve a calcularlo todo.
                    // El `package.json` ya se guardó con la nueva (va dentro del ZIP): vuelve a la anterior.
                    this.version = versionAnterior;
                    this.paquete.version = versionAnterior;
                    await this.savePaquete();
                    this._pushLogData = undefined;
                    this.frenarEnvio(status, `no se ha podido guardar borrados.json: ${err instanceof Error ? err.message : String(err)}`, "No se ha podido guardar borrados.json");
                    return false;
                }
            }
            await this.gcs.subirLatest(this.version);
        } else {
            this.paquete.version = this.version;
            await this.savePaquete();
        }

        this.consolaUI.render({
            estado: ConsolaEstado.OK,
            actual: true,
            nueva: status.version,
            mensaje: "Se ha subido la nueva versión",
        });

        return true;
    }

    /**
     * La lista de borrados del paquete tal como está en el bucket (para la gestión de borrados).
     *
     * @returns La lista y su generación.
     */
    public leerBorrados(): Promise<IBorradosRemotos> {
        return this.gcs.getBorradosConGeneracion();
    }

    /**
     * Cómo está en el disco local cada ruta de la lista.
     *
     * @param lista - Rutas borradas del paquete.
     * @returns Ruta → estado.
     */
    public async estadoBorrados(lista: TBorrados): Promise<Record<string, EEstadoLocal>> {
        const salida: Record<string, EEstadoLocal> = {};
        for (const ruta of Object.keys(lista)) {
            if (!await isFile(`${this.basedir}/${ruta}`)) {
                salida[ruta] = EEstadoLocal.Ausente;
                continue;
            }
            const corte = ruta.lastIndexOf("/");
            const nodo = PaqueteFile.build(ruta.slice(corte + 1), corte < 0 ? "" : ruta.slice(0, corte));
            const hash = await nodo.update(this.basedir, "check");
            salida[ruta] = lista[ruta].hashes.includes(hash) ? EEstadoLocal.Publicado : EEstadoLocal.Distinto;
        }
        return salida;
    }

    /**
     * Saca unas rutas de la lista de borrados en el bucket: a partir de ahí cualquier envío puede volver a
     * subirlas y el update ya no las toca. Falla si la lista ha cambiado desde la lectura de la que se parte.
     *
     * @param rutas   - Rutas que salen.
     * @param leida   - La lista tal como se leyó con {@link leerBorrados}, con su generación.
     */
    public async resucitarBorrados(rutas: string[], {borrados, generacion}: IBorradosRemotos): Promise<void> {
        await this.gcs.subirBorrados(quitarRutas(borrados, rutas), generacion);
    }

    /**
     * Escribe en local el último contenido publicado de unas rutas borradas, sacado de los ZIP de las
     * versiones anteriores a la que las borró (prueba las 5 más recientes, por si alguna no la tenía).
     *
     * @param rutas - Rutas que recuperar.
     * @param lista - Rutas borradas del paquete (para saber qué versión borró cada una).
     * @returns Las recuperadas y las que no se han encontrado en ninguna versión anterior.
     */
    public async recuperarPublicado(rutas: string[], lista: TBorrados): Promise<{recuperados: string[]; sinContenido: string[]}> {
        const versiones = await this.gcs.listarVersiones();
        const zips = new Map<string, Promise<PaqueteDirectoryRootFiles>>();
        const recuperados: string[] = [];
        const sinContenido: string[] = [];
        for (const ruta of rutas) {
            const borrado = lista[ruta];
            let hecho = false;
            for (const version of borrado === undefined ? [] : versionesAnteriores(versiones, borrado.version).slice(0, 5)) {
                if (!zips.has(version)) {
                    zips.set(version, this.gcs.getZIP(`stable-${version}`));
                }
                const fichero = (await zips.get(version)!).files[ruta];
                if (fichero !== undefined && !fichero.dir) {
                    await mkdir(path.dirname(`${this.basedir}/${ruta}`));
                    await safeWrite(`${this.basedir}/${ruta}`, await fichero.async("nodebuffer"), true, true);
                    recuperados.push(ruta);
                    hecho = true;
                    break;
                }
            }
            if (!hecho) {
                sinContenido.push(ruta);
            }
        }
        return {recuperados, sinContenido};
    }

    /**
     * Rutas que se ha pedido resucitar para este paquete (`--resucitar=<paquete>:<ruta>`). Una que acaba en
     * `/` cubre todo lo que cuelga de ese directorio.
     *
     * @returns Las rutas, relativas al paquete.
     */
    private permitidas(): Set<string> {
        const prefijo = `${this.nombre}:`;
        return new Set([...Paquete.RESUCITAR].filter(r => r.startsWith(prefijo)).map(r => r.slice(prefijo.length)));
    }

    /**
     * La lista de borrados para un update (ver `borrados.ts`), sin las rutas que se ha pedido resucitar: si
     * no, el update borraría el fichero recuperado antes de enviarlo. Si no se puede leer, el update sigue sin
     * ella (los restos se quedan, como antes de existir) y queda dicho en el log.
     *
     * @returns La lista, o `undefined` si no se ha podido leer.
     */
    private async borradosParaUpdate(): Promise<TBorrados | undefined> {
        try {
            const lista = await this.gcs.getBorrados();
            const permitidas = this.permitidas();
            const salida: TBorrados = {};
            for (const [ruta, borrado] of Object.entries(lista)) {
                if (!estaPermitida(ruta, permitidas)) {
                    salida[ruta] = borrado;
                }
            }
            return salida;
        } catch (err) {
            this.logs.push(`No se ha podido leer borrados.json; el update no limpia restos: ${err instanceof Error ? err.message : String(err)}`);
            return undefined;
        }
    }

    /**
     * Compara lo que se va a enviar con las rutas que el paquete ya ha borrado (ver `borrados.ts`).
     *
     * Si el envío trae como nueva alguna de ellas y no se ha pedido con `--resucitar`, no se envía: casi
     * siempre es un resto de un merge de git o un fichero que git ignora, y subirlo deshace el borrado en
     * todos los monorepos. Si no, calcula la lista que tiene que quedar tras el envío.
     *
     * @param status  - Árbol que se va a enviar.
     * @param antiguo - Versión publicada de la que parte.
     * @returns La lista nueva (con la generación de la que sale) si ha cambiado, `undefined` si no hay que
     *          subirla, o `null` si no se puede enviar (el motivo queda en {@link error}).
     */
    private async comprobarBorrados(status: PaqueteDirectoryRoot, antiguo: PaqueteDirectoryRootFiles): Promise<IBorradosRemotos | undefined | null> {
        this.borradosEnvio = [];
        let lista: TBorrados;
        let generacion: number | string;
        try {
            ({borrados: lista, generacion} = await this.gcs.getBorradosConGeneracion());
        } catch (err) {
            return this.frenarEnvio(status, `no se ha podido leer borrados.json (${err instanceof Error ? err.message : String(err)}); sin él no se puede saber si el envío trae ficheros ya borrados`, "No se puede leer borrados.json");
        }
        // Directorios binarios de las dos versiones: si el envío quita uno del `.mr-bin`, sus ficheros no
        // tienen que entrar en la lista.
        const binarios = [...await status.listarBinarios(this.basedir), ...await binariosDelZip(antiguo)];
        // Sin ZIP anterior (una `version` puesta a mano, p. ej.) todo cuenta como nuevo, y así se compara.
        const antes = sinBinarios(antiguo.status?.listarHashes() ?? {}, binarios);
        const despues = sinBinarios(status.listarHashes(), binarios);
        const vuelven = resucitados(lista, antes, despues, this.permitidas());
        const borraAhora = Object.keys(antes).filter(r => despues[r] === undefined).sort();
        if (vuelven.length > 0) {
            const cuando = (r: string): string => `${r} (borrado en ${lista[r].version})`;
            const restos = vuelven.filter(r => huerfano(lista, r, despues[r]) === EHuerfano.Borrar);
            const otros = vuelven.filter(r => !restos.includes(r));
            const partes: string[] = [];
            if (restos.length > 0) {
                partes.push(`Trae ${restos.length} fichero${restos.length === 1 ? "" : "s"} que el paquete ya borró, con el mismo contenido que se publicó: ${restos.map(cuando).join(", ")}.`);
            }
            if (otros.length > 0) {
                partes.push(`Trae ${otros.length} fichero${otros.length === 1 ? "" : "s"} con contenido nuevo en rutas que el paquete ya borró: ${otros.map(cuando).join(", ")}.`);
            }
            if (borraAhora.length > 0) {
                partes.push(`Además borra ${borraAhora.length} fichero${borraAhora.length === 1 ? "" : "s"} vigente${borraAhora.length === 1 ? "" : "s"} (${borraAhora.slice(0, 5).join(", ")}${borraAhora.length > 5 ? "…" : ""}): las dos cosas juntas suelen ser un árbol desfasado, de un merge con una versión anterior del framework.`);
            }
            partes.push("Si son restos de un merge o ficheros ignorados por git, bórralos. Si el borrado fue el accidente (otro envío desde un árbol desfasado), recupéralos:");
            partes.push(`--resucitar=${this.nombre}:<ruta> (o <directorio>/ para todo lo que cuelga de él).`);
            return this.frenarEnvio(status, partes.join(" "), "Trae ficheros que el paquete ya borró");
        }
        this.borradosEnvio = borraAhora;
        const {borrados, cambio} = registrarBorrados(lista, antes, despues, status.version);
        return cambio ? {borrados, generacion} : undefined;
    }

    /**
     * Deja el envío sin hacer, con el motivo en {@link error} y en la consola.
     *
     * @param status  - Árbol que se iba a enviar.
     * @param error   - Motivo completo.
     * @param mensaje - Resumen para la línea de consola.
     * @returns `null`, para devolverlo tal cual desde {@link comprobarBorrados}.
     */
    private frenarEnvio(status: PaqueteDirectoryRoot, error: string, mensaje: string): null {
        this.error = error;
        this.consolaUI.render({
            estado: ConsolaEstado.KO,
            actual: true,
            nueva: status.version,
            mensaje,
        });
        return null;
    }

    /**
     * Si el paquete envía su `bin/min` (ver {@link enviaBinMin}), lo recompila en modo producción
     * justo antes de empaquetar y vuelve a calcular en `status` los hashes de ese directorio.
     *
     * Tiene que ir **después** de `prepararParaPush()`: el sourcemap lleva el contenido de las
     * fuentes, bloques de autoría incluidos, así que un bundle compilado antes de estamparlos no es
     * el que sale de compilar lo que queda en el repo, y su `bin/hash.md5` no cuadraría con el de
     * nadie que compile después. Y tiene que rehacer los hashes de `bin/min` en `status` porque el
     * receptor solo sobrescribe un fichero `.mr-bin` si su hash cambia en el `status.json`. Solo ese
     * nodo: está en `bin/.mr-nohash`, así que no altera el hash de `bin` ni el de la raíz, y
     * re-escanear todo el árbol aquí vería el `package.json` sin normalizar.
     *
     * @param status - Árbol que se va a empaquetar.
     * @param autor  - Autor que se estampa en los nodos que cambien.
     * @returns `false` si la compilación ha fallado; el motivo queda en {@link error}.
     */
    private async compilarBinParaPush(status: PaqueteDirectoryRoot, autor: string): Promise<boolean> {
        if (!await enviaBinMin(this.basedir)) {
            return true;
        }

        this.consolaUI.render({
            estado: ConsolaEstado.PENDING,
            actual: true,
            nueva: status.version,
            mensaje: "Compilando bin/min en modo producción",
        });
        const {ok, stderr} = await compilarBinMin(this.basedir);
        if (!ok) {
            this.error = `no se ha podido compilar bin/min:\n${stderr}`;
            this.consolaUI.render({
                estado: ConsolaEstado.KO,
                actual: true,
                nueva: status.version,
                mensaje: "No se ha podido compilar bin/min",
            });
            return false;
        }

        const min = status.directorios["bin"]?.directorios["min"];
        if (min !== undefined) {
            await min.update(this.basedir, autor);
        }

        return true;
    }

    /**
     * Descarga la última versión publicada en GCS y descarta todos los cambios locales,
     * restaurando el árbol de ficheros al estado exacto del ZIP remoto.
     *
     */

    public async reset(): Promise<void> {
        const latest = await this.gcs.getLatest();
        if (latest===undefined) {
            this.consolaUI.render({
                estado: ConsolaEstado.KO,
                actual: true,
                mensaje: "No hay versión para resetear",
            });
            return;
        }

        const nuevo = await this.getPaqueteNuevo(latest);

        if (nuevo.status===undefined) {
            this.consolaUI.render({
                estado: ConsolaEstado.KO,
                actual: true,
                nueva: latest,
                mensaje: "No se encuentra en paquete",
            });
            return;
        }

        this.consolaUI.render({
            estado: ConsolaEstado.PENDING,
            actual: false,
            nueva: latest,
            mensaje: "Reseteando",
        });
        await PaqueteDirectoryRoot.build(this.nombre, this.basedir).resetearVersion(nuevo);
        await this.reloadPaquete();
        this.version = this.paquete.version ?? nuevo.status.version;

        this.consolaUI.render({
            estado: ConsolaEstado.OK,
            actual: false,
            nueva: latest,
            mensaje: "Reseteo completo",
        });
    }

    /**
     * Normaliza `package.json` a `version = "0.0.0+0"` antes de calcular el hash,
     * llama a `status.crearVersion` para comparar el árbol de ficheros con el hash almacenado
     * y restaura siempre `package.json` al salir.
     *
     * @param status - Status sobre el que se llama a `crearVersion`.
     * @param autor  - Autor para `crearVersion`; usar `"check"` para comprobaciones en seco.
     * @returns `true` si el árbol de ficheros difiere del hash almacenado en `status`.
     */
    private async calcularHashCambiado(status: PaqueteDirectoryRoot, autor: string): Promise<boolean> {
        await this.reloadPaquete();
        const versionAnterior = this.paquete.version;
        this.paquete.version = "0.0.0+0";
        delete this.paquete.hash;
        await this.savePaquete();
        try {
            return await status.crearVersion(autor);
        } finally {
            this.paquete.version = versionAnterior;
            await this.savePaquete();
        }
    }

    /**
     * Devuelve la lista de ficheros que han cambiado desde el último push, enriquecida
     * con el estado de cada fichero (`"cambiado"`, `"nuevo"` o `"eliminado"`).
     * Reutiliza el snapshot pre-calculado por {@link checkCambiosLocales} si está disponible.
     *
     * @returns Lista de `IArchivoCambiado`, o `null` si el paquete nunca fue publicado en GCS.
     */
    public async getArchivosCambiados(): Promise<IArchivoCambiado[] | null> {
        if (!this.config.subible || !this.basedir) {
            return [];
        }
        const antiguo = await this.getPaqueteAntiguo();
        if (antiguo.status === undefined) {
            return null;
        }
        let archivos: string[];
        if (this._snapshot !== undefined) {
            archivos = this._snapshot.status.getArchivosCambiados();
        } else {
            const statusClone = antiguo.status.clone();
            await this.calcularHashCambiado(statusClone, "check");
            archivos = statusClone.getArchivosCambiados();
        }

        // checkTipos() elimina del árbol los ficheros que ya no existen en disco antes de
        // que update() pueda marcarlos como cambiados. Los recuperamos comparando el status
        // original con lo que hay en disco.
        const archivosSet = new Set(archivos);
        const eliminadosExtra = (await Promise.all(
            antiguo.status.listarRutas()
                .filter(p => !archivosSet.has(p))
                .map(async p => (await isFile(`${this.basedir}/${p}`)) ? null : p),
        )).filter((p): p is string => p !== null);
        archivos = [...archivos, ...eliminadosExtra];

        return Promise.all(archivos.map(async (archivo) => {
            const enZip   = antiguo.files[archivo] !== undefined;
            const enDisco = await isFile(`${this.basedir}/${archivo}`);
            const estado  = !enDisco ? EstadoArchivo.Eliminado
                : !enZip  ? EstadoArchivo.Nuevo
                : EstadoArchivo.Cambiado;
            return {archivo, estado, origen: OrigenArchivo.Local};
        }));
    }

    /**
     * Obtiene el contenido original (último ZIP publicado en GCS) y el contenido
     * actual en disco del fichero indicado, para calcular un diff visual.
     *
     * @param relativePath - Ruta relativa al directorio raíz del paquete (p.ej. `src/index.ts`).
     * @returns `{original, nuevo}` o `null` si no se puede obtener el contenido.
     */
    public async getDiffFichero(relativePath: string): Promise<{original: string; nuevo: string; offsetOriginal: number; offsetNuevo: number; autor: string} | null> {
        if (!this.basedir) {
            return null;
        }
        const antiguo = await this.getPaqueteAntiguo();
        const zipFile = antiguo.files[relativePath];
        const esTs    = relativePath.endsWith(".ts");
        const rawOriginal = zipFile !== undefined
            ? await zipFile.async("text").catch(() => "")
            : "";
        const rawNuevo = await readFileString(`${this.basedir}/${relativePath}`).catch(() => null);
        if (rawNuevo === null) {
            return null;
        }
        const autor = antiguo.status?.getAutorArchivo(relativePath) ?? "";
        if (!esTs) {
            return {original: rawOriginal, nuevo: rawNuevo, offsetOriginal: 0, offsetNuevo: 0, autor};
        }
        const {texto: original, offset: offsetOriginal} = stripAutoriaConOffset(rawOriginal);
        const {texto: nuevo,    offset: offsetNuevo}    = stripAutoriaConOffset(rawNuevo);
        return {original, nuevo, offsetOriginal, offsetNuevo, autor};
    }

    /**
     * Obtiene el contenido del fichero local actual y el contenido del mismo fichero
     * en la versión remota indicada, para calcular un diff de la actualización pendiente.
     *
     * @param relativePath - Ruta relativa al directorio raíz del paquete.
     * @param latest       - Versión remota a consultar.
     * @returns `{original, nuevo}` o `null` si no está disponible.
     */
    public async getDiffFicheroDesdeRemoto(relativePath: string, latest: string): Promise<{original: string; nuevo: string; offsetOriginal: number; offsetNuevo: number; autor: string} | null> {
        if (!this.basedir) {
            return null;
        }
        const remoto   = await this.getPaqueteNuevo(latest);
        const zipFile  = remoto.files[relativePath];
        const esTs     = relativePath.endsWith(".ts");
        const rawLocal = await readFileString(`${this.basedir}/${relativePath}`).catch(() => "");
        const rawRemoto = zipFile !== undefined
            ? await zipFile.async("text").catch(() => "")
            : "";
        const autor = remoto.status?.getAutorArchivo(relativePath) ?? "";
        if (!esTs) {
            return {original: rawLocal, nuevo: rawRemoto, offsetOriginal: 0, offsetNuevo: 0, autor};
        }
        const {texto: original, offset: offsetOriginal} = stripAutoriaConOffset(rawLocal);
        const {texto: nuevo,    offset: offsetNuevo}    = stripAutoriaConOffset(rawRemoto);
        return {original, nuevo, offsetOriginal, offsetNuevo, autor};
    }

    /**
     * Devuelve la lista de ficheros que serían modificados por la actualización a la
     * versión indicada, enriquecida con el estado de cada fichero.
     *
     * @param latest - Versión remota a analizar.
     * @returns Lista de `IArchivoCambiado`, o `null` si no se puede acceder al ZIP remoto.
     */
    public async getArchivosModificadosPorUpdate(latest: string): Promise<IArchivoCambiado[] | null> {
        if (!this.basedir) {
            return null;
        }
        const remoto = await this.getPaqueteNuevo(latest);
        if (remoto.status === undefined) {
            return null;
        }
        const clone = remoto.status.clone();
        await clone.update(this.basedir, "check");
        const archivos = clone.getArchivosCambiados();

        // Igual que en getArchivosCambiados: checkTipos() elimina los ficheros del ZIP remoto
        // que no existen en disco antes de poder detectarlos. Los recuperamos aquí.
        const archivosSet = new Set(archivos);
        const nuevosExtra = (await Promise.all(
            remoto.status.listarRutas()
                .filter(p => !archivosSet.has(p))
                .map(async p => (await isFile(`${this.basedir}/${p}`)) ? null : p),
        )).filter((p): p is string => p !== null);
        const todosArchivos = [...archivos, ...nuevosExtra];

        return Promise.all(todosArchivos.map(async (archivo) => {
            const enRemoto = remoto.files[archivo] !== undefined;
            const enDisco  = await isFile(`${this.basedir}/${archivo}`);
            const estado   = enRemoto && !enDisco ? EstadoArchivo.Nuevo
                : !enRemoto && enDisco ? EstadoArchivo.Eliminado
                : EstadoArchivo.Cambiado;
            return {archivo, estado, origen: OrigenArchivo.Remoto};
        }));
    }

    /**
     * Devuelve la lista combinada de ficheros con cambios locales Y remotos para el caso
     * en que un framework tiene ambos pendientes a la vez. Cada fichero indica su origen:
     * `"local"` si solo hay cambio local, `"remoto"` si solo remoto, `"ambos"` si hay cambio en los dos.
     * Los ficheros con `"ambos"` aparecen primero, luego los locales, luego los remotos.
     *
     * @param latest - Versión remota a analizar.
     * @returns Lista combinada de `IArchivoCambiado`, o `null` si no hay datos disponibles.
     */
    public async getArchivosCambiadosCombinados(latest: string): Promise<IArchivoCambiado[] | null> {
        const [locales, remotos] = await Promise.all([
            this.getArchivosCambiados(),
            this.getArchivosModificadosPorUpdate(latest),
        ]);
        return combinarArchivosCambiados(locales, remotos);
    }

    /**
     * Comprueba si los ficheros locales del paquete difieren del último estado publicado en GCS.
     * Devuelve `true` si no existe ZIP publicado (paquete nuevo o nunca enviado).
     *
     * @returns `true` si hay cambios locales pendientes de enviar.
     */
    public async checkCambiosLocales(): Promise<boolean> {
        if (!this.config.subible || !this.basedir) {
            return false;
        }
        const antiguo = await this.getPaqueteAntiguo();
        if (antiguo.status === undefined) {
            this._snapshot = undefined;
            return true;
        }
        const versionBase = antiguo.status.version;
        const statusClone = antiguo.status.clone();
        const hayCambios = await this.calcularHashCambiado(statusClone, "check");
        this._snapshot = {status: statusClone, hayCambios, versionBase, antiguo};
        return hayCambios;
    }

    /**
     * Comprueba si hay una versión más reciente disponible sin aplicar cambios.
     *
     * @returns La versión remota más reciente si el paquete está anticuado, o `undefined` si está al día.
     */
    public async checkUpdate(): Promise<string | undefined> {
        const latest = await this.gcs.getLatest();
        if (latest === undefined || !this.anticuado(latest)) {
            return undefined;
        }
        return latest;
    }

    /**
     * Aplica la actualización a la versión indicada mediante diff3 sobre el árbol local.
     * La consola debe estar configurada previamente con `Paquete.setupConsolaParaUpdate`.
     *
     * @param latest - Versión remota a la que actualizar.
     * @returns Objeto con `cambio` (si el paquete fue actualizado), `conflictos` (si el merge 3-way
     *          produjo secciones en conflicto) y `entradas` (ficheros afectados).
     */
    public async applyUpdate(latest: string): Promise<{cambio: boolean; conflictos: boolean; entradas: IEntradaActualizacion[]}> {
        try {
            this.consolaUI.render({
                estado: ConsolaEstado.PENDING,
                actual: true,
                nueva: latest,
                mensaje: "Descargando actualización",
            });

            const [antiguo, nuevo] = await Promise.all([
                this.getPaqueteAntiguo(),
                this.getPaqueteNuevo(latest),
            ]);

            if (nuevo.status === undefined) {
                this.consolaUI.render({
                    estado: ConsolaEstado.KO,
                    actual: true,
                    nueva: latest,
                    mensaje: "Paquete no disponible",
                });
                return {cambio: false, conflictos: false, entradas: []};
            }

            let status: PaqueteDirectoryRoot;
            if (antiguo.status !== undefined) {
                status = antiguo.status.clone();
            } else {
                status = PaqueteDirectoryRoot.build(this.nombre, this.basedir);
                status.version = this.version;
            }

            const {actualizado, conflicto, entradas} = await status.actualizarVersion(nuevo, antiguo, {borrados: await this.borradosParaUpdate()});
            if (actualizado) {
                await this.reloadPaquete();
                this.version = status.version;
            }
            this._snapshot = undefined;

            const conservados = archivosConservados(entradas);
            let mensaje = "Actualizado correctamente";
            if (conflicto) {
                mensaje = "Actualizado con conflictos";
            } else if (conservados.length > 0) {
                mensaje = mensajeConservados(conservados);
            }
            this.consolaUI.render({
                estado: conflicto || conservados.length > 0 ? ConsolaEstado.CONFLICTO : ConsolaEstado.OK,
                actual: true,
                nueva: latest,
                mensaje,
            });

            return {cambio: actualizado, conflictos: conflicto, entradas};
        } catch (err) {
            this.consolaUI.render({
                estado: ConsolaEstado.KO,
                actual: true,
                nueva: latest,
                mensaje: "Error durante la actualización",
            });
            if (err instanceof Error) {
                this.error = err.stack ?? err.message;
                this.logs.push(err.message);
            } else {
                this.error = String(err);
            }
            return {cambio: false, conflictos: false, entradas: []};
        }
    }

    /**
     * Genera la etiqueta formateada para el selector de actualizaciones.
     *
     * @param latest  - Versión remota disponible.
     * @param padding - Anchura mínima del nombre del paquete (para alinear columnas).
     * @returns Cadena con el nombre del paquete y las versiones actual y nueva coloreadas.
     */
    public etiquetaUpdate(latest: string, {padding = 0}: {padding?: number} = {}): string {
        const nombre = this.nombre + " ".repeat(Math.max(0, padding - this.nombre.length));
        return [
            Colors.colorize([Colors.FgMagenta], nombre),
            " ",
            this.consolaUI.actual,
            Colors.colorize([Colors.FgWhite, Colors.Bright], " => "),
            this.consolaUI.formatVersionNueva(latest),
        ].join("");
    }

    /**
     * Configura la consola avanzada (cursor dinámico) para un conjunto de paquetes,
     * reservando una línea en blanco por paquete que será sobreescrita durante la operación.
     *
     * @param paquetes - Lista de paquetes para los que configurar la consola.
     */
    public static setupConsolaParaUpdate(paquetes: Paquete[]): void {
        if (paquetes.length === 0) {
            return;
        }
        const len = paquetes.reduce((acc, p) => Math.max(acc, p.nombre.length), 0);
        for (let i = 0; i < paquetes.length; i++) {
            paquetes[i].ajustarConsolaPadding(len);
            paquetes[i].consolaUI.configurarPosicion(i, paquetes.length);
            console.log("");
        }
    }

    /**
     * Genera el log HTML del último push y lo sube al bucket GCS.
     * No hace nada si no hay datos de push pendientes de subir.
     */
    public async subirLogHtml(): Promise<void> {
        if (this._pushLogData === undefined) {
            return;
        }
        const data = this._pushLogData;
        this._pushLogData = undefined;
        await subirLogHtmlPush(this.config.bucket, data);
    }

    private anticuado(remota: string): boolean {
        return compararVersiones(this.version, remota) < 0;
    }

    private adelantado(remota: string): boolean {
        return compararVersiones(this.version, remota) > 0;
    }

    private getPaqueteAntiguo(): Promise<PaqueteDirectoryRootFiles> {
        return this.gcs.getZIP(`stable-${this.version}`);
    }

    private getPaqueteNuevo(version: string): Promise<PaqueteDirectoryRootFiles> {
        return this.gcs.getZIP(`stable-${version}`);
    }
}
