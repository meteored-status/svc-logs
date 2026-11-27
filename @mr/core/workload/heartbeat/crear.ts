/**
 * Editor: Bixus
 * Fecha: Fri, 27 Nov 2026 06:53:27 GMT
 * Hash: e2cb8e1bb7fbc18c653f47403b76e9bb
 * Versión: 2026.11.27+1-bixus
 * Anterior: 2026.11.20+1-bixus
 * Proyecto: https://github.com/meteored-status/svc-status.git
 */

import os from "node:os";

import {entornoActual} from "@mr/core-log/interface";
import {info, warning} from "services-comun/modules/utiles/log";
import {servicioDePod} from "@mr/core-log/pod";
import {WSPool} from "@mr/core-network/client/websocket";

import type {IPodInfo} from "../config/pod";
import {REQUEST_TIMEOUT_MS} from "./despedida";
import {CABECERA_HEARTBEAT} from "./interface";
import {Heartbeat} from "./emisor";
import {InformanteWorker} from "./informante";
import {MedidorMetricas} from "./metricas";
import {RegistroWorkers, metricasConWorkers} from "./workers";
import {Sonda} from "./sonda";
import {cargaDePod, esCargaFinita} from "./carga";
import {construirContexto} from "./payload";
import {adaptarPool} from "./pool";
import {decidirHeartbeat} from "./config";
import {resolverContexto} from "./contexto";
import {leerMetadatos} from "./metadatos";
import {registrarHeartbeat, type IInstanciaHeartbeat} from "./registro";

/**
 * Tiempo sin recibir nada del receptor tras el cual el pool del heartbeat da la conexión por muerta y reconecta. Los latidos van con
 * `head()`, que no espera respuesta: si la conexión muere en silencio el emisor sigue «enviando» sin error hasta que el pool la
 * descarta, y solo la falta de `Alive` (el servidor lo manda cada 10 s, `INTERVAL_ALIVE_MS` de `@mr/core-network`) la delata.
 *
 * Se bajó de 25 s a 15 s porque los huecos medidos en los latidos (16-29 s, vistos con el detector de silencios, que solo ve los de más
 * de 15 s) encajan con conexiones que mueren sin cierre y solo se detectan por esa falta de `Alive`. **La causa de esas muertes no está
 * identificada**; esto acorta el hueco, no lo explica. 15 s dejan 5 s de margen sobre el `Alive` de 10 s (en producción el event loop
 * del receptor no ha pasado de 445 ms). Contrapartida: un bloqueo de más de 5 s del event loop del propio cliente o del receptor puede
 * provocar ahora una reconexión de más (barata). Solo para el pool del heartbeat; no se exporta porque nadie más lo usa.
 */
const HEARTBEAT_TIMEOUT_MS = 15000;

/**
 * Cómo corre el proceso.
 *
 * - `simple`   — un solo proceso por pod: emite él.
 * - `primario` — primario de un cluster: emite un heartbeat agregado con lo que le cuentan los workers.
 * - `worker`   — worker de un cluster: informa de su estado al primario por IPC.
 */
export type TModoHeartbeat = "simple"|"primario"|"worker";

/**
 * Configuración de {@link iniciarHeartbeat}.
 *
 * @property pod - Metadatos del pod.
 * @property unix - Epoch ms del arranque del proceso (el `unix` de `Main`).
 * @property modo - Cómo corre el proceso.
 * @property timeoutSondaMs - Tiempo máximo de cada sondeo de `started()`/`ready()` (por defecto el de {@link Sonda}, 900 ms).
 */
export interface IConfigIniciarHeartbeat {
    pod: IPodInfo;
    unix: number;
    modo: TModoHeartbeat;
    timeoutSondaMs?: number;
}

/**
 * Lo que devuelve {@link iniciarHeartbeat}.
 *
 * @property instancia - El emisor o el informante de este proceso.
 * @property workers - Registro de workers, solo en el primario de un cluster.
 * @property emisor - El emisor, solo si este proceso emite (pod simple o primario); `null` en un worker.
 */
