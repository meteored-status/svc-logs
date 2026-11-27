/**
 * Editor: Bixus
 * Fecha: Tue, 24 Nov 2026 15:40:16 GMT
 * Hash: 71e5357c86cc7a4a1df950b6da390aba
 * Versión: 2026.11.24+1-bixus
 * Anterior: 2026.9.7+1-bixus
 * Proyecto: https://github.com/meteored-status/svc-status.git
 */

import {Storage} from "@google-cloud/storage";

import {buffer2stream, pipeline} from "services-comun/modules/utiles/stream";

import {Comando} from "../comando";
import {type TBorrados, validarBorrados} from "./borrados";
import {type PaqueteDirectoryRootFiles, PaqueteDirectoryRoot} from "./root";

/**
 * La lista de borrados tal como está en el bucket.
 *
 * @property borrados   - Lista.
 * @property generacion - Generación de GCS del `borrados.json` leído (`0` si no existe).
 */
export interface IBorradosRemotos {
    borrados: TBorrados;
    generacion: number | string;
}

/**
 * Encapsula todas las operaciones de red con Google Cloud Storage para un paquete:
 * descarga de `stable.txt`, subida de ZIPs y consulta/escritura de la versión publicada.
 *
 * Se instancia una vez por `Paquete` y se accede mediante composición.
 */
export class PaqueteStorage {
    /* STATIC */

    /**
     * Promesa compartida entre todas las instancias para evitar abrir múltiples
     * procesos de `gcloud auth application-default login` en paralelo.
     * Se limpia al finalizar (éxito o error) para que una sesión futura pueda
     * re-autenticarse si fuera necesario.
     */
    private static _loginPromise: Promise<boolean> | undefined;

    /**
     * Devuelve `true` si el error corresponde a un fallo de autenticación o autorización
     * de GCS que puede resolverse volviendo a ejecutar `gcloud auth application-default login`.
     *
     * Patrones conocidos:
     * - `"storage.objects.get"` — IAM denegado (credenciales válidas, sin permisos suficientes).
     * - `"invalid_grant"`       — token de refresco expirado o revocado (HTTP 400).
     * - `"UNAUTHENTICATED"`     — error gRPC de autenticación.
     * - `"default credentials"` — ADC no configuradas en el sistema.
     * - `"PERMISSION_DENIED"`   — permiso denegado (gRPC / HTTP 403).
     *
     * @param err - Error lanzado por la librería de GCS.
     */
    private static esErrorDeAuth(err: Error): boolean {
        const m = err.message;
        return (
            m.includes("storage.objects.get") ||
            m.includes("invalid_grant") ||
            m.includes("UNAUTHENTICATED") ||
            m.includes("default credentials") ||
            m.includes("PERMISSION_DENIED")
        );
    }

    /**
     * `true` si GCS ha rechazado una escritura porque no se cumplía su precondición (HTTP 412).
     *
     * @param err - Error lanzado por la librería de GCS.
     */
    private static esPrecondicionFallida(err: unknown): boolean {
        const e = err as {code?: number; status?: number; message?: string} | null;
        // El mensaje de GCS es «At least one of the pre-conditions you specified did not hold.»
        return e?.code === 412 || e?.status === 412 || /pre-?condition/i.test(e?.message ?? "");
    }

    /**
     * Lanza `gcloud auth application-default login` una única vez aunque varias
     * operaciones GCS fallen simultáneamente por falta de credenciales.
     *
     * @returns `true` si el login terminó con éxito.
     */
    private static login(): Promise<boolean> {
        PaqueteStorage._loginPromise ??= Comando("gcloud", ["auth", "application-default", "login"])
            .then(({status}) => status === 0)
            .finally(() => {
                PaqueteStorage._loginPromise = undefined;
            });
        return PaqueteStorage._loginPromise;
    }

    /* INSTANCE */
    private readonly storage: Storage;
    private _latestCache: Promise<string | undefined> | undefined;
    private _listaCache: Promise<string[]> | undefined;
    private _borradosCache: Promise<IBorradosRemotos> | undefined;

    public constructor(private readonly bucket: string, private readonly repo: string, private readonly nombre: string, private readonly basedir: string) {
        this.storage = new Storage();
        this._latestCache = undefined;
        this._listaCache = undefined;
        this._borradosCache = undefined;
    }

    /** Invalida los cachés de versión remota para forzar una nueva consulta a GCS. */
    public invalidarCache(): void {
        this._latestCache = undefined;
        this._listaCache = undefined;
        this._borradosCache = undefined;
    }

