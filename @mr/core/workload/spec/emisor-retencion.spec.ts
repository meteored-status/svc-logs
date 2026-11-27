/**
 * Editor: Bixus
 * Fecha: Thu, 26 Nov 2026 11:31:04 GMT
 * Hash: dba295b059adecc797784057ff35e53a
 * Versión: 2026.11.26+1-bixus
 * Proyecto: https://github.com/meteored-status/svc-status.git
 */

/**
 * Pruebas de que el emisor no retiene memoria ciclo a ciclo (ver `Heartbeat.carrera`).
 */

import "./stubs/instalar";

import {describe, it} from "node:test";
import assert from "node:assert/strict";
import v8 from "node:v8";
import vm from "node:vm";

import {EEntorno} from "@mr/core-log/interface";

import {Deferred} from "./stubs/promise";
import {Heartbeat, type IPoolHeartbeat} from "../heartbeat/emisor";
import type {TRespuestaPool} from "../heartbeat/despedida";
import type {ILecturaEstado} from "../heartbeat/estado";
import {Sonda} from "../heartbeat/sonda";

const CONTEXTO = {
    entorno: EEntorno.PRODUCCION, proyectoGcp: "p", cluster: "c", ubicacion: "u", zona: "z", namespace: "n", pod: "pod-1",
    servicio: "n/svc", producto: "", departamento: "", version: "1", revision: "r1", inicio: 1,
};

const CONFIRMADO: TRespuestaPool = {ok: true, data: {v: 1, resultado: "confirmado"}};

/** Un pool que no guarda nada de lo que se le manda: lo que crezca no puede ser de la prueba. */
class PoolMudo implements IPoolHeartbeat {
    public async get<T>(_metodo: string, _params?: T): Promise<TRespuestaPool> {
        return CONFIRMADO;
    }

    public async head<T>(_metodo: string, _params?: T): Promise<void> {
        // nada
    }

    public async vaciar(): Promise<void> {
        // nada
    }

    public destroy(): void {
        // nada
    }
}

/** Lo que tiene el emisor por dentro y la prueba necesita mirar. */
interface IInterno {
    cortes: Set<() => void>;
}

const turno = async (): Promise<void> => {
    await new Promise<void>((resolve) => setImmediate(resolve));
};

function montar(fuente: () => ILecturaEstado|Promise<ILecturaEstado>, contexto: Promise<typeof CONTEXTO> = Promise.resolve(CONTEXTO)) {
    const hb = new Heartbeat({
        contexto,
        pool: new PoolMudo(),
        abrirNuevo: () => new PoolMudo(),
        sonda: new Sonda(),
        fuente,
        metricas: () => ({rss: 1, loopP99: 0, loopMax: 0, uptime: 1}),
        intervaloMs: 1_000_000,
    });

    return hb;
}

function gc(): () => void {
    // `yarn test` ya pasa --expose-gc; el respaldo es para lanzar la prueba suelta con `node --test`.
    if (typeof globalThis.gc === "function") {
        return globalThis.gc;
    }
    v8.setFlagsFromString("--expose-gc");

    return vm.runInNewContext("gc") as () => void;
}

describe("Heartbeat: sin retención entre ciclos", () => {
    it("decenas de miles de ciclos no hacen crecer el heap", async () => {
        const recoger = gc();
        // Lo que retenía el patrón antiguo es la reacción de cada carrera sobre la interrupción, no la lectura: el tamaño de ésta no cambia la medida.
        const fuente = (): ILecturaEstado => ({estado: "listo", causaDrenado: null});
        const hb = montar(fuente);
        for (let i = 0; i < 200; i++) {
            hb.disparar();
            await turno();
        }
        recoger();
        const antes = process.memoryUsage().heapUsed;

        for (let i = 0; i < 30_000; i++) {
            hb.disparar();
            await turno();
        }
        recoger();
        const crecimiento = process.memoryUsage().heapUsed - antes;

        // El patrón antiguo retenía ~500 B por ciclo (~15 MB aquí); el arreglo, nada.
        assert.ok(crecimiento < 3 * 1024 * 1024, `el heap creció ${(crecimiento / 1024 / 1024).toFixed(1)} MB en 30000 ciclos`);
        await hb.despedir();
    });

    it("el conjunto de esperas queda vacío entre ciclos y tras despedir()", async () => {
        const hb = montar(() => ({estado: "listo", causaDrenado: null}));
        const interno = hb as unknown as IInterno;
        for (let i = 0; i < 10; i++) {
            hb.disparar();
            await turno();
        }
        assert.equal(interno.cortes.size, 0, "ningún ciclo deja una espera registrada");

        await hb.despedir();
        assert.equal(interno.cortes.size, 0);
    });

    // Lo observable (el `parado` lleva la última lectura y no sale nada después) ya lo cubre `emisor.spec.ts`; aquí, solo la espera.
    it("una lectura en curso al despedir() se interrumpe y retira su espera", async () => {
        const lenta = new Deferred<ILecturaEstado>();
        let llamadas = 0;
        const hb = montar(() => {
            llamadas++;

            return llamadas === 1 ? {estado: "listo", causaDrenado: null} : lenta.promise;
        });
        const interno = hb as unknown as IInterno;
        hb.disparar();
        await turno();
        hb.disparar();
        await turno();
        assert.equal(llamadas, 2);
        assert.equal(interno.cortes.size, 1, "la lectura en curso tiene su espera registrada");

        await hb.despedir();
        assert.equal(interno.cortes.size, 0, "al interrumpir se vacía el conjunto");
        lenta.resolve({estado: "no-listo", causaDrenado: null});
        await turno();
    });

    it("una espera que empieza ya interrumpida devuelve null sin registrarse", async () => {
        const hb = montar(() => ({estado: "listo", causaDrenado: null}));
        await hb.despedir();
        const carrera = (hb as unknown as {carrera: <T>(p: Promise<T>) => Promise<T|null>}).carrera.bind(hb);
        assert.equal(await carrera(new Deferred<number>().promise), null);
        assert.equal((hb as unknown as IInterno).cortes.size, 0);
    });

    it("si la promesa rechaza, el rechazo se propaga y se retira la espera", async () => {
        const hb = montar(() => ({estado: "listo", causaDrenado: null}));
        const carrera = (hb as unknown as {carrera: <T>(p: Promise<T>) => Promise<T|null>}).carrera.bind(hb);
        await assert.rejects(carrera(Promise.reject(new Error("boom"))), /boom/);
        assert.equal((hb as unknown as IInterno).cortes.size, 0);
    });
});
