import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import type { Dirent } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Guardián del «chrome de control» (Unidad U6 de ui-polish).
 *
 * Los controles de la interfaz (tab bar, cerrar/back, confirmar/cancelar,
 * compartir/editar/menú, placeholders de imagen) llevaban una mezcla de emoji
 * (🎁 👥 👤) y glifos de texto (✓ ✕ ⋮ ✎ ↗ ←): cada uno tenía su propia fuente,
 * su propio peso y su propio tipo de paleta. Esta unidad los reemplaza por un
 * ÚNICO set de iconos — Feather, vía `@expo/vector-icons` — a través de UN
 * envoltorio compartido, `components/ui/AppIcon.tsx`.
 *
 * Mismo patrón que `contrast-floor.test.ts` y `typography-floor.test.ts`:
 * barrido de fuentes con guardia de no-vacuidad y cero glifos de texto suelto;
 * el régimen de comentarios es el de la casa en los test-guardianes (ver
 * `contrast-floor.test.ts` y `typography-floor.test.ts`).
 */

/** Ficheros donde se ha retirado el chrome; si se añade otro sitio con icono, añádelo aquí. */
const CHROME_FILES = [
    'app/groups/[id]/index.tsx',
    'app/wishlist/[id]/index.tsx',
    'components/GroupCard.tsx',
    'components/GroupsTab.tsx',
    // T6a: las piezas nuevas de la pestaña «Personas» (07) también son chrome de control.
    'components/people/GroupRow.tsx',
    'components/people/PersonRow.tsx',
    'components/people/pieces.tsx',
    // T7b: la ficha de grupo (04) se reescribió sobre estas piezas y su chrome es el mismo.
    'components/groups/page/CelebrationList.tsx',
    'components/groups/page/GroupPageScreen.tsx',
    'components/groups/page/GroupPageSkeleton.tsx',
    'components/groups/page/GroupPageStates.tsx',
    'components/groups/page/InviteCard.tsx',
    'components/groups/page/ParticipantList.tsx',
    // T7d: la hoja «Opciones» del grupo (04 · P2) y las que abre son chrome de control: sus filas
    // llevan AppIcon y su ✕ es el mismo de la casa.
    'components/groups/options/GroupOptionsDialogs.tsx',
    'components/groups/options/GroupOptionsSheet.tsx',
    'components/groups/options/SheetFrame.tsx',
    // T7e: la hoja «Invita a alguien» es la misma forma (SheetFrame) y su chrome, el de la casa.
    'components/groups/invite/InviteSheet.tsx',
    // T10a: Inicio, su esqueleto y la hoja de elegir grupo para invitar.
    'components/groups/invite/InviteGroupPickerSheet.tsx',
    'components/inicio/InicioScreen.tsx',
    'components/inicio/InicioSkeleton.tsx',
    'components/ResponsiveLayout.tsx',
    'components/WishDetailModal.tsx',
    'components/WishListTab.tsx',
    'components/WishlistCard.tsx',
    'components/wishlist/WishDetailPerson.tsx',
    'components/wishlist/WishDetailPhoto.tsx',
    'components/wishlist/WishDetailStores.tsx',
    // T9b2: la tarjeta de Mi lista, la fila de Recibidos, el selector del formulario y su hoja
    // pintan el icono de categoría (`CategoryIcon`, familia MaterialCommunityIcons, S25).
    'components/wishlist/MyWishCard.tsx',
    'components/wishlist/ReceivedWishRow.tsx',
    'components/wishlist/WishForm.tsx',
    'components/wishlist/CategoryPicker.tsx',
    'components/wishlist/CategoryIcon.tsx',
    'components/ui/AppIcon.tsx',
];

/** Glifos prohibidos en el chrome: mezcla de emoji y de texto que el envoltorio sustituye. */
const GLIFOS_PROHIBIDOS = ['🎁', '👥', '👤', '✓', '✕', '⋮', '✎', '↗', '←'];

