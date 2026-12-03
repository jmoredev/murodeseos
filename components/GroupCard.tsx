import React, { useState, memo } from 'react';
import { View, Text, Pressable, Image } from 'react-native';
import { useIsDesktop } from '@/lib/use-is-desktop';
// Tipo del evento de `onPress`: `GestureResponderEvent` extiende
// `React.BaseSyntheticEvent`, así que `stopPropagation()` existe tipado —
// sin casts.
import type { GestureResponderEvent } from 'react-native';
import { useRouter } from 'expo-router';
import { emojiInCircle } from '@/lib/circle-glyph-styles';
import { AppIcon } from '@/components/ui/AppIcon';

export interface GroupMember {
    id: string;
    name: string;
    originalName?: string; // Nombre original si tiene apodo
    avatar?: string;
    shirt_size?: string;
    pants_size?: string;
    shoe_size?: string;
    favorite_brands?: string;
    favorite_color?: string;
}

export interface Group {
    id: string;
    name: string;
    icon: string;
    originalName?: string;
    /** Total de personas en el grupo (incluido el usuario actual). `members` solo lista a otros para la vista previa. */
    totalMemberCount?: number;
    members: GroupMember[];
}

interface GroupCardProps {
    group: Group;
    isAdmin?: boolean;
    onShare: (groupId: string) => void;
    onRename?: (groupId: string, currentName: string) => void;
    onDelete?: (groupId: string, groupName: string) => void;
}

/**
 * La tarjeta de un grupo **con sus personas**.
 *
 * Desde T6a la pestaña «Personas» no la usa para sus grupos: la vista «Grupos» pinta filas con el
 * nombre público y sus enlaces (`components/people/GroupRow.tsx`), y el alias de grupo dejó de
 * existir en la interfaz (S17). Esta tarjeta se conserva por lo que **sí** enseña y ninguna fila
 * enseña: los nombres y avatares de las personas del grupo. Hoy la pinta el grupo de ejemplo del
 * tour (`?tab=groups` con el recorrido en marcha), que es justo lo que el guion promete.
 *
 * Lo que se retiró con el alias de grupo: el lápiz de alias de cada persona y el del nombre del
 * grupo, y con ellos los campos de edición en línea. El alias de persona se edita desde su ficha
 * (T6c), que es donde el propietario decidió que vive.
 */
