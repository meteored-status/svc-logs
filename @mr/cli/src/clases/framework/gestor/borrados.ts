/**
 * Editor: Bixus
 * Fecha: Tue, 24 Nov 2026 15:56:45 GMT
 * Hash: f45aeb83ce036d1bfcba0957cd8d14bf
 * Versión: 2026.11.24+2-bixus
 * Anterior: 2026.11.24+1-bixus
 * Proyecto: https://github.com/meteored-status/svc-status.git
 */

import {checkbox, confirm, select, Separator} from "@inquirer/prompts";
import {emitKeypressEvents} from "node:readline";
import {styleText} from "node:util";

import {Colors} from "@mr/core-cli/colors";

import {Log} from "../../log";
import {agruparPorDirectorio, EEstadoLocal, expandirSeleccion, expuestasAlUpdate, type TBorrados} from "../../paquete/borrados";
import type {IBorradosRemotos} from "../../paquete/storage";
import {Paquete} from "../../paquete";
import {alturaPagina} from "./pagina";

/** Etiqueta de cada estado local en la lista. */
const ETIQUETA_LOCAL: Record<EEstadoLocal, string> = {
    [EEstadoLocal.Ausente]: "",
    [EEstadoLocal.Publicado]: Colors.colorize([Colors.FgYellow], " [en disco: resto]"),
    [EEstadoLocal.Distinto]: Colors.colorize([Colors.FgMagenta], " [en disco: otro contenido]"),
};

/**
 * Escribe una línea de la gestión de borrados.
 *
 * @param texto - Texto.
 */
function info(texto: string): void {
    Log.info({type: Log.label_base, label: "borrados"}, texto);
}

/**
 * Alto de la lista de un prompt para que quepa en la consola actual (ver `alturaPagina`).
 *
 * @param mensaje - Mensaje del prompt.
 * @param maximo  - Alto en una consola de sobra.
 * @returns El alto de página.
 */
function pagina(mensaje: string, maximo: number): number {
    return alturaPagina({filas: process.stdout.rows, columnas: process.stdout.columns, mensaje, maximo});
}

/** Lo que devuelve {@link conEscape} si se ha pulsado Esc o ←. */
const VOLVER = Symbol("volver");

/**
 * Contexto de inquirer para un prompt que se abandona con Esc o ←: la señal que lo cancela y que se borre de pantalla al
 * terminar (si no, una lista cancelada se queda pintada debajo de la siguiente).
 *
 * @property signal            - Señal que cancela el prompt.
 * @property clearPromptOnDone - Borrar el prompt al terminar.
 */
interface IContextoEscape {
    signal: AbortSignal;
    clearPromptOnDone: boolean;
}

/**
 * Lanza un prompt de inquirer que se puede abandonar con Esc o ←, como las demás pantallas interactivas de mrpack
 * (`tabla.ts`, `config/menu.ts`). Inquirer no trae ninguna de las dos para `select` ni `checkbox`.
 *
 * @param prompt - Lanza el prompt con el contexto que se le pasa.
 * @returns Lo que devuelve el prompt, o {@link VOLVER} si se ha pulsado Esc o ←.
 */
async function conEscape<T>(prompt: (contexto: IContextoEscape) => Promise<T>): Promise<T | typeof VOLVER> {
    const controlador = new AbortController();
    const tecla = (_: string, key: {name?: string} | undefined): void => {
        if (key?.name === "escape" || key?.name === "left") {
            controlador.abort();
        }
    };
    // Inquirer lee el teclado con un readline sobre stdin, que ya emite `keypress`; esto solo lo asegura.
    emitKeypressEvents(process.stdin);
    process.stdin.on("keypress", tecla);
    try {
        return await prompt({signal: controlador.signal, clearPromptOnDone: true});
    } catch (err) {
        if (controlador.signal.aborted) {
            return VOLVER;
        }
        throw err;
    } finally {
        process.stdin.off("keypress", tecla);
    }
}

/**
 * Tema de inquirer que añade Esc / ← a la línea de ayuda de teclas, con el mismo formato que las de inquirer.
 *
 * @param accion - Lo que hacen Esc y ← en ese prompt.
 * @returns El tema.
 */
function temaEscape(accion: string): {style: {keysHelpTip: (keys: [string, string][]) => string}} {
    return {
        style: {
            keysHelpTip: (keys: [string, string][]): string => [...keys, ["esc/←", accion]]
                .map(([key, texto]) => `${styleText("bold", key)} ${styleText("dim", texto)}`)
                .join(styleText("dim", " • ")),
        },
    };
}

