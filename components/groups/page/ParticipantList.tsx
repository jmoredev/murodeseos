import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppIcon } from '@/components/ui/AppIcon';
import { emojiInCircle } from '@/lib/circle-glyph-styles';
import type { GroupParticipantRow } from '@/lib/groups/group-page';
import { participantLabel } from './copy';

/**
 * Las filas de «Participantes» (04 · P1 y D · T7b · S4, S18).
 *
 * Son **dos formas del mismo dato**, no dos listas: en el móvil la fila del artboard (avatar,
 * nombre con su cuenta a la derecha, el alias o la fecha debajo, flecha) y en escritorio la tarjeta
 * de la rejilla («Ver su lista» al pie). Las dos abren lo mismo y con el mismo nombre accesible
 * (`participantLabel`): la lista de esa persona, y la tuya cuando la fila es tuya.
 *
 * Nada de lo que se pinta aquí se decide aquí: el nombre que ves (alias incluido), la cuenta de
 * deseos, la fecha y la frase de tu fila vienen del modelo (`lib/groups/group-page.ts`), que es
 * donde se prueban las palabras de T6a —«Sin deseos todavía», «Sin fechas todavía»—.
 *
 * El avatar es un dato del perfil y puede ser una foto (una dirección `http(s)://`) o un emoji: se
 * pintan los dos, como en «Personas» y en la hoja del alias, y la caja es fija para que un nombre
 * largo no lo aplaste.
 */

/** El avatar de una fila: foto si la hay, emoji si lo hay y, si no, la inicial. */
function Avatar({ row, size }: { row: GroupParticipantRow; size: number }) {
    const avatar = row.avatar?.trim();
    const foto = avatar && /^https?:\/\//i.test(avatar) ? avatar : undefined;

    return (
        <View
            className={`shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-container-low`}
            style={{ width: size, height: size }}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
        >
            {foto ? (
                <Image source={{ uri: foto }} className="h-full w-full" resizeMode="cover" />
            ) : (
                <Text style={emojiInCircle(size * 0.46)}>
                    {avatar || row.name.charAt(0).toUpperCase()}
                </Text>
            )}
        </View>
    );
}

/** La fila del móvil (04 · P1): la tarjeta de personas, con una fila por participante. */
function MobileRow({ row, onOpen }: { row: GroupParticipantRow; onOpen: () => void }) {
    return (
        <Pressable
            testID={`grupo-participante-${row.id}`}
            onPress={onOpen}
            accessibilityRole="link"
            accessibilityLabel={participantLabel(row, false)}
            className="min-h-[56px] flex-row items-center gap-3 rounded-[14px] px-1 py-2 active:opacity-90"
        >
            <Avatar row={row} size={48} />

            <View className="min-w-0 flex-1">
                <View className="flex-row items-baseline justify-between gap-2">
                    <Text
                        testID={`grupo-participante-nombre-${row.id}`}
                        className="min-w-0 shrink text-[17px] font-display-extrabold leading-[1.25] text-ink"
                        numberOfLines={1}
                        ellipsizeMode="tail"
                    >
                        {row.name}
                    </Text>
                    <Text
                        testID={`grupo-participante-cuenta-${row.id}`}
                        className={`shrink-0 whitespace-nowrap text-[17px] font-sans-bold leading-[1.25] ${
                            row.isYou ? 'text-primary-dark underline' : 'text-ink-2'
                        }`}
                    >
                        {row.mobileCountLine}
                    </Text>
                </View>

                {row.realName ? (
                    <Text className="text-[17px] font-sans leading-[1.2] text-ink-2" numberOfLines={1}>
                        {row.realName}
                    </Text>
                ) : null}

                <Text className="mt-px text-[17px] font-sans leading-[1.3] text-ink-2" numberOfLines={1}>
                    {row.subline}
                </Text>
            </View>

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

/** La tarjeta del escritorio (04 · D): avatar, nombre, fecha, cuenta y «Ver su lista» al pie. */
function DesktopCard({ row, onOpen }: { row: GroupParticipantRow; onOpen: () => void }) {
    return (
        <Pressable
            testID={`grupo-participante-${row.id}`}
            onPress={onOpen}
            accessibilityRole="link"
            accessibilityLabel={participantLabel(row, true)}
            className="min-h-[48px] rounded-[16px] border-[1.5px] border-border bg-surface-container-lowest p-3.5 shadow-sh-1 active:opacity-90"
        >
            <Avatar row={row} size={56} />
            <Text
                testID={`grupo-participante-nombre-${row.id}`}
                className="mt-2.5 text-[18px] font-display-extrabold leading-[1.25] text-ink"
                numberOfLines={1}
                ellipsizeMode="tail"
            >
                {row.name}
            </Text>
            {row.realName ? (
                <Text className="text-[17px] font-sans leading-[1.2] text-ink-2" numberOfLines={1}>
                    {row.realName}
                </Text>
            ) : null}
            <Text className="mt-1 text-[17px] font-sans leading-[1.3] text-ink-2" numberOfLines={1}>
                {row.subline}
            </Text>
            <Text className="mt-0.5 text-[17px] font-sans-bold leading-[1.3] text-ink" numberOfLines={1}>
                {row.wishCountLine}
            </Text>
            <View className="mt-2 flex-row items-center gap-1 pt-2">
                <Text className="text-[17px] font-display-extrabold leading-[1.25] text-primary-dark">
                    {row.openListAction}
                </Text>
                <AppIcon
                    name="chevron-right"
                    size={18}
                    className="text-primary-dark"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                />
            </View>
        </Pressable>
    );
}

export interface ParticipantListProps {
    participants: readonly GroupParticipantRow[];
    isDesktop?: boolean;
}

/**
 * «Participantes»: una lista en el móvil y una rejilla de tres columnas en escritorio (04 · P1 y
 * D). La navegación la resuelve aquí —es la misma fila quien sabe a quién abre—, no la pantalla.
 */
export function ParticipantList({ participants, isDesktop = false }: ParticipantListProps) {
    const router = useRouter();

    /**
     * Tu fila abre **tu** lista, que en la app es la pestaña de siempre (`?tab=wishlist`, S7); la de
     * los demás, su ficha (`/wishlist/[id]`), como en «Personas» y como hacía esta pantalla.
     */
    const abrirLista = (row: GroupParticipantRow) => {
        if (row.isYou) {
            router.push('/?tab=wishlist');

            return;
        }

        router.push({ pathname: '/wishlist/[id]', params: { id: row.id, name: row.name } });
    };

    if (isDesktop) {
        return (
            <View testID="grupo-participantes-rejilla" className="grid grid-cols-3 gap-3">
                {participants.map((row) => (
                    <DesktopCard key={row.id} row={row} onOpen={() => abrirLista(row)} />
                ))}
            </View>
        );
    }

    return (
        <View
            testID="grupo-participantes-lista"
            className="mt-2 rounded-[20px] border border-border bg-surface-container-lowest px-2.5 py-0.5 shadow-sh-1"
        >
            {participants.map((row, index) => (
                <View
                    key={row.id}
                    className={index === 0 ? '' : 'border-t border-border'}
                >
                    <MobileRow row={row} onOpen={() => abrirLista(row)} />
                </View>
            ))}
        </View>
    );
}
