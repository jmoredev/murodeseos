'use client';

import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { emojiInCircle } from '@/lib/circle-glyph-styles';
import { esFotoDeAvatar, avatarTextual } from '@/lib/people/alias';
import { celebrationRowLabel, type CelebrationRow } from '@/lib/avisos/celebrations';

/**
 * Una celebración del bloque «Próximas celebraciones» (09 · P1 · D1 · T8d · S20, S21).
 *
 * El artboard la dibuja de dos maneras y la diferencia no es cosmética:
 *
 * - **En el móvil** (P1) la fila lleva el avatar de la persona, «Javier · Su santo» y
 *   «3 de diciembre · faltan 7 días», con la flecha: se puede tocar y lleva a su lista (clave 3 del
 *   artboard). La primera está destacada (`.av-celeb-next`: fondo teja suave y contorno teja).
 * - **En escritorio** (D1) la fila es plana: sin avatar y sin flecha, y con el grupo al final de la
 *   línea de la fecha («· Familia Martín»), porque ahí conviven las celebraciones de todos tus
 *   grupos y sin el grupo no se sabría de dónde viene.
 *
 * Dos reglas más:
 *
 * 1. **La cuenta va en negrita** («**faltan 7 días**»), como el artboard: es el dato que se busca.
 * 2. **Sin destino no se finge un enlace**: si el aviso no dice a quién celebra, la fila es texto
 *    con su etiqueta accesible, sin rol de enlace ni flecha.
 */

export interface CelebrationRowViewProps {
    row: CelebrationRow;
    /** Abre la lista de la persona; la fila no decide adónde ir. */
    onPress: (row: CelebrationRow) => void;
    /** D1: fila plana, con el grupo y sin avatar. */
    isDesktop?: boolean;
}

function Avatar({ row }: { row: CelebrationRow }) {
    return (
        <View
            className="h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-border-strong bg-surface-container-low"
            aria-hidden
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
        >
            {esFotoDeAvatar(row.avatar) ? (
                <Image
                    source={{ uri: row.avatar as string }}
                    className="h-full w-full"
                    resizeMode="cover"
                />
            ) : (
                <Text className="text-[20px] leading-[23px]" style={emojiInCircle(20)}>
                    {avatarTextual(row.avatar, row.name)}
                </Text>
            )}
        </View>
    );
}

function Body({ row, isDesktop }: { row: CelebrationRow; isDesktop: boolean }) {
    return (
        <View className="min-w-0 flex-1">
            <Text className="text-[17px] leading-[1.22] text-ink">
                <Text className="font-display-extrabold">{row.name}</Text>
                {` · ${row.kindLabel}`}
            </Text>
            <Text
                testID={`celebracion-detalle-${row.id}`}
                className="mt-px text-[16px] leading-[1.25] text-ink-2"
            >
                {`${row.dateLabel} · `}
                <Text className="font-display-extrabold text-primary-dark">
                    {row.countdownLabel}
                </Text>
                {isDesktop && row.groupName ? ` · ${row.groupName}` : ''}
            </Text>
        </View>
    );
}

export function CelebrationRowView({ row, onPress, isDesktop = false }: CelebrationRowViewProps) {
    const etiqueta = celebrationRowLabel(row);

    // Fondo y contorno de la celebración más cercana: el artboard la destaca y no cambia nada más.
    const forma = `flex-row items-center gap-2.5 rounded-[14px] border-[1.5px] ${
        isDesktop ? 'px-2.5 py-[5px]' : 'min-h-[52px] px-2.5 py-1.5'
    } ${
        row.isNext
            ? 'border-primary-line bg-primary-soft'
            : 'border-border-strong bg-surface-container-lowest'
    }`;

    if (!row.href) {
        return (
            <View testID={`celebracion-${row.id}`} accessible accessibilityLabel={etiqueta} className={forma}>
                {isDesktop ? null : <Avatar row={row} />}
                <Body row={row} isDesktop={isDesktop} />
            </View>
        );
    }

    return (
        <Pressable
            testID={`celebracion-${row.id}`}
            onPress={() => onPress(row)}
            accessibilityRole="link"
            accessibilityLabel={etiqueta}
            className={`${forma} active:bg-hover-row`}
        >
            {isDesktop ? null : <Avatar row={row} />}
            <Body row={row} isDesktop={isDesktop} />
            {isDesktop ? null : (
                <AppIcon
                    name="chevron-right"
                    size={18}
                    className="shrink-0 text-primary-dark"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                />
            )}
        </Pressable>
    );
}
