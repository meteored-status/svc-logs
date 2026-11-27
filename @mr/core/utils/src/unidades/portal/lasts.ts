/**
 * Editor: Bixus
 * Fecha: Mon, 23 Nov 2026 12:54:16 GMT
 * Hash: 771f973fe22d1799ffaa083ba2f3820c
 * Versión: 2026.11.23+1-bixus
 * Proyecto: https://github.com/alpred/tiempo-web-javascript.git
 */

/**
 * Configuración de las últimas localidades (`last`) de un portal.
 *
 * @property ids - Ids de las localidades que se muestran cuando el usuario no tiene ninguna guardada.
 * @property maxLast - Máximo de últimas localidades que se guardan y se muestran. Por defecto, `CONFIGURACION_DEFAULT.maxLast`.
 */
export interface IConfiguracion {
    ids: number[];
    maxLast?: number;
}

/**
 * La configuración de las últimas localidades de un portal, con su identificador.
 *
 * @template TId - Tipo del identificador del portal.
 * @property id - Portal al que pertenece.
 */
export interface IConfiguracionPortal<TId extends string> extends IConfiguracion {
    id: TId;
}

/**
 * Lo que tienen en común todos los portales: cada uno solo indica sus `ids`.
 */
export const CONFIGURACION_DEFAULT = {
    maxLast: 4,
};

/**
 * Configuración de las últimas localidades de un portal: `ids` es obligatorio y `maxLast` toma {@link CONFIGURACION_DEFAULT} si no se indica.
 *
 * @template TId - Tipo del identificador del portal.
 */
export class LastsPortal<TId extends string> implements IConfiguracion {
    /* INSTANCE */

    public readonly id: TId;
    public readonly ids: number[];
    public readonly maxLast: number;

    public constructor({id, ids, maxLast = CONFIGURACION_DEFAULT.maxLast}: IConfiguracionPortal<TId>) {
        this.id = id;
        this.ids = ids;
        this.maxLast = maxLast;
    }
}
