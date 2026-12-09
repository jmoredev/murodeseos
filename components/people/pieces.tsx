import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import type { PersonasView as PersonasViewType } from '@/lib/people/last-view';

/**
 * Las piezas pequeñas de la pestaña «Personas» (07 · T6a): el selector «Personas | Grupos», el
 * buscador de la vista abierta, la línea que salta a la otra vista y los dos estados vacíos.
 *
 * Todas las palabras visibles están aquí para que la pantalla no las repita y para que el contrato
 * del artboard se lea en un solo sitio: «Buscar en tus personas» / «Buscar en tus grupos», «Nadie se
 * llama así», «Aquí verás a las personas de tus grupos».
 */

/** Las dos vistas; el tipo vive en `lib/people/last-view.ts`, que es quien las recuerda. */
export type PersonasView = PersonasViewType;

/** «Buscar en tus personas» / «Buscar en tus grupos»: el campo dice dónde busca. */
export function searchPlaceholder(view: PersonasView): string {
    return view === 'people' ? 'Buscar en tus personas' : 'Buscar en tus grupos';
}

/** «Ningún resultado para «bici» en personas» / «... en grupos». */
export function noResultsLine(query: string, view: PersonasView): string {
    return `Ningún resultado para «${query}» en ${view === 'people' ? 'personas' : 'grupos'}`;
}

/** «2 grupos para «mar»» / «3 personas · de la A a la Z» (07 · P1/P2). */
export function resultsLine(query: string, count: number, view: PersonasView): string {
    const sustantivo = view === 'people'
        ? (count === 1 ? 'persona' : 'personas')
        : (count === 1 ? 'grupo' : 'grupos');

    return query.trim()
        ? `${count} ${sustantivo} para «${query.trim()}»`
        : `${count} ${sustantivo} · de la A a la Z`;
}

/**
 * La línea que se pinta encima de la lista, con las palabras del artboard: con cero coincidencias
 * dice «Ningún resultado para «bici» en personas» (07 · P9, línea 1544 del artboard), nunca
 * «0 personas para «bici»». Sin búsqueda o con resultados, es la cuenta de siempre.
 */
export function resultsSummary(query: string, count: number, view: PersonasView): string {
    return count === 0 && query.trim() ? noResultsLine(query.trim(), view) : resultsLine(query, count, view);
}

/**
 * La línea que salta a la otra vista con la misma palabra (07 · P2): «1 persona coincide con «mar»
 * en «Personas»». Devuelve `null` cuando en la otra vista no hay nada que enseñar, para no ofrecer
 * un salto a una pantalla vacía.
 */
export function crossViewLine(query: string, count: number, view: PersonasView): string | null {
    const buscado = query.trim();
    if (!buscado || count === 0) return null;

    const sustantivo = view === 'people'
        ? (count === 1 ? 'persona' : 'personas')
        : (count === 1 ? 'grupo' : 'grupos');

    return `${count} ${sustantivo} coincide${count === 1 ? '' : 'n'} con «${buscado}» en «${view === 'people' ? 'Personas' : 'Grupos'}»`;
}

/** El texto del botón que hace el salto: «Buscar «bici» en tus grupos» / «... en tus personas». */
export function crossViewAction(query: string, view: PersonasView): string {
    const buscado = query.trim();

    return `Buscar «${buscado}» en tus ${view === 'people' ? 'grupos' : 'personas'}`;
}

export const PEOPLE_EMPTY_TITLE = 'Aquí verás a las personas de tus grupos';
export const PEOPLE_EMPTY_SUBTITLE =
    'Tú decides con quién compartes tu lista; ellos reservan tu regalo sin repetirlo.';
export const NO_RESULTS_TITLE = 'Nadie se llama así';
export const NO_RESULTS_SUBTITLE =
    'Prueba con el nombre de la persona. Tu búsqueda no se borra hasta que tú quieras, y puedes buscarla en los grupos sin volver a escribirla.';