/**
 * `yarn mrpack framework --borrados`: gestiona la lista de rutas que un framework ya ha borrado
 * (`borrados.json`, ver `paquete/borrados.ts`). Se elige el framework y se marcan rutas o directorios.
 * Primero, para las que no están en disco, ofrece escribir en local su último contenido publicado (del
 * ZIP de la versión anterior a la que las borró): solo toca el disco. Después pregunta si sacarlas de la
 * lista en el bucket, que lo ven todos los monorepos (los envíos podrán volver a subirlas y el update
 * dejará de borrarlas); si no, se pueden enviar con `--resucitar`, que también las saca al enviarse. Si
 * alguna queda en disco con el contenido publicado (recuperada o un resto), sacarlas es la opción por
 * defecto: si no, el siguiente update, también el de `devel`, la borraría antes del envío.
 * La escritura falla si un envío ha cambiado la lista desde que se leyó.
 *
 * @param basedir - Raíz absoluta del monorepo.
 * @returns `true` si se ha cambiado la lista.
 */
export async function gestionarBorrados(basedir: string): Promise<boolean> {
    info(Colors.colorize([Colors.FgCyan, Colors.Bright], "Cargando las listas de borrados..."));
    const paquetes = (await Paquete.loadAll(basedir)).filter(p => p.esSubible);
    const listas = await Promise.all(paquetes.map(async (p) => {
        try {
            return await p.leerBorrados();
        } catch (err) {
            info(Colors.colorize([Colors.FgRed], `${p.nombre}: no se ha podido leer borrados.json (${err instanceof Error ? err.message : String(err)})`));
            return undefined;
        }
    }));
    const disponibles = paquetes
        .map((paquete, i) => ({paquete, leida: listas[i]}))
        .filter((d): d is {paquete: Paquete; leida: IBorradosRemotos} => d.leida !== undefined)
        .map(({paquete, leida}) => ({paquete, leida, lista: leida.borrados}));
    if (disponibles.length === 0) {
        info(Colors.colorize([Colors.FgRed], "No se ha podido leer la lista de ningún framework"));
        return false;
    }
    if (disponibles.every(({lista}) => Object.keys(lista).length === 0)) {
        info(Colors.colorize([Colors.FgYellow], "Ningún framework tiene rutas borradas en su lista"));
        return false;
    }

    // Esc o ← en la lista de rutas vuelve a la de frameworks (con el último elegido marcado); en la de frameworks, sale.
    let ultimo: number | undefined;
    let elegido: {paquete: Paquete; leida: IBorradosRemotos; lista: TBorrados; estados: Record<string, EEstadoLocal>; rutas: string[]} | undefined;
    while (elegido === undefined) {
        const indice = await conEscape(contexto => select({
            message: "Framework",
            choices: disponibles.map(({paquete, lista}, i) => {
                const n = Object.keys(lista).length;
                return {name: `${paquete.nombre} (${n} ruta${n === 1 ? "" : "s"} borrada${n === 1 ? "" : "s"})`, value: i, disabled: n === 0 ? "sin rutas borradas" : false};
            }),
            default: ultimo,
            pageSize: pagina("Framework", 20),
            theme: temaEscape("salir"),
        }, contexto));
        if (indice === VOLVER) {
            info("Sin cambios: la lista se queda como está");
            return false;
        }
        ultimo = indice;
        const {paquete, leida, lista} = disponibles[indice];

        const estados = await paquete.estadoBorrados(lista);
        const opciones: (Separator | {name: string; value: string})[] = [];
        for (const {dir, rutas} of agruparPorDirectorio(Object.keys(lista))) {
            opciones.push(new Separator(Colors.colorize([Colors.FgCyan], dir.length > 0 ? `${dir}/` : "(raíz)")));
            // Cuenta también lo de los subdirectorios: es lo que se lleva la opción (ver `expandirSeleccion`).
            const total = dir.length > 0 ? expandirSeleccion(lista, [`${dir}/`]).length : 0;
            if (total > 1) {
                opciones.push({name: `  todo ${dir}/ (${total}, con subdirectorios)`, value: `${dir}/`});
            }
            for (const ruta of rutas) {
                const nombre = dir.length > 0 ? ruta.slice(dir.length + 1) : ruta;
                opciones.push({name: `  ${nombre} ${Colors.colorize([Colors.FgWhite, Colors.Dim], `— borrado en ${lista[ruta].version}`)}${ETIQUETA_LOCAL[estados[ruta]]}`, value: ruta});
            }
        }
        // Sin "(espacio para marcar…)": ya lo dice la ayuda de teclas de debajo, y alargarlo resta filas a la lista.
        const mensaje = `Rutas de ${paquete.nombre} que salen de la lista`;
        const seleccion = await conEscape(contexto => checkbox({
            message: mensaje,
            choices: opciones,
            pageSize: pagina(mensaje, 25),
            loop: false,
            theme: temaEscape("volver"),
        }, contexto));
        if (seleccion === VOLVER) {
            continue;
        }
        const rutas = expandirSeleccion(lista, seleccion);
        if (rutas.length === 0) {
            info("Nada marcado: la lista se queda como está");
            return false;
        }
        elegido = {paquete, leida, lista, estados, rutas};
    }
    const {paquete, leida, lista, estados, rutas} = elegido;

    console.log("");
    info(`Elegidas en ${paquete.nombre} (${rutas.length}):`);
    for (const ruta of rutas) {
        console.log(`    ${ruta}${ETIQUETA_LOCAL[estados[ruta]]}`);
    }
    console.log("");

    // Primero lo que solo toca el disco: recuperar en local no cambia nada para nadie más, y saca el
    // contenido mientras las rutas siguen en la lista (sin ella no se sabría qué versión las borró).
    const ausentes = rutas.filter(r => estados[r] === EEstadoLocal.Ausente);
    const recuperados: string[] = [];
    if (ausentes.length > 0 && await confirm({
        message: `${ausentes.length} no está${ausentes.length === 1 ? "" : "n"} en disco. ¿Escribir en local su último contenido publicado (del ZIP anterior al borrado)?`,
        default: true,
    })) {
        try {
            const resultado = await paquete.recuperarPublicado(ausentes, lista);
            recuperados.push(...resultado.recuperados);
            for (const ruta of resultado.recuperados) {
                info(`${Colors.colorize([Colors.FgGreen], "recuperado")} ${ruta}`);
            }
            for (const ruta of resultado.sinContenido) {
                info(`${Colors.colorize([Colors.FgYellow], "sin contenido")} ${ruta} — no está en las versiones anteriores al borrado que quedan en el bucket`);
            }
        } catch (err) {
            info(Colors.colorize([Colors.FgRed], `No se ha podido recuperar: ${err instanceof Error ? err.message : String(err)}. La lista no se ha tocado.`));
            return false;
        }
    }

    // Lo que queda en disco con el contenido que se publicó (recuperado ahora, o un resto que ya estaba) es
    // justo lo que el update borra mientras siga en la lista: el siguiente update, también el que lanza
    // `devel` solo, se lo llevaría antes de enviarlo. Para esas, sacarlas de la lista es lo que hay que hacer.
    const expuestas = expuestasAlUpdate(rutas, estados, recuperados);
    const sacar = await confirm({
        message: expuestas.length > 0
            ? `${expuestas.length} de ellas está${expuestas.length === 1 ? "" : "n"} en disco con el contenido que se publicó: mientras sigan en la lista, el próximo update (también el de devel) las borrará como restos. ¿Sacarlas de la lista en el bucket? Lo ven todos los monorepos: los envíos podrán volver a subirlas y el update dejará de borrarlas.`
            : "¿Sacarlas también de la lista en el bucket? Lo ven todos los monorepos: los envíos podrán volver a subirlas y el update dejará de borrarlas. (Si no, se pueden enviar igual con --resucitar, y salen de la lista al enviarse.)",
        default: expuestas.length > 0,
    });
    if (!sacar) {
        if (expuestas.length > 0) {
            info(Colors.colorize([Colors.FgYellow], `La lista se queda como está, así que el próximo update (también el de devel) borrará: ${expuestas.join(", ")}. Envíalas antes, sin pasar por un update:`));
        } else {
            info("La lista se queda como está. Para enviarlas:");
        }
        info(`${Colors.colorize([Colors.FgBlue], `yarn mrpack framework -s --resucitar=${paquete.nombre}:<ruta>`)} (o <directorio>/)`);
        return false;
    }
    try {
        await paquete.resucitarBorrados(rutas, leida);
    } catch (err) {
        info(Colors.colorize([Colors.FgRed], `No se ha guardado: ${err instanceof Error ? err.message : String(err)}`));
        return false;
    }
    info(Colors.colorize([Colors.FgGreen], `${rutas.length} ruta${rutas.length === 1 ? "" : "s"} fuera de la lista de ${paquete.nombre}`));
    info(`Para que vuelvan al paquete, envíalo: ${Colors.colorize([Colors.FgBlue], "yarn mrpack framework -s")}`);
    return true;
}