    /** Devuelve (y cachea) la versión remota más reciente, o `undefined` si no existe.
     *
     * @returns Versión remota más reciente, o `undefined` si `stable.txt` no existe.
     */
    public getLatest(): Promise<string | undefined> {
        return this._latestCache ??= this.getListaCache().then(lista => lista[0]);
    }

    /** Devuelve (y cachea) el historial de versiones publicadas de `stable.txt`.
     *
     * @returns Lista de versiones publicadas (la más reciente en índice 0), o `[]` si no existe.
     */
    public getListaCache(): Promise<string[]> {
        return this._listaCache ??= this._fetchListaConLogin();
    }

    /**
     * Ejecuta una operación de GCS gestionando el reintento tras `gcloud auth application-default
     * login` (si el fallo es de autenticación) y el caso "objeto no encontrado".
     *
     * @param operacion    - Operación de GCS a ejecutar (y reintentar tras login si aplica).
     * @param onNotFound   - Valor a devolver si GCS responde "No such object".
     * @param mensajeError - Mensaje a usar si el error no es una instancia de `Error`.
     * @param login        - `true` si ya se ha reintentado tras un login (evita bucles).
     */
    private async ejecutarConLoginRetry<T>(operacion: () => Promise<T>, onNotFound: T, mensajeError: string, login: boolean = false): Promise<T> {
        try {
            return await operacion();
        } catch (err) {
            if (err instanceof Error) {
                if (!login && PaqueteStorage.esErrorDeAuth(err)) {
                    if (await PaqueteStorage.login()) {
                        return this.ejecutarConLoginRetry(operacion, onNotFound, mensajeError, true);
                    }
                } else if (err.message.includes("No such object")) {
                    return onNotFound;
                }
                throw new Error(err.message);
            }
            throw new Error(mensajeError);
        }
    }

    private async _fetchListaConLogin(): Promise<string[]> {
        return this.ejecutarConLoginRetry(() => this._descargarLista(), [], "Ha ocurrido un error comprobando la versión actual");
    }

    private async _descargarLista(): Promise<string[]> {
        const file = this.storage
            .bucket(this.bucket)
            .file(`${this.repo}/stable.txt`);
        const [buffer] = await file.download();
        return buffer.toString("utf-8")
            .split("\n")
            .map(l => l.trim())
            .filter(l => l.length > 0);
    }

    /**
     * Rutas que el paquete ya ha borrado (`borrados.json`, junto a `stable.txt`; ver `borrados.ts`).
     *
     * @returns La lista, o `{}` si el paquete todavía no tiene.
     */
    public async getBorrados(): Promise<TBorrados> {
        return (await this.getBorradosConGeneracion()).borrados;
    }

    /**
     * La lista de borrados con la generación de GCS que se ha leído, que es la precondición con la que
     * {@link subirBorrados} la reescribe: si entre medias la ha cambiado otro envío o una gestión, la
     * escritura falla en vez de pisarla. Se guarda en caché; un fallo no.
     *
     * @returns La lista y su generación (`0` si el fichero no existe).
     */
    public getBorradosConGeneracion(): Promise<IBorradosRemotos> {
        if (this._borradosCache === undefined) {
            const nombre = `${this.repo}/borrados.json`;
            const promesa = this.ejecutarConLoginRetry<IBorradosRemotos>(async () => {
                // Metadatos y contenido van en dos peticiones: si otro la reescribe entre medias, la generación
                // leída deja de existir y la descarga da «No such object». Eso no es «no hay lista» (lo que
                // `ejecutarConLoginRetry` entendería): se vuelve a leer.
                for (let intento = 0; ; intento++) {
                    const [meta] = await this.storage.bucket(this.bucket).file(nombre).getMetadata();
                    const generacion = meta.generation ?? 0;
                    try {
                        const [buffer] = await this.storage.bucket(this.bucket).file(nombre, {generation: generacion}).download();
                        return {borrados: validarBorrados(JSON.parse(buffer.toString("utf-8"))), generacion};
                    } catch (err) {
                        if (!(err instanceof Error) || !err.message.includes("No such object")) {
                            throw err;
                        }
                        if (intento >= 2) {
                            throw new Error("borrados.json cambia mientras se lee: vuelve a intentarlo");
                        }
                    }
                }
            }, {borrados: {}, generacion: 0}, "Ha ocurrido un error descargando la lista de borrados");
            this._borradosCache = promesa;
            promesa.catch(() => {
                if (this._borradosCache === promesa) {
                    this._borradosCache = undefined;
                }
            });
        }
        return this._borradosCache;
    }