export const SEARCH_ONLY_HERE_HINT = 'La búsqueda mira sólo en la vista abierta: aquí, personas.';

/** Los tres pasos del vacío (07 · P8). */
export const EMPTY_STEPS = [
    'Crea un grupo: familia, amigos…',
    'Comparte su código o su enlace.',
    'Cada uno apunta lo que quiere.',
] as const;

export const EMPTY_FOOTNOTE = 'Sin grupos también funciona: tu lista y tus deseos siguen en «Mi lista».';

/**
 * El caso que el artboard no dibuja: **tienes grupos pero todavía no hay nadie más dentro**.
 *
 * No es el vacío de P8 —no hay que crear ningún grupo—, así que no se le dice a nadie «crea un
 * grupo» cuando ya lo ha hecho: se explica qué va a aparecer aquí y se deja el camino para invitar.
 */
export const PEOPLE_ALONE_TITLE = 'Todavía no hay nadie más';
export const PEOPLE_ALONE_SUBTITLE =
    'Cuando alguien entre en tus grupos, aparecerá aquí con sus deseos y la fecha que se acerca.';

export interface SegmentedProps {
    view: PersonasView;
    peopleCount: number;
    groupCount: number;
    onChange: (view: PersonasView) => void;
}

/** El selector de dos posiciones: siempre en el mismo sitio, con su cuenta en cada lado (07 · P1). */
export function PersonasSegmented({ view, peopleCount, groupCount, onChange }: SegmentedProps) {
    const botones: { id: PersonasView; label: string; count: number; icon: 'users' | 'user' }[] = [
        { id: 'people', label: 'Personas', count: peopleCount, icon: 'users' },
        { id: 'groups', label: 'Grupos', count: groupCount, icon: 'user' },
    ];

    return (
        <View
            role="tablist"
            aria-label="Ver personas o ver grupos"
            className="mt-3 grid grid-cols-2 gap-1 rounded-[16px] border-2 border-border-strong bg-sand p-[5px]"
        >
            {botones.map((boton) => {
                const activo = view === boton.id;

                return (
                    <Pressable
                        key={boton.id}
                        testID={`personas-view-${boton.id}`}
                        onPress={() => onChange(boton.id)}
                        role="tab"
                        aria-selected={activo}
                        accessibilityRole="tab"
                        // Con etiqueta propia: el icono de la pastilla es un glifo de Feather y
                        // sin ella el nombre accesible lo incluiría («usersPersonas 3»).
                        accessibilityLabel={boton.label}
                        accessibilityState={{ selected: activo }}
                        className={`min-h-[48px] flex-row items-center justify-center gap-2 rounded-[11px] px-2 ${
                            activo ? 'bg-surface-container-lowest shadow-ambient' : ''
                        }`}
                    >
                        <AppIcon
                            name={boton.icon}
                            size={20}
                            className={activo ? 'text-ink' : 'text-ink-2'}
                            accessibilityElementsHidden
                            importantForAccessibility="no"
                        />
                        <Text
                            className={`text-[17px] leading-[1.15] ${activo ? 'font-display-extrabold text-ink' : 'font-sans-bold text-ink-2'}`}
                        >
                            {boton.label}
                        </Text>
                        <View
                            className={`min-w-[24px] items-center justify-center rounded-full px-1.5 ${activo ? 'bg-primary-soft' : 'bg-border'}`}
                        >
                            <Text className={`text-[13.5px] font-display-extrabold leading-[24px] ${activo ? 'text-primary-dark' : 'text-ink-2'}`}>
                                {boton.count}
                            </Text>
                        </View>
                    </Pressable>
                );
            })}
        </View>
    );
}

export interface SearchProps {
    view: PersonasView;
    value: string;
    onChange: (value: string) => void;
    /** En escritorio el campo va dentro de la cabecera de la columna de personas (D1). */
    isDesktop?: boolean;
}

