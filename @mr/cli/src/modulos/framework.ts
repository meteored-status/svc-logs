/**
 * Editor: Bixus
 * Fecha: Tue, 24 Nov 2026 15:40:16 GMT
 * Hash: ab6449e68316135eb2ef94d137fb694b
 * Versión: 2026.11.24+1-bixus
 * Anterior: 2026.9.23+2-bixus
 * Proyecto: https://github.com/meteored-status/svc-status.git
 */

import {type IModulo, type IModuloConfig, Modulo} from "@mr/core-cli/modulo";
import {Colors} from "@mr/core-cli/colors";

import {actualizarTodo, enviarTodo, gestionar, gestionarBorrados, resetearTodo} from "../clases/framework";
import {Paquete} from "../clases/paquete";

export interface IFrameworkConfig extends IModuloConfig {
    options: IModuloConfig["options"] & {
        update: { type: "boolean"; short: "u"; default: false };
        reset:  { type: "boolean"; short: "r"; default: false };
        send:   { type: "boolean"; short: "s"; default: false };
        yes:    { type: "boolean"; short: "y"; default: false };
        borrados: { type: "boolean"; short: "b"; default: false };
        resucitar: { type: "string"; multiple: true };
    };
}

export interface IFramework extends IModulo {
    update: boolean;
    reset:  boolean;
    send:   boolean;
    yes:    boolean;
    borrados: boolean;
    resucitar?: string[];
}

/**
 * Módulo CLI `mrpack framework`: gestión interactiva de frameworks (actualizar, resetear, enviar).
 */
export class ModuloFramework<T extends IFrameworkConfig> extends Modulo<T> {
    /* STATIC */
    protected static override OPTIONS: IFrameworkConfig = {
        ...Modulo.OPTIONS,
        options: {
            ...Modulo.OPTIONS.options,
            update: { type: "boolean", short: "u", default: false },
            reset:  { type: "boolean", short: "r", default: false },
            send:   { type: "boolean", short: "s", default: false },
            yes:    { type: "boolean", short: "y", default: false },
            borrados: { type: "boolean", short: "b", default: false },
            resucitar: { type: "string", multiple: true },
        },
        strict: true,
    };

    public static override run(): void {
        super.run(new this(this.OPTIONS));
    }

    /* INSTANCE */
    protected constructor(config: T) {
        super(config);
    }

    /**
     * Delega en la operación de framework indicada (`update`, `reset`, `send`) o abre el gestor interactivo.
     *
     * @param config - Opciones del módulo (`help`, `update`, `reset`, `send`, `borrados`, `yes`, `resucitar`).
     */
    protected async parseParams(config: IFramework): Promise<void> {
        Paquete.setResucitar(config.resucitar ?? []);
        if ([config.update, config.reset, config.send, config.borrados].filter(Boolean).length > 1) {
            console.log(Colors.colorize([Colors.FgRed], "-u, -r, -s y -b no se combinan: elige una"));
            process.exitCode = 1;
            return;
        }
        if (config.help) {
            this.mostrarAyuda();
        } else if (config.update) {
            await actualizarTodo(this.root, {forzar: config.yes, reiniciar: false});
        } else if (config.reset) {
            await resetearTodo(this.root, {forzar: config.yes, reiniciar: false});
        } else if (config.send) {
            await enviarTodo(this.root, {forzar: config.yes, reiniciar: false});
        } else if (config.borrados) {
            await gestionarBorrados(this.root);
        } else {
            await gestionar(this.root, {reiniciar: false});
        }
    }

    protected mostrarAyuda(): void {
        console.log(`${Colors.colorize([Colors.FgCyan, Colors.Bright], "Descripción")}: Gestión interactiva de frameworks`);
        console.log(`${Colors.colorize([Colors.FgCyan, Colors.Bright], "Uso")}:         ${Colors.colorize([Colors.FgBlue], "yarn mrpack")} ${Colors.colorize([Colors.FgGreen], "framework")} ${Colors.colorize([Colors.FgYellow], "[opciones]")}`);
        console.log("");
        console.log("Sin opciones abre el gestor interactivo con la tabla completa de paquetes.");
        console.log("");
        console.log(`  ${Colors.colorize([Colors.FgYellow], "-u")}, ${Colors.colorize([Colors.FgYellow], "--update")}   Muestra tabla de paquetes con update disponible (preseleccionados) para elegir cuáles actualizar`);
        console.log(`  ${Colors.colorize([Colors.FgYellow], "-r")}, ${Colors.colorize([Colors.FgYellow], "--reset")}    Muestra tabla de paquetes instalados (preseleccionados) para elegir cuáles resetear`);
        console.log(`  ${Colors.colorize([Colors.FgYellow], "-s")}, ${Colors.colorize([Colors.FgYellow], "--send")}     Muestra tabla de paquetes con cambios locales (preseleccionados) para elegir cuáles enviar`);
        console.log(`  ${Colors.colorize([Colors.FgYellow], "-y")}, ${Colors.colorize([Colors.FgYellow], "--yes")}      Junto con -u/-r/-s, omite la tabla y aplica la acción sobre todos los paquetes sin interacción`);
        console.log(`  ${Colors.colorize([Colors.FgYellow], "-b")}, ${Colors.colorize([Colors.FgYellow], "--borrados")} Gestiona la lista de rutas borradas de un framework: sacar rutas para resucitarlas y recuperar su último contenido publicado`);
        console.log(`      ${Colors.colorize([Colors.FgYellow], "--resucitar")}=<paquete>:<ruta>  Deja enviar un fichero que el paquete ya había borrado (uno por opción; p. ej. @mr/cli:manifest/index.md)`);
        console.log(`  ${Colors.colorize([Colors.FgYellow], "-h")}, ${Colors.colorize([Colors.FgYellow], "--help")}     Muestra esta ayuda`);
        console.log("");
    }
}