export const GroupCard = memo(function GroupCard({
    group,
    isAdmin,
    onShare,
    onRename,
    onDelete,
}: GroupCardProps) {
    const router = useRouter();
    const [menuOpen, setMenuOpen] = useState(false);

    // Umbral de producto (decisión del propietario, móvil primero): el literal
    // `> 768` estricto vive hoy solo en `lib/use-is-desktop.ts`, del que aquí se
    // lee. El hook se suscribe por su cuenta a los cambios de viewport, así que
    // no inutiliza el `memo`: la memoización compara props y el re-render que
    // necesita la tarjeta llega por la suscripción, sin romper el bail-out de
    // props; un re-render del padre por estado ajeno (p. ej. aliases de
    // GroupsTab) sigue saltándose la tarjeta.
    const isDesktop = useIsDesktop();

    /**
     * `stopPropagation` antes de cada control interno: la tarjeta entera es
     * un `Pressable` (navega a `/groups/<id>`), y cada tap debe hacer exactamente una cosa. Sin esto, un tap en el menú del grupo burbujea al
     * `onPress` de la tarjeta o —peor— aterriza en la fila de miembro que el
     * menú desplegable pisa, navegando a la wishlist de otro (evidencia CI:
     * run 36934213771, tap en «Opciones de grupo» → «Cambiar nombre» terminó
     * en «Lista de Juan Perez»). El card-tap NO afectado: un tap sobre la
     * tarjeta misma (no sobre un control interno) no pasa por estos
     * handlers, burbujea intacto y sigue navegando al detalle del grupo.
     */
    const stopAnd = (fn: () => void) => (event: GestureResponderEvent) => {
        event.stopPropagation();
        fn();
    };

    const handleCardClick = () => {
        router.push(`/groups/${group.id}` as any);
    };

    const handleShareClick = () => {
        onShare(group.id);
    };

    const handleMenuClick = () => {
        setMenuOpen(!menuOpen);
    };

    const handleRenameClick = () => {
        setMenuOpen(false);
        if (onRename) onRename(group.id, group.name);
    };

    const handleDeleteClick = () => {
        setMenuOpen(false);
        if (onDelete) onDelete(group.id, group.name);
    };

    const participantCount = group.totalMemberCount ?? group.members.length;
    const displayMembers = group.members.slice(0, 3);
    const remainingCount = group.members.length - 3;

    // Recuperación de ancho C3 (medición CI run 36968601205, 360×640):
            // con text-xl el nombre del fixture necesita 3 líneas (scrollHeight=84
            // vs clientHeight=57, clamp de 2 líneas = 56px). La fila deja ~56–60px
            // por línea y 2 líneas exigen ≥ ~73px, así que se recupera ancho en
            // móvil SIN tocar clamp, escala tipográfica ni targets táctiles:
            //   - padding interior `p-6` → `p-4 md:p-6`  → +16px al contenido;
            //   - bloque de icono `w-14`/`ml-4` → `w-12`/`ml-3` en móvil → +12px.
            // Aritmética con clases Tailwind + medidas CI: contenido pasa de
            // ~280px (medido CI) a ~296px; columna del nombre pasa de ~104px
            // (~280 − pr-2 8 − icono 72 − columna compartir/menú ≥96, medida CI)
            // a ≥132px y el nombre tras el lápiz (44+4, target táctil intacto)
            // de ~56px a ≥84px por línea → 2 líneas ≥168 ≥ 145px del fixture.
            // Escritorio (≥768px): `md:p-6`, `md:w-14 h-14`, `md:ml-4` — las
            // clases puestas en móvil solo reemplazan las de siempre por debajo
            // de `md`; a ≥768px aplica exactamente las mismas reglas de antes.
    return (
        <Pressable
            onPress={handleCardClick}
            accessibilityRole="button"
            accessibilityLabel={`${group.name}, ${participantCount} participantes`}
            accessibilityHint="Abrir detalle del grupo"
            className="bg-surface-container-lowest rounded-lg p-4 md:p-6 shadow-ambient active:scale-[0.98] transition-all mb-4 flex-1"
        >
            {/* Header en dos filas (U7, opción B del propietario): fila 1 = icono
                + columna de acciones; fila 2 = nombre + contador a ANCHO COMPLETO
                de la tarjeta. En móvil (flex-wrap, el nombre puede encoger) no se
                produce salto de línea: la fila única de siempre. En escritorio el
                nombre pasa a `md:w-full md:order-3`, así que salta a su propia
                línea y las acciones comparten fila con el icono. Así la banda de
                dos columnas (769–1009px) ya no le quita al nombre el icono (72px)
                ni la columna de acciones (116px): a 769px el nombre pasa de ~25px
                a ~220px para un texto de 145px. Coste aceptado: la tarjeta de
                escritorio es más alta (fila propia del nombre). min-w-0 evita
                desbordes. */}
            <View className="flex-row justify-between items-start mb-6 min-w-0 flex-wrap">
                {/* U7: el bloque de icono es hijo directo del header. En
                    escritorio comparte fila 1 con las acciones; en móvil sigue
                    pegado al nombre (fila única de siempre). C3: 56→48 en móvil
                    (+8). El glifo del icono es 30px (`emojiInCircle(30)`) y cabe
                    en la caja de 48 con aire; escritorio: md:w-14/md:h-14 de
                    siempre. */}
                <View className="w-12 h-12 md:w-14 md:h-14 shrink-0 rounded-md bg-surface-container-low items-center justify-center shadow-inner">
                    <Text className="text-3xl" style={emojiInCircle(30)}>
                        {group.icon}
                    </Text>
                </View>
                {/* U7: columna del nombre, hija directa del header. Móvil:
                    `ml-3` + `flex-1` + `pr-2` = fila única de siempre (icono ·
                    nombre · acciones). Escritorio: `md:ml-0 md:mt-3 md:order-3
                    md:w-full` — fila propia a ancho completo, solo con el hueco
                    superior de 12px. min-h-[3.25rem] se conserva SOLO para
                    móvil: alinea la columna del nombre con el icono de 48px en
                    la fila compartida. El `md:min-h-[3.5rem]` anterior era
                    alineación con el icono de 56px y aquí sería tamaño muerto
                    (el nombre ya no comparte fila con el icono; la fila mide lo
                    que piden nombre + contador), así que se elimina. */}
                <View className="ml-3 md:ml-0 md:mt-3 md:order-3 md:w-full md:flex-none flex-1 min-w-0 min-h-[3.25rem] pr-2 md:pr-0">
                        <View className="flex-row items-center min-w-0">
                            <Text
                                className="font-display text-xl text-on-background min-w-0 flex-1 shrink"
                                numberOfLines={isDesktop ? 1 : 2}
                                // En móvil el nombre puede ocupar 2 líneas (decisión del
                                // propietario). El embotellamiento era de ANCHO: con el clamp a 2
                                // líneas el navegador reportaba scrollHeight=84 > clientHeight=57
                                // (3 líneas contra un clamp de 2), así que el arreglo no relaja el
                                // clamp sino que recupera ancho a la fila (padding del marco
                                // p-4 md:p-6, icono w-12 h-12 md:w-14 md:h-14, ml-3): la columna del
                                // nombre pasa a ≥84px por línea → 2 líneas ≥168px ≥145px del
                                // fixture. Escritorio: 1 línea como siempre. Defecto C3.
                                ellipsizeMode="tail"
                            >
                                {group.name}
                            </Text>
                        </View>
                        <Text
                            className="text-xs text-on-surface/70 mt-1 font-sans-bold uppercase tracking-wider leading-tight"
                            numberOfLines={1}
                            ellipsizeMode="tail"
                        >
                            {participantCount} participantes
                        </Text>
                </View>

                {/* U7: columna de acciones sin cambios de tamaño o targets;
                    en escritorio comparte la fila 1 con el icono (el nombre,
                    order-3 y w-full, salta a la fila 2). */}
                <View className="md:w-[7.25rem] shrink-0 flex-row justify-end items-start">
                    <Pressable
                        onPress={stopAnd(handleShareClick)}
                        accessibilityRole="button"
                        accessibilityLabel="Compartir grupo"
                        className="p-3 min-w-[44px] min-h-[44px] rounded-full bg-surface-container-low items-center justify-center mr-2"
                    >
                        {/* text-lg = 18: el tamaño del glifo de compartir anterior. */}
                        <AppIcon name="arrow-up-right" size={18} className="text-on-surface" />
                    </Pressable>

                    {isAdmin ? (
                        <View className="relative">
                            <Pressable
                                onPress={stopAnd(handleMenuClick)}
                                accessibilityRole="button"
                                accessibilityLabel="Opciones de grupo"
                                className="p-3 min-w-[44px] min-h-[44px] rounded-full bg-surface-container-low items-center justify-center"
                            >
                                {/* text-lg = 18: el tamaño del glifo de menú anterior. */}
                                <AppIcon name="more-vertical" size={18} className="text-on-surface" />
                            </Pressable>

                            {menuOpen && (
                                <View className="absolute right-0 top-full mt-2 w-48 bg-surface-container-lowest rounded-2xl shadow-ambient-lg z-30 overflow-hidden gap-1 p-1">
                                    <Pressable
                                        onPress={stopAnd(handleRenameClick)}
                                        className="w-full px-4 py-4 rounded-xl bg-surface-container-low flex-row items-center"
                                    >
                                        <Text className="text-sm font-sans-bold text-on-background ml-2">Cambiar nombre</Text>
                                    </Pressable>
                                    <Pressable
                                        onPress={stopAnd(handleDeleteClick)}
                                        className="w-full px-4 py-4 rounded-xl flex-row items-center active:bg-surface-container-low"
                                    >
                                        <Text className="text-sm font-sans-bold text-primary ml-2">Eliminar grupo</Text>
                                    </Pressable>
                                </View>
                            )}
                        </View>
                    ) : (
                        <View className="w-12 h-12 shrink-0" pointerEvents="none" accessibilityElementsHidden />
                    )}
                </View>
            </View>

            {/* Members List */}
            <View className="space-y-3">
                {displayMembers.map((member) => (
                    <Pressable
                        key={member.id}
                        onPress={stopAnd(() => {
                            router.push({
                                pathname: "/wishlist/[id]",
                                params: { id: member.id, name: member.name }
                            } as any);
                        })}
                        className="flex-row items-center p-2 -m-2 rounded-xl active:bg-surface-container-low transition-colors"
                    >
                        <View className="w-9 h-9 rounded-full bg-surface-container-low overflow-hidden items-center justify-center ring-1 ring-outline-variant/15">
                            {member.avatar && (member.avatar.startsWith('http') || member.avatar.length > 5) ? (
                                <Image source={{ uri: member.avatar }} className="w-full h-full" resizeMode="cover" />
                            ) : (
                                <Text className="font-sans-bold text-on-surface" style={emojiInCircle(18)}>
                                    {member.avatar || member.name.charAt(0).toUpperCase()}
                                </Text>
                            )}
                        </View>

                        <View className="ml-3 flex-1 flex-row items-center min-w-0">
                            <Text className="text-sm font-sans-bold text-on-background min-w-0 shrink" numberOfLines={1}>
                                {member.name}
                            </Text>
                            {member.originalName && (
                                <Text className="ml-2 text-xs text-on-surface/70 italic">
                                    ({member.originalName})
                                </Text>
                            )}
                        </View>
                        <Text className="text-on-surface/70 ml-2">›</Text>
                    </Pressable>
                ))}

                {remainingCount > 0 && (
                    <Text className="text-xs font-sans-bold text-on-surface/70 mt-2 ml-11">
                        + {remainingCount} otros participantes
                    </Text>
                )}
            </View>
        </Pressable>
    );
});
