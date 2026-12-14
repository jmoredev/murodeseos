import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { emojiInCircle } from '@/lib/circle-glyph-styles';
import { esFotoDeAvatar, avatarTextual } from '@/lib/people/alias';
import { AVISOS_COPY } from '@/lib/avisos/copy';
import { avisoRowLabel, type AvisoKind, type AvisoRow } from '@/lib/avisos/rows';

/**
 * Una fila del hilo de avisos (09 · P1/P2 · T8a · S4, S21).
 *
 * La forma es la del artboard y tres de sus reglas no son cosméticas:
 *
 * 1. **Cada aviso es una frase con nombre propio**, con el nombre en negrita y el título entre
 *    comillas angulares; el grupo y la hora van aparte, en la línea de metadatos.
 * 2. **«Sin leer» se dice en palabras** además del fondo (09 · nota 4): la píldora y la etiqueta
 *    accesible lo llevan, así que ni el color ni la posición son la única pista.
 * 3. **Sólo lo que se puede abrir parece que se abre**: la flecha y el rol de enlace existen sólo
 *    cuando la fila tiene destino. El deseo eliminado se pinta como la fila de peligro del
 *    artboard —sin flecha, sin rol de enlace, con la frase «No hace falta que la compres»— porque
 *    ya no hay nada que abrir (S21).
 *
 * El avatar es el del perfil, con la regla de siempre (`esFotoDeAvatar` / `avatarTextual`): una
 * dirección se pinta como foto, un emoji se pinta como emoji y sin nada queda la inicial.
 */

/** El icono del distintivo de cada tipo, en la familia única de la app. */
const KIND_ICONS: Record<AvisoKind, AppIconName> = {
    added: 'plus',
    reserved: 'gift',
    unreserved: 'gift',
    received: 'check',
    deleted: 'trash',
    birthday: 'calendar',
    name_day: 'star',
    draw: 'shuffle',
    unknown: 'bell',
};

/** El color del distintivo: teja para lo añadido, verde para lo reservado, rojo para lo borrado. */
const KIND_TONES: Record<AvisoKind, { box: string; icon: string }> = {
    added: { box: 'bg-primary-soft', icon: 'text-primary-dark' },
    reserved: { box: 'bg-accent-soft', icon: 'text-accent' },
    unreserved: { box: 'bg-surface-container-high', icon: 'text-ink-2' },
    received: { box: 'bg-primary-soft', icon: 'text-primary-dark' },
    deleted: { box: 'bg-danger-soft', icon: 'text-danger' },
    birthday: { box: 'bg-sand', icon: 'text-sand-ink' },
    name_day: { box: 'bg-sand', icon: 'text-sand-ink' },
    draw: { box: 'bg-surface-container-high', icon: 'text-ink-2' },
    unknown: { box: 'bg-surface-container-high', icon: 'text-ink-2' },
};

function Avatar({ row }: { row: AvisoRow }) {
    const tono = KIND_TONES[row.kind];

    return (
        <View className="relative h-[42px] w-[42px] shrink-0">
            <View
                className="h-[42px] w-[42px] items-center justify-center overflow-hidden rounded-full border-2 border-border-strong bg-surface-container-low"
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
                    <Text className="text-[21px] leading-[24px]" style={emojiInCircle(21)}>
                        {avatarTextual(row.avatar, row.actorName)}
                    </Text>
                )}
            </View>

            <View
                className={`absolute -bottom-1.5 -right-1.5 h-[23px] w-[23px] items-center justify-center rounded-[9px] border-2 border-surface-container-lowest ${tono.box}`}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
            >
                <AppIcon
                    name={KIND_ICONS[row.kind]}
                    size={13}
                    className={tono.icon}
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                />
            </View>
        </View>
    );
}

function Meta({ row }: { row: AvisoRow }) {
    return (
        <View className="mt-1 flex-row flex-wrap items-center gap-x-2 gap-y-1">
            {row.unread ? (
                <Text className="rounded-full bg-primary px-2 py-[1px] text-[14px] font-display-extrabold leading-[1.45] text-on-primary">
                    {AVISOS_COPY.unreadWord}
                </Text>
            ) : null}

            {row.emphasis ? (
                <Text className="text-[16px] font-display-extrabold leading-[1.25] text-ink">
                    {row.emphasis}
                </Text>
            ) : null}

            {row.groupName ? (
                <Text className="text-[16px] leading-[1.25] text-ink-2">{row.groupName}</Text>
            ) : null}

            {row.emphasis || row.groupName ? (
                <View
                    className="h-1 w-1 rounded-full bg-border-strong"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                />
            ) : null}

            {row.time ? (
                <Text className="text-[16px] leading-[1.25] text-ink-2">{row.time}</Text>
            ) : null}
        </View>
    );
}

export interface AvisoRowViewProps {
    row: AvisoRow;
    /** Se llama al abrir una fila navegable: la pantalla marca leído y navega. */
    onPress: (row: AvisoRow) => void;
    /** D1: en escritorio la fila va algo más apretada. */
    isDesktop?: boolean;
}

export function AvisoRowView({ row, onPress, isDesktop = false }: AvisoRowViewProps) {
    const etiqueta = avisoRowLabel(row);

    const cuerpo = (
        <>
            <Avatar row={row} />
            <View className="min-w-0 flex-1">
                <Text
                    className={`${isDesktop ? 'text-[17px]' : 'text-[18px]'} leading-[1.3] text-ink`}
                >
                    <Text className="font-display-extrabold">{row.actorName}</Text>
                    {` ${row.rest}`}
                </Text>
                <Meta row={row} />
            </View>
            {row.href ? (
                <View className="mt-2.5 shrink-0" aria-hidden importantForAccessibility="no-hide-descendants">
                    <AppIcon
                        name="chevron-right"
                        size={18}
                        className="text-primary-dark"
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                    />
                </View>
            ) : null}
        </>
    );

    const forma = `flex-row items-start gap-2.5 rounded-[16px] border-[1.5px] ${
        isDesktop ? 'p-2' : 'p-2.5'
    } ${
        row.unread ? 'border-primary-line bg-unread' : 'border-border bg-surface-sunken'
    }`;

    // La fila de deseo eliminado **no es un control**: ya no hay nada que abrir y el artboard la
    // dibuja como texto, con su frase tranquilizadora. No se puede tocar, así que tampoco se marca
    // leída al tocarla (para eso está «Marcar todo como leído»). La del deseo que su dueño ya tiene
    // (T9a2 · S24) va igual: el deseo ya no se ve y no hay nada que abrir.
    if (row.kind === 'deleted' || row.kind === 'received') {
        return (
            <View
                testID={`aviso-${row.id}`}
                accessible
                accessibilityLabel={etiqueta}
                className={forma}
            >
                {cuerpo}
            </View>
        );
    }

    return (
        <Pressable
            testID={`aviso-${row.id}`}
            onPress={() => onPress(row)}
            // Lo que se toca lleva a algo (09 · clave 3) y lo que no lleva a nada sigue siendo un
            // control que hace lo que hace hoy la campana: marcarse leído.
            accessibilityRole={row.href ? 'link' : 'button'}
            accessibilityLabel={etiqueta}
            className={`${forma} min-h-[56px] active:bg-hover-row`}
        >
            {cuerpo}
        </Pressable>
    );
}