/** El buscador de la vista abierta: dice dónde busca y no borra el trabajo de nadie. */
export function PersonasSearch({ view, value, onChange, isDesktop = false }: SearchProps) {
    const vacio = value.length === 0;

    return (
        <View className={`relative mt-3 block ${isDesktop ? 'w-[300px] shrink-0' : ''}`}>
            <View className="pointer-events-none absolute left-4 top-0 z-10 h-full justify-center">
                <AppIcon
                    name="search"
                    size={20}
                    className="text-ink-2"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                />
            </View>
            <TextInput
                testID="personas-search"
                accessibilityLabel={searchPlaceholder(view)}
                placeholder={searchPlaceholder(view)}
                placeholderTextColor="#5C4033"
                value={value}
                onChangeText={onChange}
                autoComplete="off"
                className={`min-h-[52px] w-full rounded-[14px] border-2 border-border-strong bg-surface-container-lowest pl-12 pr-12 text-[16px] font-sans-semibold text-ink ${
                    isDesktop ? 'h-[52px]' : ''
                }`}
            />
            {vacio ? null : (
                <Pressable
                    testID="personas-search-clear"
                    onPress={() => onChange('')}
                    accessibilityRole="button"
                    accessibilityLabel="Limpiar la búsqueda"
                    className="absolute right-2 top-0 z-10 h-full min-h-[44px] min-w-[44px] items-center justify-center rounded-full active:opacity-80"
                >
                    <AppIcon name="x" size={20} className="text-ink-2" />
                </Pressable>
            )}
        </View>
    );
}

export interface CrossViewProps {
    query: string;
    /** La vista a la que se salta, y cuántas coincidencias hay en ella. `null` si no hay ninguna. */
    target: { view: PersonasView; count: number } | null;
    onJump: (view: PersonasView) => void;
}

/** La línea que salta a la otra vista sin volver a escribir la búsqueda (07 · P2, P9). */
export function CrossViewJump({ query, target, onJump }: CrossViewProps) {
    if (!target) return null;

    const linea = crossViewLine(query, target.count, target.view);
    if (!linea) return null;

    return (
        <Pressable
            testID="personas-cross-view"
            onPress={() => onJump(target.view)}
            accessibilityRole="button"
            accessibilityLabel={linea}
            className="mt-3 flex-row items-center gap-2.5 rounded-[14px] border-[1.5px] border-border-strong bg-surface p-2.5 active:opacity-90"
        >
            <AppIcon
                name={target.view === 'people' ? 'users' : 'user'}
                size={20}
                className="shrink-0 text-primary-dark"
                accessibilityElementsHidden
                importantForAccessibility="no"
            />
            <Text className="min-w-0 flex-1 text-[16px] leading-[1.35] text-ink">{linea}</Text>
            <AppIcon
                name="chevron-right"
                size={20}
                className="shrink-0 text-primary-dark"
                accessibilityElementsHidden
                importantForAccessibility="no"
            />
        </Pressable>
    );
}

export interface EmptyPeopleProps {
    onCreate: () => void;
    onJoin: () => void;
    /**
     * Las dos acciones de P8, cuando quien pinta la pantalla ya las tiene (con sus objetivos del
     * tour). `undefined` las pinta aquí mismo; `null` no pinta ninguna: en escritorio viven en la
     * tarjeta «Crear o unirme» de la columna derecha y pintarlas también aquí sería duplicarlas
     * (D1 · P8).
     */
    actions?: React.ReactNode;
}

