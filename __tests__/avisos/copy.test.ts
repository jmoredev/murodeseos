import { describe, expect, it } from 'vitest';
import { AVISOS_COPY, avisosCountLabel, summaryLine } from '@/lib/avisos/copy';

/**
 * Las palabras de la pantalla de Avisos (09 · T8a · S4, S20, S21).
 *
 * Lo que se ancla aquí son **literales del artboard** y las dos únicas frases que el dueño cambió:
 *
 * - la cabecera cuenta con las dos cuentas exactas: «2 sin leer · de 7 en total» y, sin nada
 *   pendiente, «Nada sin leer» (09 · P1 y P3);
 * - el botón de marcar todo, el vacío y la entrada a los ajustes por grupo;
 * - el pie, que en el artboard dice «Solo se guardan los últimos 20 avisos.» y por decisión del
 *   propietario (S20) dice «Se muestran los últimos 20 avisos.».
 */

describe('la cabecera cuenta los avisos (09 · P1)', () => {
    it('con algo sin leer, dice las dos cuentas: «2 sin leer · de 7 en total»', () => {
        expect(summaryLine(2, 7)).toBe('2 sin leer · de 7 en total');
    });

    it('con uno sin leer, no pluraliza: «1 sin leer · de 7 en total»', () => {
        expect(summaryLine(1, 7)).toBe('1 sin leer · de 7 en total');
    });

    it('sin nada sin leer, dice «Nada sin leer» (09 · P3)', () => {
        expect(summaryLine(0, 7)).toBe('Nada sin leer');
    });

    it('sin avisos tampoco inventa una cuenta: «Nada sin leer»', () => {
        expect(summaryLine(0, 0)).toBe('Nada sin leer');
    });

    it('la cuenta puede ser mayor que la lista cargada: no se recorta al límite de 20', () => {
        expect(summaryLine(3, 128)).toBe('3 sin leer · de 128 en total');
    });
});

describe('la cuenta de cada día (09 · P1/P2)', () => {
    it('«3 avisos» y «1 aviso»', () => {
        expect(avisosCountLabel(3)).toBe('3 avisos');
        expect(avisosCountLabel(1)).toBe('1 aviso');
        expect(avisosCountLabel(0)).toBe('0 avisos');
    });
});

describe('las palabras fijas', () => {
    it('el título y la acción de la cabecera', () => {
        expect(AVISOS_COPY.title).toBe('Avisos');
        expect(AVISOS_COPY.markAll).toBe('Marcar todo como leído');
    });

    it('la entrada a «Avisos por grupo» (09 · P1)', () => {
        expect(AVISOS_COPY.settingsEntryTitle).toBe('Avisos por grupo');
        expect(AVISOS_COPY.settingsEntrySubtitle).toBe('Elige qué te avisamos de cada grupo');
    });

    it('la nota de la tarjeta de escritorio (09 · D1)', () => {
        expect(AVISOS_COPY.desktopSettingsNote).toBe('Lo que cambies aquí solo te afecta a ti.');
    });

    it('«Sin leer» se dice en palabras, nunca solo con color (09 · nota 4)', () => {
        expect(AVISOS_COPY.unreadWord).toBe('Sin leer');
    });

    it('el pie es el del propietario (S20), no el del artboard', () => {
        expect(AVISOS_COPY.footer).toBe('Se muestran los últimos 20 avisos.');
    });

    it('el vacío de P3 explica qué llegará y ofrece sus dos salidas', () => {
        expect(AVISOS_COPY.emptyTitle).toBe('Todavía no hay avisos');
        expect(AVISOS_COPY.emptyBody).toBe(
            'Aquí verás cuando alguien añada un deseo, cuando reserven uno y cuando se acerque un cumpleaños. De momento no ha pasado nada.',
        );
        expect(AVISOS_COPY.emptyPrimaryAction).toBe('Ver mis grupos');
        expect(AVISOS_COPY.emptySecondaryAction).toBe('Ajustes de avisos');
    });

    it('la carga y el error reusan las palabras de T6a', () => {
        expect(AVISOS_COPY.loading).toBe('Cargando avisos');
        expect(AVISOS_COPY.loadFailed).toBe('No se han podido cargar los avisos. Inténtalo de nuevo.');
        expect(AVISOS_COPY.retry).toBe('Reintentar');
    });

    it('la fila de deseo eliminado dice que no hace falta comprarlo (09 · P2)', () => {
        expect(AVISOS_COPY.deletedReassurance).toBe('No hace falta que la compres');
    });

    it('el deseo que ya tiene su dueño tiene su propia frase, con el mismo texto (R2-002)', () => {
        // Propia y no la del eliminado: cada fila decide la suya (`lib/avisos/rows.ts`), así que
        // cambiar la de una no cambia la otra aunque hoy digan lo mismo.
        expect(AVISOS_COPY.receivedReassurance).toBe('No hace falta que la compres');
    });
});

describe('las rutas del vacío y de la entrada a los ajustes (S21)', () => {
    it('«Ver mis grupos» sigue usando el `?tab=groups` de siempre (S7)', () => {
        expect(AVISOS_COPY.groupsTabHref).toBe('/?tab=groups');
    });

    it('«Ajustes de avisos» y la entrada llevan a la ruta nueva de T8b', () => {
        expect(AVISOS_COPY.groupSettingsHref).toBe('/avisos/grupos');
    });
});
