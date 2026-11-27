/**
 * Editor: Bixus
 * Fecha: Thu, 26 Nov 2026 11:31:04 GMT
 * Hash: f44f556d2bc8630f8f5f6358e205e5ad
 * Versión: 2026.11.26+1-bixus
 * Proyecto: https://github.com/meteored-status/svc-status.git
 */

import "./helpers";

import {after, before, describe, it} from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type {AddressInfo} from "node:net";
import v8 from "node:v8";
import vm from "node:vm";
import {type WebSocket as WS, WebSocketServer} from "ws";

import {Deferred} from "./stubs/promise";
import {WSPool} from "../client/websocket/index";
import {Cortes} from "../client/websocket/cortes";
import {WSConnectionError} from "../client/websocket/error";

/**
 * Pruebas de que las esperas de `WSPool.stream()` no retienen memoria en la conexión (ver `Cortes`): cada espera por frame
 * dejaba una reacción viva en `conexion.abort` (y en el timeout de la petición) hasta que la conexión muriese.
 */

/** Lo que tiene el pool por dentro y la prueba necesita mirar. */
interface IInterno {
    connections: {cortes: Cortes}[];
}

function gc(): () => void {
    if (typeof globalThis.gc === "function") {
        return globalThis.gc;
    }
    v8.setFlagsFromString("--expose-gc");

    return vm.runInNewContext("gc") as () => void;
}

const servidor = http.createServer();
const wss = new WebSocketServer({server: servidor});
const lados: WS[] = [];
/** Frames que responde el servidor a cada petición (el último lleva `done`); 0 = no responde nunca. */
let frames = 1;
/** Si no es `undefined`, el servidor no responde hasta que se resuelva. */
let retener: Deferred<void> | undefined;
wss.on("connection", (ws) => {
    lados.push(ws);
    ws.on("message", async (raw) => {
        const msg = JSON.parse(raw.toString()) as {id?: string};
        if (msg.id === undefined || frames === 0) {
            return;
        }
        if (retener !== undefined) {
            await retener.promise;
        }
        for (let i = 1; i <= frames; i++) {
            await new Promise<void>(resolve => setImmediate(resolve));
            ws.send(JSON.stringify({id: msg.id, ok: true, buffer: false, done: i === frames, data: i}));
        }
    });
});

const pools: WSPool[] = [];
let n = 0;
const nuevo = (config: {reconnect?: boolean; requestTimeoutMs?: number} = {}): WSPool => {
    const pool = WSPool.get({socket: `ws://127.0.0.1:${(servidor.address() as AddressInfo).port}/retencion-${n++}/`, minConnections: 1, reconnect: false, ...config});
    pools.push(pool);

    return pool;
};
const conexiones = (pool: WSPool): IInterno["connections"] => (pool as unknown as IInterno).connections;
/** Esperas registradas en todas las conexiones del pool (la petición puede caer en cualquiera de ellas). */
const pendientes = (pool: WSPool): number => conexiones(pool).reduce((total, conexion) => total + conexion.cortes.pendientes, 0);

const leerTodo = async (pool: WSPool): Promise<number> => {
    const resultado = await pool.get("x", {});
    let total = 0;
    for await (const frame of resultado.generator) {
        assert.ok(frame.message.ok);
        total++;
    }

    return total;
};

