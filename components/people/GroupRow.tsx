import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppIcon } from '@/components/ui/AppIcon';
import { emojiInCircle } from '@/lib/circle-glyph-styles';
import { groupMetaLine } from '@/lib/people/personas';
import type { GroupRow as GroupRowData } from '@/lib/people/load';

/**
 * Una fila de la vista «Grupos» (07 · P2, P3, D1 · T6a · S17).
 *
 * Lo que cambia frente a la tarjeta de siempre (`components/GroupCard.tsx`):
 *
 * - **El nombre es el público** (`groups.name`): el alias privado de grupo
 *   (`group_members.group_alias`) ya no se lee ni se edita en ninguna parte de la interfaz (S17).
 * - **La fila entera se abre**: lleva a la ficha del grupo y dice cuántas personas sois y si
 *   administras tú («6 personas · administras tú»), **sin** la línea «entraste con un código», que
 *   no se guarda (S17).
 * - **Los controles de administración siguen fuera de la fila y siguen funcionando**: compartir y el
 *   menú de siempre («Cambiar nombre», «Eliminar grupo»), porque la ficha del grupo es T7 y hasta
 *   entonces no hay otro sitio donde hacerlo. Sólo desaparece el lápiz del alias de grupo, que ya no
 *   existe, y el renombrado pasa por el menú en vez de por un diálogo propio de la tarjeta.
 * - **El menú se cierra solo**: al tocar fuera y con Escape en web, y si la fila desaparece con él
 *   abierto. Sin eso `menuOpen` y la capa que la pestaña sube con `onMenuOpenChange` se quedaban
 *   arriba: la lista seguía en una capa de 60 que nadie iba a bajar.
 */

export interface GroupRowProps {
    group: GroupRowData;
    onShare?: (groupId: string) => void;
    onRename?: (groupId: string, currentName: string) => void;
    onDelete?: (groupId: string, groupName: string) => void;
    /**
     * Avisa de que el menú de la fila se abrió o se cerró. Quien pinta la lista lo necesita para
     * subir **su** capa: cada `View` de React Native Web es un contexto de apilado propio
     * (`position: relative` + `z-index: 0`), así que el `zIndex` de la fila sólo compite dentro de
     * la lista y no puede ganar al bloque de acciones que viene después en el DOM.
     */
    onMenuOpenChange?: (open: boolean) => void;
    /** Sin tour no hay ficha que abrir para un grupo de ejemplo: la fila se pinta pero no navega. */
    interactive?: boolean;
}

