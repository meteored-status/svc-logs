/**
 * Editor: Bixus
 * Fecha: Tue, 24 Nov 2026 15:56:45 GMT
 * Hash: 01d23d39b3816f3b0ab875d8c07fbc14
 * Versión: 2026.11.24+2-bixus
 * Proyecto: https://github.com/meteored-status/svc-status.git
 */

/**
 * Datos para calcular el alto de la lista de un prompt.
 *
 * @property filas    - Filas de la consola (`process.stdout.rows`); `undefined` si no es una TTY.
 * @property columnas - Columnas de la consola (`process.stdout.columns`); 80 si no se saben.
 * @property mensaje  - Mensaje del prompt, que va encima de la lista y puede ocupar varias líneas.
 * @property maximo   - Alto que tendría la lista en una consola de sobra.
 */
export interface IAlturaPagina {
    filas?: number;
    columnas?: number;
    mensaje: string;
    maximo: number;
}

/**
 * Lo que mide la línea de ayuda de teclas que inquirer pinta debajo de la lista (`↑↓ navigate • space select • a all •
 * i invert • ⏎ submit`, más ` • esc/← volver` en `framework --borrados`).
 */
const AYUDA = 72;

/** Alto mínimo: con menos no se puede navegar, y la consola tendría que crecer de todos modos. */
const MINIMO = 3;

/**
 * Líneas que ocupa un texto en una consola de `columnas` de ancho, sin contar los códigos de color.
 *
 * @param texto    - Texto.
 * @param columnas - Ancho de la consola.
 * @returns Las líneas.
 */
function lineas(texto: string, columnas: number): number {
    const visible = texto.replace(/\x1b\[[0-9;]*m/g, "");
    return Math.max(1, Math.ceil(visible.length / columnas));
}

/**
 * Alto de página (`pageSize`) para la lista de un `select`/`checkbox` de inquirer que quepa en la consola. Si el
 * prompt entero (mensaje, lista y ayuda) es más alto que la consola, el terminal hace scroll e inquirer ya no puede
 * subir hasta su primera línea para repintar: la lista se descoloca en cada tecla y no se ve nada.
 *
 * @param config - Consola, mensaje y alto máximo.
 * @returns El alto de página: el máximo si cabe, y nunca menos de 3.
 */
export function alturaPagina({filas, columnas = 80, mensaje, maximo}: IAlturaPagina): number {
    if (filas === undefined || filas <= 0) {
        return maximo;
    }
    const ancho = Math.max(1, columnas);
    // "? " delante del mensaje, la línea de ayuda y una para el error o la descripción que inquirer pinta debajo.
    const reservadas = lineas(`? ${mensaje}`, ancho) + lineas("x".repeat(AYUDA), ancho) + 1;
    return Math.max(MINIMO, Math.min(maximo, filas - reservadas));
}