describe("WSPool: esperas por frame sin retención", () => {
    before(async () => {
        await new Promise<void>(resolve => servidor.listen(0, "127.0.0.1", resolve));
    });

    after(async () => {
        for (const pool of pools.splice(0)) {
            pool.destroy();
        }
        for (const lado of lados) {
            lado.terminate();
        }
        wss.close();
        servidor.closeAllConnections();
        await new Promise<void>(resolve => servidor.close(() => resolve()));
    });

    it("miles de peticiones sobre la misma conexión no hacen crecer el heap", async () => {
        frames = 3;
        const recoger = gc();
        const pool = nuevo();
        for (let i = 0; i < 300; i++) {
            await leerTodo(pool);
        }
        recoger();
        recoger();
        const antes = process.memoryUsage().heapUsed;

        for (let i = 0; i < 10_000; i++) {
            assert.equal(await leerTodo(pool), 3);
        }
        recoger();
        recoger();
        const crecimiento = process.memoryUsage().heapUsed - antes;

        // Con Promise.race contra la promesa de la conexión se retenían ~260 B por espera (~7,8 MB aquí); con el arreglo, nada.
        assert.ok(crecimiento < 1.5 * 1024 * 1024, `el heap creció ${(crecimiento / 1024 / 1024).toFixed(1)} MB en 10000 peticiones`);
    });

    it("la espera de un frame se registra en la conexión y se retira al llegar", async () => {
        frames = 2;
        retener = new Deferred<void>();
        const pool = nuevo();
        await pool.head("x", {});
        assert.equal(pendientes(pool), 0);

        const lectura = leerTodo(pool);
        await new Promise<void>(resolve => setTimeout(resolve, 50));
        assert.equal(pendientes(pool), 1, "la espera del primer frame está registrada");
        retener.resolve();
        retener = undefined;
        assert.equal(await lectura, 2);
        assert.equal(pendientes(pool), 0, "ninguna espera queda registrada al acabar");
    });

    it("si la conexión se cae durante la espera, la petición falla y no queda nada registrado", async () => {
        frames = 0;
        const pool = nuevo();
        await pool.head("x", {});
        const lectura = leerTodo(pool);
        await new Promise<void>(resolve => setTimeout(resolve, 50));
        assert.equal(pendientes(pool), 1);
        // La conexión caída sale del pool: hay que quedarse con ella para comprobar que su espera se retira.
        const enUso = conexiones(pool).find(conexion => conexion.cortes.pendientes === 1);
        assert.ok(enUso !== undefined);

        // Cierre limpio (1000). Con un corte brusco (1006, o cualquier código fuera de 1000 y 3000–4999) `liberar()` hace `ws.close(eol)`,
        // undici lanza `InvalidAccessError` y eso es lo que ve el consumidor: comportamiento de siempre, que no se toca aquí (ver CHANGELOG).
        lados.at(-1)!.close(1000);
        await assert.rejects(lectura, (err: unknown) => err instanceof WSConnectionError && /connection dropped/.test(err.message));
        assert.equal(enUso.cortes.pendientes, 0, "la espera de la conexión caída se ha retirado");
    });

    it("el timeout global sigue siendo error definitivo (sin reconectar) y no deja esperas", async () => {
        frames = 0;
        const pool = nuevo({reconnect: true, requestTimeoutMs: 150});
        await pool.head("x", {});
        const t0 = Date.now();
        await assert.rejects(leerTodo(pool), /WebSocket request timeout \(150ms\) for method x/);
        assert.ok(Date.now() - t0 < 1500, "no reconectó ni reintentó");
        assert.equal(pendientes(pool), 0);
    });
});

describe("Cortes", () => {
    it("cortar() despierta con la causa a las esperas registradas y las retira", async () => {
        const fuente = new Cortes();
        const espera = Cortes.esperar(new Deferred<number>().promise, [fuente]);
        assert.equal(fuente.pendientes, 1);
        fuente.cortar(new Error("corte"));
        await assert.rejects(espera, /corte/);
        assert.equal(fuente.pendientes, 0);
    });

    it("una fuente ya cortada hace fallar en el acto a quien empieza a esperar después, con la causa del primer corte", async () => {
        const fuente = new Cortes();
        fuente.cortar(new Error("primero"));
        fuente.cortar(new Error("segundo"));
        await assert.rejects(Cortes.esperar(new Deferred<number>().promise, [fuente]), /primero/);
        assert.equal(fuente.pendientes, 0);
    });

    it("si la promesa se resuelve antes, devuelve su valor y se retira de todas las fuentes", async () => {
        const a = new Cortes();
        const b = new Cortes();
        const deferred = new Deferred<number>();
        const espera = Cortes.esperar(deferred.promise, [a, b]);
        assert.deepEqual([a.pendientes, b.pendientes], [1, 1]);
        deferred.resolve(7);
        assert.equal(await espera, 7);
        assert.deepEqual([a.pendientes, b.pendientes], [0, 0]);
        a.cortar(new Error("tarde"));
    });

    it("si la promesa rechaza, el rechazo se propaga y se retira la espera", async () => {
        const fuente = new Cortes();
        await assert.rejects(Cortes.esperar(Promise.reject(new Error("boom")), [fuente]), /boom/);
        assert.equal(fuente.pendientes, 0);
    });

    it("al cortar una fuente, la espera se retira también de las demás", async () => {
        const a = new Cortes();
        const b = new Cortes();
        const espera = Cortes.esperar(new Deferred<number>().promise, [a, b]);
        a.cortar(new Error("de a"));
        await assert.rejects(espera, /de a/);
        assert.deepEqual([a.pendientes, b.pendientes], [0, 0]);
    });

    it("con varias fuentes cortadas gana la primera de la lista, y la promesa rechazada después no queda sin manejar", async () => {
        const a = new Cortes();
        const b = new Cortes();
        b.cortar(new Error("de b"));
        a.cortar(new Error("de a"));
        const tardia = new Deferred<number>();
        const espera = Cortes.esperar(tardia.promise, [a, b]);
        await assert.rejects(espera, /de a/);
        tardia.reject(new Error("tarde"));
        await new Promise<void>(resolve => setImmediate(resolve));
    });
});