/**
 * El icono de grupo NO es chrome: es un dato (`groups.icon` de la base de
 * datos) que el usuario elige y que pinta el **modelo** de la ficha
 * (`lib/groups/group-page.ts`, con `🎁` como fallback del dato), no el chrome.
 *
 * Hasta T7b había aquí una excepción para `app/groups/[id]/index.tsx`, que era
 * quien pintaba ese emoji. La ficha nueva delega el dato en el modelo, así que
 * el fichero de la ruta ya no tiene ningún glifo y la exención se retira: el
 * conjunto queda vacío a propósito, y no se deja una entrada que ya no exime de
 * nada (el patrón de exenciones indexadas por línea se retiró en su día por
 * desplazar claves en cada edición).
 */
const EXCEPCIONES = new Set<string>([]);

/** Recolecta recursivamente los .ts/.tsx de un árbol usado para buscar importaciones prohibidas. */
function collectTsFiles(dir: string, out: string[] = []): string[] {
    let entries: Dirent[];
    try {
        entries = readdirSync(dir, { withFileTypes: true });
    } catch {
        return out;
    }
    for (const entry of entries as Dirent[]) {
        if (entry.name === 'node_modules') continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) collectTsFiles(full, out);
        else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) out.push(full);
    }
    return out;
}

/**
 * Glifos prohibidos presentes en texto de la interfaz (nodos de cadena y de
 * texto JSX del AST), con su línea.
 *
 * Se recorre el AST y no el texto crudo por una razón pagada: un comentario que
 * EXPLICA por qué se retiró el glifo no es chrome, y con un barrido de líneas el
 * guardián se ponía rojo por su propia documentación. Prohibirlo en la prosa
 * empujaría a escribir comentarios crípticos, así que la regla es «en código, no
 * en prosa» — y en el AST un comentario nunca es un nodo.
 */
function glyphOffenders(rel: string, source: string): string[] {
    const sourceFile = ts.createSourceFile(rel, source, ts.ScriptTarget.ESNext, true, ts.ScriptKind.TSX);
    const offenders: string[] = [];

    const inspect = (text: string, position: number) => {
        for (const glyph of GLIFOS_PROHIBIDOS) {
            const at = text.indexOf(glyph);
            if (at === -1) continue;
            const line = sourceFile.getLineAndCharacterOfPosition(position + at).line + 1;
            offenders.push(
                `${rel}:${line}: ${glyph} — usa <AppIcon> en su lugar (familia Feather vía @expo/vector-icons)`,
            );
        }
    };

    const visit = (node: ts.Node): void => {
        // El texto visible de JSX (`<Text>✓</Text>`) y cualquier cadena
        // (`'🎁'`, `data-x="🎁"`) son los dos únicos sitios donde un glifo llega
        // a la interfaz.
        if (ts.isJsxText(node) || ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
            inspect(node.getText(sourceFile), node.getStart(sourceFile));
        }
        ts.forEachChild(node, visit);
    };
    visit(sourceFile);

    return offenders;
}

const PAQUETE_ICONOS = '@expo/vector-icons';

/**
 * Las **dos** familias de iconos de la app y el único fichero que puede importar cada una.
 *
 * Hasta T9b había una sola: Feather, y sólo `components/ui/AppIcon.tsx` podía cargarla. La decisión
 * del propietario en S25 manda que el icono de **categoría** salga de MaterialCommunityIcons —Feather
 * no tiene siete de los doce dibujos de `sistema-nuevo.md` §9.1—, así que la excepción se escribe
 * aquí: **un fichero y una subruta**. El índice `@expo/vector-icons` (que arrastra todos los sets) y
 * cualquier otra familia siguen prohibidos, y dentro de su fichero cada familia es la única que se
 * puede usar.
 */
const FAMILIAS_PERMITIDAS: Readonly<Record<string, readonly string[]>> = {
    'components/ui/AppIcon.tsx': [`${PAQUETE_ICONOS}/Feather`],
    'components/wishlist/CategoryIcon.tsx': [`${PAQUETE_ICONOS}/MaterialCommunityIcons`],
};

/** Las etiquetas JSX de las familias conocidas: nadie define la suya a mano. */
const ETIQUETAS_DE_FAMILIA = ['Feather', 'MaterialCommunityIcons'] as const;

