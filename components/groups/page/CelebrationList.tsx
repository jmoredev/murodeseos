import React from 'react';
import { Text, View } from 'react-native';
import { NEXT_CELEBRATION_LABEL, type GroupCelebrationRow } from '@/lib/groups/group-page';
import { GROUP_PAGE_COPY } from './copy';

/**
 * «Próximas celebraciones» (04 · P1 y D · T7b · S4, S18): las tres fechas más cercanas de los demás,
 * sin ventana de días (L56), con el nombre en negrita y la fecha debajo.
 *
 * Las palabras salen todas del modelo —«Javier · Su santo», «3 de diciembre», «Faltan 7 días»,
 * «Falta 1 día», «Es hoy», «La próxima»—: aquí sólo se decide el dibujo, que es distinto en cada
 * forma del artboard:
 *
 * - **Móvil**: una tarjeta por fecha, con la fecha en su línea y los días a la derecha; la primera
 *   va en el tono de marca y con la píldora «La próxima».
 * - **Escritorio**: una sola línea de lectura —«3 de diciembre · Faltan 7 días»— dentro de la
 *   tarjeta de la columna derecha, con la píldora en línea.
 *
 * Si no hay ninguna fecha no se pinta nada: la sección vacía no se anuncia (el artboard no la
 * dibuja y no se le inventan palabras).
 */
export function CelebrationList({
    celebrations,
    isDesktop = false,
}: {
    celebrations: readonly GroupCelebrationRow[];
    isDesktop?: boolean;
}) {
    if (celebrations.length === 0) return null;

    if (isDesktop) {
        return (
            <View testID="grupo-celebraciones" className="mt-2.5 gap-2">
                {celebrations.map((celebracion) => (
                    <View
                        key={celebracion.id}
                        testID={`grupo-celebracion-${celebracion.id}`}
                        className={`rounded-[16px] border-[1.5px] px-3 py-2 ${
                            celebracion.isNext
                                ? 'border-primary-line bg-primary-soft'
                                : 'border-border-strong bg-surface-container-lowest'
                        }`}
                    >
                        <View className="flex-row flex-wrap items-baseline gap-2">
                            <Text className="text-[17px] leading-[1.3] text-ink">
                                <Text className="font-display-extrabold">{celebracion.name}</Text>
                                {' · '}
                                {celebracion.label}
                            </Text>
                            {celebracion.isNext ? (
                                <View className="rounded-full bg-surface-container-lowest px-2.5">
                                    <Text className="text-[15px] font-display-extrabold leading-[1.35] text-primary-dark">
                                        {NEXT_CELEBRATION_LABEL}
                                    </Text>
                                </View>
                            ) : null}
                        </View>
                        <Text className="mt-0.5 text-[17px] leading-[1.3] text-ink-2">
                            {`${celebracion.dateLine} · ${celebracion.daysLine}`}
                        </Text>
                    </View>
                ))}
            </View>
        );
    }

    return (
        <View testID="grupo-celebraciones" className="mt-2.5 gap-2">
            {celebrations.map((celebracion) => (
                <View
                    key={celebracion.id}
                    testID={`grupo-celebracion-${celebracion.id}`}
                    className={`flex-row items-center gap-2.5 rounded-[16px] border-[1.5px] px-3 py-1.5 ${
                        celebracion.isNext
                            ? 'border-primary-line bg-primary-soft'
                            : 'border-border-strong bg-surface-container-lowest'
                    }`}
                >
                    <View className="min-w-0 flex-1">
                        <Text className="text-[17px] leading-[1.3] text-ink">
                            <Text className="font-display-extrabold">{celebracion.name}</Text>
                            {' · '}
                            {celebracion.label}
                        </Text>
                        <Text className="text-[17px] leading-[1.3] text-ink-2">{celebracion.dateLine}</Text>
                    </View>
                    <View className="shrink-0 items-end">
                        {celebracion.isNext ? (
                            <View className="mb-1 self-end rounded-full bg-surface-container-lowest px-2.5">
                                <Text className="text-[15px] font-display-extrabold leading-[1.35] text-primary-dark">
                                    {NEXT_CELEBRATION_LABEL}
                                </Text>
                            </View>
                        ) : null}
                        <Text
                            className={`text-[17px] font-sans-bold leading-[1.3] ${
                                celebracion.isNext ? 'text-primary-dark' : 'text-ink-2'
                            }`}
                        >
                            {celebracion.daysLine}
                        </Text>
                    </View>
                </View>
            ))}
        </View>
    );
}

/** El título del bloque, que en escritorio vive dentro de su tarjeta (04 · P1 y D). */
export function CelebrationsHeading() {
    return (
        <Text
            accessibilityRole="header"
            className="text-[24px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
        >
            {GROUP_PAGE_COPY.celebrations}
        </Text>
    );
}
