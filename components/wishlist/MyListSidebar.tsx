import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppIcon } from '@/components/ui/AppIcon';
import { Skeleton } from '@/components/ui/Skeleton';
import { supabase } from '@/lib/supabase';
import {
    MY_LIST_TASTES_EMPTY,
    tasteRows,
    type MyListGroup,
    type MyListTasteSource,
} from '@/lib/wishlist/my-list';

/**
 * La barra lateral de Mi lista en escritorio (05 · escritorio, T4a · S13): «Quién ve tu lista» y
 * «Tus tallas y gustos».
 *
 * Por qué existe: la lista ocupa el ancho del escritorio, y esas dos cosas no son deseos. A la
 * derecha se responde una sola pregunta —quién ve esto— y se recuerda dónde se cambian las tallas.
 *
 * Reglas del tramo que esta pieza hace cumplir:
 *
 * - **Sin tablas nuevas**: los grupos llegan de la consulta que la lista ya hace y las tallas se
 *   leen de `profiles` en **una** consulta, acotada a la persona.
 * - **Sin recuentos inventados**: si el número de participantes no está ya disponible, se nombra el
 *   grupo y no se promete una cifra.
 * - **El emoji del grupo es decorativo** y el nombre es el texto: la fila se lee con el lector de
 *   pantalla sin depender del dibujo.
 * - Si no hay ninguna talla puesta se dice, en vez de dejar la tarjeta en blanco.
 */

export interface MyListSidebarGroup extends MyListGroup {
    /** Emoji del grupo (`groups.icon`); se oculta a quien no ve el dibujo. */
    icon?: string | null;
}

export interface MyListSidebarProps {
    userId: string;
    groups: readonly MyListSidebarGroup[];
}

const COLUMNAS_DE_TALLAS = 'shirt_size, pants_size, shoe_size, favorite_color';

function Tarjeta({ children, labelledBy }: { children: React.ReactNode; labelledBy: string }) {
    return (
        <View
            role="region"
            aria-labelledby={labelledBy}
            className="rounded-[22px] border border-border bg-surface-container-lowest p-4 shadow-sh-1"
        >
            {children}
        </View>
    );
}

export function MyListSidebar({ userId, groups }: MyListSidebarProps) {
    const router = useRouter();
    const [perfil, setPerfil] = useState<MyListTasteSource | null>(null);
    const [cargando, setCargando] = useState(true);
    const [fallo, setFallo] = useState(false);

    useEffect(() => {
        if (!userId) {
            setCargando(false);
            return;
        }

        let cancelado = false;

        void (async () => {
            try {
                const { data, error } = await supabase
                    .from('profiles')
                    .select(COLUMNAS_DE_TALLAS)
                    .eq('id', userId)
                    .maybeSingle();

                if (cancelado) return;
                if (error) throw error;
                setPerfil((data as MyListTasteSource | null) ?? null);
            } catch (error) {
                if (cancelado) return;
                console.error('Error fetching profile sizes:', error);
                setFallo(true);
            } finally {
                if (!cancelado) setCargando(false);
            }
        })();

        return () => {
            cancelado = true;
        };
    }, [userId]);

    const filas = tasteRows(perfil);

    return (
        <View testID="wishlist-sidebar" className="w-[320px] shrink-0 gap-4">
            <Tarjeta labelledBy="wishlist-visibility-title">
                <Text
                    accessibilityRole="header"
                    className="text-[20px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
                >
                    Quién ve tu lista
                </Text>

                {groups.length > 0 ? (
                    <View className="mt-1.5">
                        {groups.map((grupo, indice) => (
                            <View
                                key={grupo.id}
                                className={`flex-row items-center gap-3 py-2.5 ${
                                    indice === groups.length - 1 ? '' : 'border-b border-border'
                                }`}
                            >
                                {grupo.icon ? (
                                    <View className="h-8 w-8 items-center justify-center rounded-full border-2 border-border-strong bg-surface">
                                        <Text
                                            className="text-[15px]"
                                            accessibilityElementsHidden
                                            importantForAccessibility="no-hide-descendants"
                                        >
                                            {grupo.icon}
                                        </Text>
                                    </View>
                                ) : (
                                    <AppIcon
                                        name="users"
                                        size={18}
                                        className="text-ink-2"
                                        accessibilityElementsHidden
                                        importantForAccessibility="no"
                                    />
                                )}
                                <Text className="min-w-0 flex-1 text-[17px] font-sans-bold leading-[1.25] text-ink">
                                    {grupo.name}
                                </Text>
                            </View>
                        ))}
                    </View>
                ) : (
                    <Text className="mt-1.5 text-[17px] leading-[1.35] text-ink-2">
                        Todavía no estás en ningún grupo.
                    </Text>
                )}

                <Text className="mt-2.5 text-[17px] leading-[1.4] text-ink-2">
                    Puedes ocultar un deseo a un grupo al editarlo.
                </Text>
            </Tarjeta>

            <Tarjeta labelledBy="wishlist-tastes-title">
                <Text
                    accessibilityRole="header"
                    className="text-[20px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
                >
                    Tus tallas y gustos
                </Text>

                {cargando ? (
                    <View testID="wishlist-tastes-loading" className="mt-2.5 gap-2">
                        <Skeleton width="70%" height={16} />
                        <Skeleton width="60%" height={16} />
                        <Skeleton width="65%" height={16} />
                    </View>
                ) : fallo ? (
                    <Text className="mt-2 text-[17px] leading-[1.45] text-ink-2">
                        No pudimos cargar tus tallas.
                    </Text>
                ) : filas.length > 0 ? (
                    <View className="mt-2">
                        {filas.map((fila) => (
                            <View
                                key={fila.label}
                                className="flex-row items-baseline justify-between gap-3 py-1"
                            >
                                <Text className="text-[17px] leading-[1.35] text-ink-2">{fila.label}</Text>
                                <Text className="text-[17px] font-sans-bold leading-[1.35] text-ink">
                                    {fila.value}
                                </Text>
                            </View>
                        ))}
                    </View>
                ) : (
                    <Text className="mt-2 text-[17px] leading-[1.45] text-ink-2">
                        {MY_LIST_TASTES_EMPTY}
                    </Text>
                )}

                <Pressable
                    onPress={() => router.push('/profile/tallas' as any)}
                    accessibilityRole="link"
                    className="mt-1 min-h-[44px] justify-center"
                >
                    <Text className="text-[17px] font-sans-bold text-primary-dark underline">
                        Editar en tu perfil
                    </Text>
                </Pressable>
            </Tarjeta>
        </View>
    );
}