/**
 * Usos DIRECTOS de una familia: una etiqueta `<Feather>`/`<MaterialCommunityIcons>` o **una
 * importación del paquete**, que es la vía que el guardián anterior dejaba pasar.
 *
 * El hueco era real y estaba arriba del todo: mirar sólo etiquetas JSX no caza
 * `import Ionicons from '@expo/vector-icons'`, con la que se llega a la familia sin escribir nunca
 * `<Feather>`. Hoy la familia única la sostenía el `grep`, no el guardián. Se cubren las cuatro
 * formas de entrar (defecto, nombrada, espacio de nombres y `require`), porque todas traen la familia
 * al bundle.
 *
 * `permitidas` es la lista de subrutas que ese fichero **sí** puede importar (una como mucho); el
 * índice del paquete no entra nunca en ella.
 */
function directFamilyOffenders(
    rel: string,
    source: string,
    permitidas: readonly string[] = [],
): string[] {
    const sourceFile = ts.createSourceFile(rel, source, ts.ScriptTarget.ESNext, true, ts.ScriptKind.TSX);
    const offenders: string[] = [];

    const esDelPaquete = (specifier: string) =>
        specifier === PAQUETE_ICONOS || specifier.startsWith(`${PAQUETE_ICONOS}/`);

    const visit = (node: ts.Node): void => {
        if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
            const specifier = node.moduleSpecifier.text;
            if (esDelPaquete(specifier) && !permitidas.includes(specifier)) {
                offenders.push(`${rel}: import '${specifier}'`);
            }
        }

        // `require` no es un nodo de importación, pero trae la familia igual.
        if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'require') {
            const [first] = node.arguments;
            if (first && ts.isStringLiteral(first) && esDelPaquete(first.text) && !permitidas.includes(first.text)) {
                offenders.push(`${rel}: require('${first.text}')`);
            }
        }

        // La etiqueta directa sigue prohibida: alguien podría definir su propio `Feather` sin
        // importar nada. Con la familia permitida en ese fichero, su etiqueta entra.
        if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
            const tag = node.tagName.getText(sourceFile);
            if (
                (ETIQUETAS_DE_FAMILIA as readonly string[]).includes(tag) &&
                !permitidas.includes(`${PAQUETE_ICONOS}/${tag}`)
            ) {
                offenders.push(`${rel}: <${tag}>`);
            }
        }

        ts.forEachChild(node, visit);
    };
    visit(sourceFile);

    return offenders;
}