    /**
     * Sube la lista de rutas borradas del paquete, solo si en el bucket sigue la generación de la que se
     * partió. Se pasa explícita, la de la lectura que dio la lista (ver {@link getBorradosConGeneracion}):
     * sacarla de la caché dejaría la precondición sin efecto si algo la invalida entre medias.
     *
     * @param borrados   - Lista completa.
     * @param generacion - Generación de la lectura de la que sale (`0` si no existía).
     * @throws Error si otro envío o una gestión la ha cambiado desde que se leyó.
     */
    public async subirBorrados(borrados: TBorrados, generacion: number | string): Promise<void> {
        const file = this.storage
            .bucket(this.bucket)
            .file(`${this.repo}/borrados.json`);
        const stream = file.createWriteStream({contentType: "application/json", resumable: false, preconditionOpts: {ifGenerationMatch: generacion}});
        try {
            await pipeline(buffer2stream(Buffer.from(`${JSON.stringify(borrados, null, 2)}\n`)), stream);
        } catch (err) {
            if (PaqueteStorage.esPrecondicionFallida(err)) {
                throw new Error("borrados.json ha cambiado en el bucket desde que se leyó (otro envío o una gestión de borrados): vuelve a intentarlo");
            }
            throw err;
        } finally {
            // La generación ha cambiado (o no se sabe): la siguiente lectura va al bucket.
            this._borradosCache = undefined;
        }
    }

    /**
     * Versiones publicadas del paquete, según los ZIP del bucket (no `stable.txt`, que solo guarda la última).
     *
     * @returns Las versiones, sin orden.
     */
    public async listarVersiones(): Promise<string[]> {
        return this.ejecutarConLoginRetry(async () => {
            const prefijo = `${this.repo}/stable-`;
            const [ficheros] = await this.storage.bucket(this.bucket).getFiles({prefix: prefijo});
            return ficheros
                .map(f => f.name)
                .filter(n => n.endsWith(".zip") && !n.slice(prefijo.length).includes("/"))
                .map(n => n.slice(prefijo.length, -".zip".length));
        }, [], "Ha ocurrido un error listando las versiones del paquete");
    }

    /**
     * Sube `version` como contenido de `stable.txt`.
     *
     * @param version - Versión a escribir en `stable.txt`.
     */
    public async subirLatest(version: string): Promise<void> {
        // TODO: reactivar historial multilinea cuando esté desplegado en todos los paquetes
        const file = this.storage
            .bucket(this.bucket)
            .file(`${this.repo}/stable.txt`);
        const stream = file.createWriteStream({contentType: "text/plain"});
        await pipeline(buffer2stream(Buffer.from(version)), stream);
    }

    /**
     * Descarga y parsea un ZIP de paquete desde GCS. Devuelve `{files:{}}` si no existe.
     * Si la descarga falla por credenciales insuficientes, lanza `gcloud auth
     * application-default login` (compartido con otras operaciones paralelas) y reintenta.
     *
     * @param nombreZip - Nombre del ZIP sin extensión (p.ej. `stable-2026.5.1+1`).
     * @returns Contenido del ZIP parseado, o `{files:{}}` si el objeto no existe en GCS.
     */
    public async getZIP(nombreZip: string): Promise<PaqueteDirectoryRootFiles> {
        return this.ejecutarConLoginRetry(() => this._descargarZIP(nombreZip), {files: {}}, "Ha ocurrido un error descargando el paquete antiguo");
    }

    private async _descargarZIP(nombreZip: string): Promise<PaqueteDirectoryRootFiles> {
        const ruta = `${this.repo}/${nombreZip}.zip`;
        const file = this.storage.bucket(this.bucket).file(ruta);
        const [buffer] = await file.download();
        if (buffer === undefined) {
            return {files: {}};
        }
        return PaqueteDirectoryRoot.buildBuffer(this.nombre, this.basedir, buffer);
    }

    /**
     * Empaqueta y sube el ZIP del status dado a `stable-{version}.zip`.
     *
     * @param version - Versión que se usará como nombre del archivo ZIP.
     * @param status  - Directorio raíz del paquete a empaquetar.
     */
    public async subirPaquete(version: string, status: PaqueteDirectoryRoot): Promise<void> {
        const data = await status.empaquetar();
        const file = this.storage
            .bucket(this.bucket)
            .file(`${this.repo}/stable-${version}.zip`);
        const stream = file.createWriteStream({contentType: "application/zip"});
        await pipeline(buffer2stream(data), stream);
    }
}