/** El vacío de la pestaña (07 · P8): tres pasos, dos acciones y la salida por «Mi lista». */
export function EmptyPeople({ onCreate, onJoin, actions }: EmptyPeopleProps) {
    return (
        <View testID="personas-empty" className="pt-1.5">
            <View
                className="mb-3 mt-1 h-16 w-16 items-center justify-center rounded-[20px] bg-primary-soft"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
            >
                <AppIcon name="users" size={36} className="text-primary" />
            </View>
            <Text className="text-[25px] font-display-extrabold leading-[1.15] tracking-[-0.015em] text-ink">
                {PEOPLE_EMPTY_TITLE}
            </Text>
            <Text className="mt-2 text-[17px] leading-[1.4] text-ink-2">{PEOPLE_EMPTY_SUBTITLE}</Text>

            <View className="mt-3.5 gap-2">
                {EMPTY_STEPS.map((paso, indice) => (
                    <View
                        key={paso}
                        className={`flex-row items-center gap-3 rounded-[16px] p-2.5 ${
                            indice === 0 ? 'bg-primary-soft' : indice === 1 ? 'bg-accent-soft' : 'bg-sand'
                        }`}
                    >
                        <View className="h-8 w-8 items-center justify-center rounded-full bg-surface-container-lowest shadow-ambient">
                            <Text className="text-[16px] font-display-extrabold text-ink">{indice + 1}</Text>
                        </View>
                        <Text className="flex-1 text-[17px] leading-[1.3] text-ink">{paso}</Text>
                    </View>
                ))}
            </View>

            {actions === undefined ? (
                <View className="mt-3.5 gap-2.5">
                    <Pressable
                        onPress={onCreate}
                        accessibilityRole="button"
                        accessibilityLabel="Crear un grupo"
                        className="min-h-[48px] flex-row items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 active:opacity-90"
                    >
                        <AppIcon name="plus" size={20} className="text-on-primary" accessibilityElementsHidden importantForAccessibility="no" />
                        <Text className="text-[17px] font-sans-bold text-on-primary">Crear un grupo</Text>
                    </Pressable>
                    <Pressable
                        onPress={onJoin}
                        accessibilityRole="button"
                        accessibilityLabel="Unirme con un código"
                        className="min-h-[48px] flex-row items-center justify-center gap-2 rounded-full border-2 border-primary-line-strong bg-surface-container-lowest px-5 py-2.5 active:opacity-90"
                    >
                        <AppIcon name="key" size={20} className="text-primary-dark" accessibilityElementsHidden importantForAccessibility="no" />
                        <Text className="text-[17px] font-sans-bold text-primary-dark">Unirme con un código</Text>
                    </Pressable>
                </View>
            ) : (
                actions
            )}

            <Text className="mt-2.5 text-[16px] leading-[1.4] text-ink-2">{EMPTY_FOOTNOTE}</Text>
        </View>
    );
}

/**
 * Vacío de «Personas» cuando ya tienes grupos pero nadie más dentro.
 *
 * La acción **invita**, no une a nadie: el verbo es el del artboard 04 (pantalla 1, «Invitar a
 * alguien») y su nota 4 —«desde aquí ya sabe el grupo: no pregunta nada y abre directamente el
 * enlace y el código»—. El 07 no dibuja este caso, así que las palabras salen de ahí; antes el
 * botón decía «Unirme con un código», que es lo contrario de lo que el vacío propone.
 *
 * Con `onInvite` ausente el vacío no pinta acción: es lo que hace el escritorio, donde la columna
 * «Tus grupos» ya lleva su «Compartir grupo» en cada fila (D1), igual que P8 no repite las suyas.
 */