describe('guardián del chrome de iconos (U6 ui-polish)', () => {
    it('la lista de ficheros es real: ≥ 8 ficheros, cada uno leído y no vacío', () => {
        expect(CHROME_FILES.length).toBeGreaterThanOrEqual(8);

        // No-vacuidad: cada fichero debe existir, leerse y tener contenido. Si
        // el barrido dejara de ver el árbol (ruta mal, glob roto), este test
        // fallaría en su guardia — nunca en silencio.
        for (const rel of CHROME_FILES) {
            const source = readFileSync(path.join(ROOT, rel), 'utf8');
            expect(source.length, `${rel} está vacío — no-vacuidad del barrido`).toBeGreaterThan(0);
        }
    });

    it('cero glifos de chrome prohibidos en los ficheros del chrome', () => {
        const offenders = CHROME_FILES.filter((rel) => !EXCEPCIONES.has(rel)).flatMap((rel) =>
            glyphOffenders(rel, readFileSync(path.join(ROOT, rel), 'utf8')),
        );

        expect(
            offenders,
            `Glifos de chrome prohibidos — deben ser <AppIcon />:\n${offenders.join('\n')}`,
        ).toEqual([]);
    });

    it('control negativo: el glifo dentro de un comentario NO cuenta, el mismo glifo en JSX SÍ', () => {
        // Este falso positivo se pagó en la primera edición de la unidad: el
        // comentario que EXPLICA por qué el glifo se retiró puso el guardián en
        // rojo. Prohibirlo en prosa empujaría a escribir comentarios crípticos,
        // así que la regla es «en código, no en prosa».
        expect(glyphOffenders('falso.tsx', '// el glifo ✓ se retiró de aquí\n')).toEqual([]);
        expect(glyphOffenders('falso.tsx', '{/* el glifo ✓ se retiró */}\n')).toEqual([]);
        expect(glyphOffenders('falso.tsx', '<Text>✓</Text>\n')).toHaveLength(1);
    });

    it('control negativo: caza la importación del paquete, no sólo la etiqueta', () => {
        // Es el hueco que este endurecimiento cierra. Sin estos casos, el
        // guardián volvería a ser una promesa que sólo mira JSX.
        expect(directFamilyOffenders('falso.tsx', "import Ionicons from '@expo/vector-icons';\n")).toHaveLength(1);
        expect(directFamilyOffenders('falso.tsx', "import { Feather } from '@expo/vector-icons';\n")).toHaveLength(1);
        expect(directFamilyOffenders('falso.tsx', "import Feather from '@expo/vector-icons/Feather';\n")).toHaveLength(1);
        expect(directFamilyOffenders('falso.tsx', "const Icons = require('@expo/vector-icons');\n")).toHaveLength(1);
        expect(directFamilyOffenders('falso.tsx', '<Feather name="gift" />\n')).toHaveLength(1);
        // La familia de la categoría (T9b2) no es una puerta abierta: se caza igual.
        expect(directFamilyOffenders('falso.tsx', '<MaterialCommunityIcons name="gift" />\n')).toHaveLength(1);
        expect(
            directFamilyOffenders('falso.tsx', "import MCI from '@expo/vector-icons/MaterialCommunityIcons';\n"),
        ).toHaveLength(1);

        // Y no debe dar falsos positivos: el envoltorio de la casa y una
        // mención en prosa no son usos directos.
        expect(directFamilyOffenders('falso.tsx', "import { AppIcon } from '@/components/ui/AppIcon';\n")).toEqual([]);
        expect(directFamilyOffenders('falso.tsx', "// antes se usaba '@expo/vector-icons' aquí\n")).toEqual([]);
    });

    it('cada familia entra SÓLO por su fichero: ni etiquetas ni importaciones del paquete fuera de él', () => {
        const offenders: string[] = [];

        for (const dir of ['app', 'components'] as const) {
            for (const file of collectTsFiles(path.join(ROOT, dir))) {
                const rel = path.relative(ROOT, file).split(path.sep).join('/');
                offenders.push(
                    ...directFamilyOffenders(rel, readFileSync(file, 'utf8'), FAMILIAS_PERMITIDAS[rel] ?? []),
                );
            }
        }

        expect(
            offenders,
            `Los usos directos de una familia están prohibidos: usa <AppIcon> (Feather) o <CategoryIcon> (MaterialCommunityIcons):\n${offenders.join('\n')}`,
        ).toEqual([]);
    });

    it('la excepción de S25 es un fichero y una subruta, no «cualquier set en cualquier sitio»', () => {
        const permitidasDelIconoDeCategoria = FAMILIAS_PERMITIDAS['components/wishlist/CategoryIcon.tsx'];

        // El fichero del icono de categoría puede importar SU familia…
        expect(
            directFamilyOffenders(
                'components/wishlist/CategoryIcon.tsx',
                "import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';\n",
                permitidasDelIconoDeCategoria,
            ),
        ).toEqual([]);

        // …y ninguna otra: ni Feather, ni el índice que arrastra todos los sets.
        expect(
            directFamilyOffenders(
                'components/wishlist/CategoryIcon.tsx',
                "import Feather from '@expo/vector-icons/Feather';\n",
                permitidasDelIconoDeCategoria,
            ),
        ).toHaveLength(1);
        expect(
            directFamilyOffenders(
                'components/wishlist/CategoryIcon.tsx',
                "import Ionicons from '@expo/vector-icons';\n",
                permitidasDelIconoDeCategoria,
            ),
        ).toHaveLength(1);

        // Y en el resto de la app MaterialCommunityIcons sigue prohibido: la excepción no se hereda.
        expect(
            directFamilyOffenders(
                'components/wishlist/MyWishCard.tsx',
                "import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';\n",
                FAMILIAS_PERMITIDAS['components/wishlist/MyWishCard.tsx'] ?? [],
            ),
        ).toHaveLength(1);
    });

    it('el fichero AppIcon.tsx existe, registra la familia Feather y su clase de color viene del className del llamador', () => {
        const source = readFileSync(path.join(ROOT, 'components/ui/AppIcon.tsx'), 'utf8');

        // Una única familia: el import de Feather y su paso al envoltorio.
        expect(source).toContain('@expo/vector-icons');
        // El color NO va hardcodeado: el llamador pasa su clase NativeWind.
        // (regex con clase de carácter para que el apóstrofe tipográfico ' de
        // un comentario en español no valga.)
        expect(source).not.toMatch(/color:[\s]*["']#/);
    });
});
