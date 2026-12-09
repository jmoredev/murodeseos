import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { AppIcon } from '@/components/ui/AppIcon';
import { emojiInCircle } from '@/lib/circle-glyph-styles';
import {
    celebrationLine,
    isUpcoming,
    type PersonCelebration,
    type PersonRow as PersonRowData,
} from '@/lib/people/personas';
import type { GroupRow } from '@/lib/people/load';

/**
 * Una persona de la vista «Personas» (07 · P1, D1 · T6a · S4, S17).
 *
 * Tres reglas del artboard, y ninguna es cosmética:
 *
 * 1. **Los grupos son enlaces de verdad y nunca van dentro del enlace de la persona** (07 ·
 *    clave 2 / tvjmajj8): la etiqueta de grupo abre la ficha de ese grupo y vive **fuera** del
 *    enlace de la persona, en su propia fila. Un enlace dentro de otro enlace no es HTML válido y,
 *    en la práctica, el toque interior se come el exterior; por eso aquí no hay ningún `Pressable`
 *    ni `Link` anidado.
 * 2. **Nada que sea emoji o icono se comprime** (07 · clave 3): avatar y emoji de la etiqueta con
 *    caja fija y cuadrada. Sin eso, un nombre largo aplasta el avatar.
 * 3. **La fecha se dice como en el artboard**: «Su santo, el 16 de julio» y, cuando la fecha está
 *    cerca, «La próxima: su santo, el 3 de diciembre · faltan 7 días». Las palabras y el umbral
 *    viven en `lib/people/personas.ts`, que es donde se prueban.
 */

export interface PersonRowProps {
    person: PersonRowData;
    /** Los grupos de la persona que conoces, ya resueltos: nombre e icono. */
    groups: readonly GroupRow[];
    celebration: PersonCelebration | null;
    /** D1: en escritorio la fila es una línea con la fecha a la derecha. */
    isDesktop?: boolean;
}

/** «3 deseos» / «1 deseo» / «Sin deseos todavía» (los deseos que puedes ver, S17). */
export function wishCountWords(count: number): string {
    if (count === 0) return 'Sin deseos todavía';
    return count === 1 ? '1 deseo' : `${count} deseos`;
}

/** El nombre público cuando el alias lo tapa: «Carmen · solo la llamas así tú» (07 · P1). */
export function realNameLine(realName: string): string {
    return `${realName} · solo la llamas así tú`;
}

function Avatar({ person, isDesktop }: { person: PersonRowData; isDesktop: boolean }) {
    const avatar = person.avatar?.trim();
    const esUrl = !!avatar && /^https?:\/\//.test(avatar);

    return (
        <View
            className={`${isDesktop ? 'h-11 w-11' : 'h-12 w-12'} shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-container-low`}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
        >
            {esUrl ? (
                <Image source={{ uri: avatar }} className="h-full w-full" resizeMode="cover" />
            ) : (
                <Text className="text-[24px] leading-[28px]" style={emojiInCircle(22)}>
                    {avatar || person.name.charAt(0).toUpperCase()}
                </Text>
            )}
        </View>
    );
}

/** La línea de la fecha con su icono; el énfasis es el del artboard cuando la fecha está cerca. */
function CelebrationLine({ celebration, testID }: { celebration: PersonCelebration | null; testID: string }) {
    const proxima = isUpcoming(celebration);

    return (
        <View className="mt-0.5 flex-row items-start gap-1.5">
            <AppIcon
                name={celebration ? 'calendar' : 'info'}
                size={17}
                className={proxima ? 'shrink-0 text-primary-dark' : 'shrink-0 text-ink-2'}
                accessibilityElementsHidden
                importantForAccessibility="no"
            />
            <Text
                testID={testID}
                className={`min-w-0 flex-1 text-[16px] leading-[1.3] ${
                    proxima ? 'font-sans-bold text-primary-dark' : 'text-ink-2'
                }`}
            >
                {celebrationLine(celebration)}
            </Text>
        </View>
    );
}

/** Las etiquetas de grupo: enlaces a la ficha de cada grupo, siempre fuera del enlace de la persona. */
function GroupTags({ person, groups }: { person: PersonRowData; groups: readonly GroupRow[] }) {
    if (groups.length === 0) return null;

    return (
        <View className="mt-1 flex-row flex-wrap items-center gap-1.5">
            <Text className="shrink-0 text-[16px] font-sans-bold leading-[1.3] text-ink-2">En</Text>
            {groups.map((group) => (
                <Link key={group.id} href={`/groups/${group.id}` as never} asChild>
                    <Pressable
                        testID={`person-group-${person.id}-${group.id}`}
                        // La etiqueta accesible es la del artboard: «Abrir el grupo Familia Martín».
                        accessibilityRole="link"
                        accessibilityLabel={`Abrir el grupo ${group.name}`}
                        // 48 px de zona táctil (40 pintados + 4 de aire por lado), 07 · clave 2.
                        // El `padding` vertical sale del `min-h` para que el control mida 44 y la
                        // píldora no quede por debajo del mínimo táctil medido.
                        className="min-h-[44px] flex-row items-center gap-1.5 rounded-full border border-border-strong bg-surface px-2.5 active:opacity-90"
                    >
                        <Text
                            className="h-5 w-5 shrink-0 text-center text-[15px] leading-5"
                            accessibilityElementsHidden
                            importantForAccessibility="no-hide-descendants"
                        >
                            {group.icon}
                        </Text>
                        <Text
                            className="max-w-[160px] text-[15px] font-sans-bold leading-[1.2] text-ink"
                            numberOfLines={1}
                        >
                            {group.name}
                        </Text>
                        <AppIcon
                            name="chevron-right"
                            size={12}
                            className="shrink-0 text-primary-dark"
                            accessibilityElementsHidden
                            importantForAccessibility="no"
                        />
                    </Pressable>
                </Link>
            ))}
        </View>
    );
}

