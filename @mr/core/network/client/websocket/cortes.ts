/**
 * Editor: Bixus
 * Fecha: Thu, 26 Nov 2026 11:31:04 GMT
 * Hash: d060c00ca63242e1793d875f4aedbcc8
 * Versión: 2026.11.26+1-bixus
 * Proyecto: https://github.com/meteored-status/svc-status.git
 */

import {Deferred} from "services-comun/modules/utiles/promise";

/**
 * Fuente de cortes: algo que puede fallar en cualquier momento (una conexión que se cae, el timeout de una petición) y
 * debe despertar a quien lo esté esperando.
 *
 * Sustituye a `Promise.race([espera, promesaDeVidaLarga])` en lo que se repite (una vez por frame): esa carrera registra una
 * reacción en `promesaDeVidaLarga` por cada vuelta, y V8 la conserva (con lo que retiene) hasta que esa promesa se asienta, que
 * para una conexión del pool son hasta 540 s, o sin límite si el servidor no la recicla. Aquí cada espera registra su corte y
 * lo retira cuando acaba ({@link Cortes.esperar}), así que el conjunto vuelve a estar vacío entre esperas.
 *
 * Mantiene la semántica de una promesa rechazada: tras el primer {@link cortar} la causa queda fijada, y quien empiece a esperar
 * después falla en el acto con ella (una conexión ya caída no puede dejar a nadie colgado). Los cortes posteriores se ignoran.
 */
export class Cortes {
    /* STATIC */

    /**
     * Espera a `promesa` o al primer corte de cualquiera de las `fuentes`, lo que ocurra antes: si gana un corte, rechaza con su causa.
     * Si alguna fuente ya estaba cortada, rechaza en el acto. Si `promesa` rechaza, el rechazo se propaga. En todos los casos el
     * corte se retira de todas las fuentes al acabar.
     *
     * @param promesa - Lo que se espera.
     * @param fuentes - Fuentes de corte a vigilar, por orden de prioridad si más de una estaba ya cortada.
     * @returns El valor de `promesa`.
     */
    public static esperar<T>(promesa: Promise<T>, fuentes: Cortes[]): Promise<T> {
        for (const fuente of fuentes) {
            if (fuente.causa !== undefined) {
                // Sin esto, un rechazo posterior de `promesa` sería una promesa rechazada sin manejar.
                promesa.catch(() => undefined);

                return Promise.reject(fuente.causa);
            }
        }
        const deferred = new Deferred<T>();
        const retirar = (): void => {
            for (const fuente of fuentes) {
                fuente.registrados.delete(corte);
            }
        };
        // Al cortar una fuente, el corte también se retira de las demás: si no, se quedaría en ellas hasta que se asentara `promesa`.
        const corte = (causa: Error): void => {
            retirar();
            deferred.reject(causa);
        };
        for (const fuente of fuentes) {
            fuente.registrados.add(corte);
        }
        promesa.then((valor) => {
            retirar();
            deferred.resolve(valor);
        }, (err: unknown) => {
            retirar();
            deferred.reject(err);
        });

        return deferred.promise;
    }

    /* INSTANCE */

    private readonly registrados: Set<(causa: Error) => void>;
    private causa: Error | undefined;

    /**
     * Número de esperas registradas ahora mismo (solo para diagnóstico y pruebas).
     */
    public get pendientes(): number {
        return this.registrados.size;
    }

    public constructor() {
        this.registrados = new Set();
        this.causa = undefined;
    }

    /**
     * Corta la fuente: despierta con `causa` a todas las esperas registradas y hace que las siguientes fallen en el acto.
     * Solo cuenta el primer corte.
     *
     * @param causa - Error con el que fallan las esperas.
     */
    public cortar(causa: Error): void {
        if (this.causa !== undefined) {
            return;
        }
        this.causa = causa;
        const registrados = [...this.registrados];
        this.registrados.clear();
        for (const corte of registrados) {
            corte(causa);
        }
    }
}