export function GroupRow({ group, onShare, onRename, onDelete, onMenuOpenChange, interactive = true }: GroupRowProps) {
    const router = useRouter();
    const [menuOpen, setMenuOpen] = useState(false);
    const fila = useRef<View>(null);
    /** El último estado del menú, para el cierre del desmontaje (el efecto de abajo no depende de él). */
    const menuAbierto = useRef(false);

    useEffect(() => {
        menuAbierto.current = menuOpen;
    }, [menuOpen]);

    /**
     * Si la fila se va con el menú abierto (se borra el grupo, cambia de vista, se desmonta la
     * pestaña), la pestaña se queda con la capa subida y su `groupMenuOpen` en `true` para siempre:
     * se avisa del cierre al desmontar. Sólo el desmontaje: cerrar el menú a mano ya avisa por
     * `cambiarMenu`.
     */
    useEffect(
        () => () => {
            if (menuAbierto.current) onMenuOpenChange?.(false);
        },
        [onMenuOpenChange],
    );

    /**
     * Un toque fuera del menú (o Escape, en web) lo cierra. El oyente es del documento porque el
     * toque «fuera» aterriza en otro hermano —otra fila, el bloque de acciones, la cabecera—, no en
     * un ancestro de esta fila. En nativo no hay documento: allí el menú se cierra con su disparador
     * y con el aviso de desmontaje de arriba.
     */
    useEffect(() => {
        if (!menuOpen || Platform.OS !== 'web' || typeof document === 'undefined') return;

        const cerrar = () => {
            setMenuOpen(false);
            onMenuOpenChange?.(false);
        };
        const dentroDeLaFila = (target: EventTarget | null) => {
            const nodo = fila.current as unknown as Node | null;

            return !!nodo && !!target && typeof (target as Node).nodeType === 'number' && nodo.contains(target as Node);
        };
        const alPulsarFuera = (event: MouseEvent | TouchEvent) => {
            if (dentroDeLaFila(event.target)) return;
            cerrar();
        };
        const alTeclear = (event: KeyboardEvent) => {
            if (event.key === 'Escape') cerrar();
        };

        document.addEventListener('mousedown', alPulsarFuera);
        document.addEventListener('touchstart', alPulsarFuera);
        document.addEventListener('keydown', alTeclear);

        return () => {
            document.removeEventListener('mousedown', alPulsarFuera);
            document.removeEventListener('touchstart', alPulsarFuera);
            document.removeEventListener('keydown', alTeclear);
        };
    }, [menuOpen, onMenuOpenChange]);

    const abrirFicha = () => {
        if (!interactive) return;
        router.push(`/groups/${group.id}` as never);
    };

    const cambiarMenu = (abierto: boolean) => {
        setMenuOpen(abierto);
        onMenuOpenChange?.(abierto);
    };

    return (
        <View
            ref={fila}
            testID={`group-item-${group.id}`}
            className="flex-row items-center gap-1 border-t border-border first:border-t-0"
            // El menú se abre **sobre la fila de abajo**, que es otro botón hermano: sin subir la
            // fila entera a una capa propia, esa fila se queda con los toques y «Cambiar nombre»
            // no se puede pulsar (medido en móvil a 360 px).
            style={{ position: 'relative', zIndex: menuOpen ? 50 : 0 }}
        >
            <Pressable
                testID={`group-row-${group.id}`}
                onPress={abrirFicha}
                // `button` y no `link` a propósito: la fila lleva dentro sus propios controles
                // (compartir y el menú), y un enlace no puede contener botones.
                accessibilityRole="button"
                accessibilityLabel={`${group.name}, ${group.memberCount} participantes`}
                className="min-h-[56px] flex-1 flex-row items-center gap-3 rounded-[14px] px-1.5 py-1.5 hover-row active:opacity-90"
            >
                <View
                    className="h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border border-border bg-surface-container-low"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                >
                    <Text className="text-[24px] leading-[28px]" style={emojiInCircle(22)}>
                        {group.icon}
                    </Text>
                </View>
                <View className="min-w-0 flex-1">
                    <Text
                        className="text-[18px] font-display-extrabold leading-[1.25] text-ink"
                        numberOfLines={2}
                        ellipsizeMode="tail"
                    >
                        {group.name}
                    </Text>
                    {/* Sin clamp: «6 personas · administras tú» no cabe en una línea en la columna
                        de 340 px de D1 ni en la banda de dos columnas, y cortarlo con puntos
                        suspensivos esconde justo lo que la fila tiene que decir. Se parte en dos
                        líneas antes que truncarse. */}
                    <Text
                        testID={`group-meta-${group.id}`}
                        className="text-[16px] leading-[1.3] text-ink-2"
                    >
                        {groupMetaLine(group.memberCount, group.isAdmin)}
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

            {onShare ? (
                <Pressable
                    onPress={() => onShare(group.id)}
                    accessibilityRole="button"
                    accessibilityLabel="Compartir grupo"
                    className="ml-1 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-surface-container-low"
                >
                    <AppIcon name="arrow-up-right" size={18} className="text-ink" />
                </Pressable>
            ) : null}

            {onRename || onDelete ? (
                // `zIndex` explícito: el menú se abre en absoluto **sobre la fila**, que es un
                // botón hermano. Sin capa propia, la fila se queda con los toques y «Cambiar
                // nombre» no se puede pulsar (medido en móvil a 360 px).
                <View className="relative shrink-0">
                    <Pressable
                        onPress={() => cambiarMenu(!menuOpen)}
                        accessibilityRole="button"
                        accessibilityLabel="Opciones de grupo"
                        accessibilityState={{ expanded: menuOpen }}
                        className="min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-surface-container-low"
                    >
                        <AppIcon name="more-vertical" size={18} className="text-ink" />
                    </Pressable>

                    {menuOpen ? (
                        <View className="absolute right-0 top-full mt-2 w-48 gap-1 overflow-hidden rounded-2xl bg-surface-container-lowest p-1 shadow-ambient-lg">
                            {onRename ? (
                                <Pressable
                                    onPress={() => {
                                        cambiarMenu(false);
                                        onRename(group.id, group.name);
                                    }}
                                    accessibilityRole="button"
                                    accessibilityLabel="Cambiar nombre"
                                    className="w-full flex-row items-center rounded-xl bg-surface-container-low px-4 py-4"
                                >
                                    <Text className="ml-2 text-sm font-sans-bold text-on-background">
                                        Cambiar nombre
                                    </Text>
                                </Pressable>
                            ) : null}
                            {onDelete ? (
                                <Pressable
                                    onPress={() => {
                                        cambiarMenu(false);
                                        onDelete(group.id, group.name);
                                    }}
                                    accessibilityRole="button"
                                    accessibilityLabel="Eliminar grupo"
                                    className="w-full flex-row items-center rounded-xl px-4 py-4 active:bg-surface-container-low"
                                >
                                    <Text className="ml-2 text-sm font-sans-bold text-primary">
                                        Eliminar grupo
                                    </Text>
                                </Pressable>
                            ) : null}
                        </View>
                    ) : null}
                </View>
            ) : null}
        </View>
    );
}