export function PersonRow({ person, groups, celebration, isDesktop = false }: PersonRowProps) {
    const router = useRouter();
    const proxima = isUpcoming(celebration);

    const abrirLista = () => {
        router.push({
            pathname: '/wishlist/[id]',
            params: { id: person.id, name: person.name },
        } as never);
    };

    const enlace = (
        <Pressable
            testID={`person-${person.id}`}
            onPress={abrirLista}
            accessibilityRole="link"
            accessibilityLabel={`Ver la lista de ${person.name}`}
            className={`flex-row items-center gap-3 rounded-[14px] hover-row active:opacity-90 ${
                isDesktop ? 'min-h-[48px] shrink-0 basis-[216px] p-1' : 'min-h-[56px] p-1.5'
            }`}
        >
            <Avatar person={person} isDesktop={isDesktop} />
            <View className="min-w-0 flex-1">
                <View className="flex-row items-baseline justify-between gap-2">
                    <Text
                        testID={`person-name-${person.id}`}
                        className="min-w-0 shrink text-[18px] font-display-extrabold leading-[1.25] text-ink"
                        numberOfLines={1}
                        ellipsizeMode="tail"
                    >
                        {person.name}
                    </Text>
                    <Text
                        testID={`person-wishes-${person.id}`}
                        className="shrink-0 whitespace-nowrap text-[16px] font-sans-bold leading-[1.25] text-ink-2"
                    >
                        {wishCountWords(person.wishCount)}
                    </Text>
                </View>

                {person.realName ? (
                    <Text className="text-[16px] leading-[1.25] font-sans text-ink-2" numberOfLines={1}>
                        {realNameLine(person.realName)}
                    </Text>
                ) : null}

                {/* En escritorio la fecha va en su propio hueco, a la derecha de la fila (D1). */}
                {isDesktop ? null : <CelebrationLine celebration={celebration} testID={`person-celebration-${person.id}`} />}
            </View>

            {/* En escritorio la flecha va al final de la fila (D1), no dentro del enlace. */}
            {isDesktop ? null : (
                <AppIcon
                    name="chevron-right"
                    size={20}
                    className="shrink-0 text-primary-dark"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                />
            )}
        </Pressable>
    );

    if (isDesktop) {
        return (
            <View
                testID={`person-row-${person.id}`}
                className="flex-row items-center gap-3.5 border-t border-border px-1 py-1.5 first:border-t-0"
            >
                {enlace}
                <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-1.5">
                    {groups.map((group) => (
                        <Link key={group.id} href={`/groups/${group.id}` as never} asChild>
                            <Pressable
                                testID={`person-group-${person.id}-${group.id}`}
                                accessibilityRole="link"
                                accessibilityLabel={`Abrir el grupo ${group.name}`}
                                className="min-h-[44px] flex-row items-center gap-1.5 rounded-full border border-border-strong bg-surface px-2.5 active:opacity-90"
                            >
                                <Text
                                    className="h-[18px] w-[18px] shrink-0 text-center text-[14px] leading-[18px]"
                                    accessibilityElementsHidden
                                    importantForAccessibility="no-hide-descendants"
                                >
                                    {group.icon}
                                </Text>
                                <Text
                                    className="max-w-[140px] text-[15px] font-sans-bold leading-[1.2] text-ink"
                                    numberOfLines={1}
                                >
                                    {group.name}
                                </Text>
                                <AppIcon
                                    name="chevron-right"
                                    size={12}
                                    className="shrink-0 text-primary-dark"
                                    accessibilityElementsHidden
                                    importantForAccessibility="no"
                                />
                            </Pressable>
                        </Link>
                    ))}
                </View>
                <View className="shrink-0 items-end">
                    <Text
                        testID={`person-celebration-${person.id}`}
                        className={`text-right text-[16px] leading-[1.3] ${
                            proxima ? 'font-sans-bold text-primary-dark' : 'text-ink-2'
                        }`}
                    >
                        {celebrationLine(celebration)}
                    </Text>
                </View>
                <AppIcon
                    name="chevron-right"
                    size={20}
                    className="shrink-0 text-primary-dark"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                />
            </View>
        );
    }

    return (
        <View testID={`person-row-${person.id}`} className="border-b border-border py-1.5 last:border-b-0">
            {enlace}
            <GroupTags person={person} groups={groups} />
        </View>
    );
}