export function EmptyAlone({ onInvite }: { onInvite?: () => void }) {
    return (
        <View testID="personas-empty-alone" className="pt-1.5">
            <View
                className="mb-3 mt-1 h-16 w-16 items-center justify-center rounded-[20px] bg-sand"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
            >
                <AppIcon name="users" size={36} className="text-sand-ink" />
            </View>
            <Text className="text-[25px] font-display-extrabold leading-[1.15] tracking-[-0.015em] text-ink">
                {PEOPLE_ALONE_TITLE}
            </Text>
            <Text className="mt-2 text-[17px] leading-[1.4] text-ink-2">{PEOPLE_ALONE_SUBTITLE}</Text>
            {onInvite ? (
                <View className="mt-3.5">
                    <Pressable
                        onPress={onInvite}
                        accessibilityRole="button"
                        accessibilityLabel="Invitar a alguien"
                        className="min-h-[48px] flex-row items-center justify-center gap-2 rounded-full border-2 border-primary-line-strong bg-surface-container-lowest px-5 py-2.5 active:opacity-90"
                    >
                        <AppIcon name="user-plus" size={20} className="text-primary-dark" accessibilityElementsHidden importantForAccessibility="no" />
                        <Text className="text-[17px] font-sans-bold text-primary-dark">Invitar a alguien</Text>
                    </Pressable>
                </View>
            ) : null}
        </View>
    );
}

export interface NoResultsProps {
    query: string;
    view: PersonasView;
    onClear: () => void;
    onJump?: (view: PersonasView) => void;
    /** Hay coincidencias en la otra vista: se ofrece el salto con la misma palabra. */
    otherViewHasResults?: boolean;
}

/** El vacío de una búsqueda sin coincidencias (07 · P9): nada se borra solo. */
export function NoResults({ query, view, onClear, onJump, otherViewHasResults = false }: NoResultsProps) {
    const otra: PersonasView = view === 'people' ? 'groups' : 'people';

    return (
        <View testID="personas-no-results" className="pt-1.5">
            <View
                className="mb-3 mt-1 h-16 w-16 items-center justify-center rounded-[20px] bg-primary-soft"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
            >
                <AppIcon name="search" size={36} className="text-primary" />
            </View>
            <Text className="text-[25px] font-display-extrabold leading-[1.15] tracking-[-0.015em] text-ink">
                {NO_RESULTS_TITLE}
            </Text>
            <Text className="mt-2 text-[17px] leading-[1.4] text-ink-2">{NO_RESULTS_SUBTITLE}</Text>

            <View className="mt-3.5 gap-2.5">
                <Pressable
                    onPress={onClear}
                    accessibilityRole="button"
                    accessibilityLabel="Limpiar la búsqueda"
                    className="min-h-[48px] items-center justify-center rounded-full bg-primary px-5 py-2.5 active:opacity-90"
                >
                    <Text className="text-[17px] font-sans-bold text-on-primary">Limpiar la búsqueda</Text>
                </Pressable>
                {otherViewHasResults && onJump ? (
                    <Pressable
                        onPress={() => onJump(otra)}
                        accessibilityRole="button"
                        accessibilityLabel={crossViewAction(query, view)}
                        className="min-h-[48px] items-center justify-center rounded-full border-2 border-primary-line-strong bg-surface-container-lowest px-5 py-2.5 active:opacity-90"
                    >
                        <Text className="text-[17px] font-sans-bold text-primary-dark">{crossViewAction(query, view)}</Text>
                    </Pressable>
                ) : null}
            </View>

            <Text className="mt-2.5 text-[16px] leading-[1.4] text-ink-2">
                {view === 'people'
                    ? SEARCH_ONLY_HERE_HINT
                    : 'La búsqueda mira sólo en la vista abierta: aquí, grupos.'}
            </Text>
        </View>
    );
}

/** El aviso verde de que la pestaña recuerda la última vista (07 · P2, P3). */
export function RememberNote() {
    return (
        <View className="mt-3.5 flex-row items-start gap-2.5 rounded-[14px] bg-accent-soft px-3 py-2.5">
            <AppIcon
                name="info"
                size={20}
                className="shrink-0 text-accent"
                accessibilityElementsHidden
                importantForAccessibility="no"
            />
            <Text className="min-w-0 flex-1 text-[16px] leading-[1.35] text-accent-ink">
                <Text className="font-display-extrabold">Recuerda la última vista:</Text> si te vas a Inicio y
                vuelves, sigues en «Grupos».
            </Text>
        </View>
    );
}