export interface IHeartbeatCreado {
    instancia: IInstanciaHeartbeat;
    workers: RegistroWorkers|null;
    emisor: Heartbeat|null;
}

/**
 * Decide si este proceso emite heartbeat y, si es así, lo monta y lo arranca en estado `arrancando`. Lo llama
 * `Main` al empezar `start()` (antes de cargar la configuración y de esperar al sidecar); el engine HTTP lo encuentra después con `heartbeatActual()`.
 *
 * @returns Lo montado, o `null` si no aplica (no es un servicio, cronjob o job de k8s, `HEARTBEAT` no es `true`, falta
 *   configuración…). Los avisos de configuración los da solo el proceso que no es worker.
 */
export function iniciarHeartbeat({pod, unix, modo, timeoutSondaMs}: IConfigIniciarHeartbeat): IHeartbeatCreado|null {
    const entorno = entornoActual();
    const decision = decidirHeartbeat({env: process.env, entorno, tipo: pod.tipo, target: pod.target, modo});
    if (modo !== "worker") {
        for (const aviso of decision.avisos) {
            warning(aviso);
        }
    }
    if (!decision.habilitado) {
        if (decision.avisar && modo !== "worker") {
            warning(`Heartbeat desactivado: ${decision.motivo}`);
        }
        return null;
    }

    const carga = cargaDePod(pod.tipo);
    const finita = esCargaFinita(carga);
    const sonda = new Sonda({timeoutMs: timeoutSondaMs, finita});
    if (modo === "worker") {
        const informante = new InformanteWorker({
            sonda,
            enviar: (mensaje) => { process.send?.(mensaje); },
        });
        informante.iniciar();
        registrarHeartbeat(informante);

        return {instancia: informante, workers: null, emisor: null};
    }

    const {socket, token} = decision.config;
    // En producción no se emite hasta tener cluster, proyecto y ubicación (son parte de la clave de la tabla del receptor):
    // `leerMetadatos` reintenta con backoff y no resuelve antes. Fuera de ella no se pregunta.
    const contexto = resolverContexto(
        leerMetadatos({env: process.env, consultar: PRODUCCION, reintentar: PRODUCCION}),
        (metadatos) => construirContexto({
            pod,
            entorno,
            env: process.env,
            servicio: servicioDePod(pod),
            hostname: os.hostname(),
            metadatos,
            inicio: unix,
            produccion: PRODUCCION,
            carga,
            avisar: (mensaje) => { warning(mensaje); },
        }),
    );
    const workers = modo === "primario" ? new RegistroWorkers() : null;
    const medidor = new MedidorMetricas();
    const emisor = new Heartbeat({
        contexto,
        pool: adaptarPool(WSPool.get({socket, headers: {[CABECERA_HEARTBEAT]: token}, minConnections: 1, heartbeatTimeoutMs: HEARTBEAT_TIMEOUT_MS, requestTimeoutMs: REQUEST_TIMEOUT_MS})),
        // Sin `-reconnect` en la clave del singleton: es otro pool, con su propia conexión, que no reconecta por su cuenta.
        abrirNuevo: () => adaptarPool(WSPool.get({socket, headers: {[CABECERA_HEARTBEAT]: token}, minConnections: 1, heartbeatTimeoutMs: HEARTBEAT_TIMEOUT_MS, requestTimeoutMs: REQUEST_TIMEOUT_MS, reconnect: false})),
        sonda,
        finita,
        fuente: workers !== null ? () => workers.agregar(Date.now()) : undefined,
        metricas: () => metricasConWorkers(medidor.leer(), workers, Date.now()),
    });
    info(`Heartbeat activado hacia ${socket}${modo === "primario" ? " (primario de un cluster)" : ""}${finita ? ` (${carga})` : ""}`);
    emisor.iniciar();
    registrarHeartbeat(emisor);

    return {instancia: emisor, workers, emisor};
}
