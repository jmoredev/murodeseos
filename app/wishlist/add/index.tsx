import React from 'react';
import {
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    Text,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useWishLinkReader, WishLinkField } from '@/components/wishlist/WishLinkReader';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { useTourTarget } from '@/components/tour/TourTargetProvider';

/**
 * La pantalla que hay **antes** del formulario cuando el deseo se crea desde el «+»
 * (artboard `06-formulario-deseo.html`, pantalla 1: «Leyendo el enlace»).
 *
 * Existe porque hay dos formas de llegar al formulario y solo una trae la página del producto:
 * el compartir del sistema ya sabe cuál es el enlace, pero el «+» no. En vez de abrir un
 * formulario vacío y preguntar el enlace dentro, se pregunta aquí una sola cosa y se decide
 * antes de abrir: o hay enlace (y se lee), o no lo hay (y el formulario se abre vacío, igual que
 * siempre). El formulario no cambia de comportamiento.
 *
 * Nunca deja al usuario sin formulario: si la página no se puede leer, se queda con el motivo y
 * [Rellenar a mano], que conserva el enlace (S2 y S5 de `odd/tasks/compartir-producto.md`).
 */

export default function WishlistAddPage() {
    const router = useRouter();
    // Objetivo de la parada que explica esta pantalla (S3, S7). El bloque que se resalta es el
    // formulario entero: el enlace, los botones y el aviso de lo que ha pasado.
    const objetivoFormulario = useTourTarget('nuevo-deseo-form');

    const volverAlFormulario = () => {
        // Se vuelve **andando para atrás**, a la lista que ya está montada. `replace('/?tab=wishlist')`
        // sobre la ruta del índice monta una segunda copia de la lista encima de la que ya estaba
        // viva: dos documentos de tarjetas, dos fetches y dos suscripciones, y el usuario acaba
        // viendo (y midiendo) nodos de una copia que no es la que tiene delante.
        // El respaldo es para el enlace directo a `/wishlist/add`, donde no hay nada detrás.
        if (router.canGoBack()) {
            router.back();
            return;
        }
        router.replace('/?tab=wishlist');
    };
    // El lector compartido con «Tu primer deseo» (T10c2): deja el borrador y vuelve a la lista.
    const lector = useWishLinkReader(volverAlFormulario);
    const { failure, reading, leer: aceptar, sinEnlace, rellenarAMano } = lector;

    return (
        <SafeAreaView className="flex-1 bg-surface">
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
                <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 16 }}>
                    <View className="w-full max-w-[560px] self-center" {...objetivoFormulario}>
                        {/* Cabecera del artboard: volver y el nombre del formulario. */}
                        <View className="flex-row items-center gap-2">
                            <Pressable
                                onPress={volverAlFormulario}
                                accessibilityRole="button"
                                accessibilityLabel="Cancelar"
                                className="min-h-[44px] flex-row items-center gap-1 rounded-full pr-2 active:opacity-80"
                            >
                                <AppIcon name="arrow-left" size={20} className="text-ink" />
                                <Text className="text-[17px] font-sans-bold text-ink">Cancelar</Text>
                            </Pressable>
                            <Text
                                accessibilityRole="header"
                                className="min-w-0 flex-1 text-[25px] font-display-extrabold leading-[1.15] tracking-[-0.02em] text-ink"
                            >
                                Nuevo deseo
                            </Text>
                        </View>

                        <Text className="mt-2 text-[17px] leading-[1.35] text-ink-2">
                            Pega el enlace de la tienda y repasamos lo que la app ya ha rellenado.
                        </Text>

                        <WishLinkField reader={lector} helper="Pega el enlace de la ficha del producto." />

                        <View className="mt-5 gap-1.5">
                            <PrimaryButton
                                onPress={aceptar}
                                disabled={reading}
                                accessibilityLabel="Aceptar"
                                testID="wish-add-accept"
                                className="rounded-[14px]"
                            >
                                <Text className="text-[17px] font-sans-bold text-on-primary">
                                    {reading ? 'Leyendo…' : 'Aceptar'}
                                </Text>
                            </PrimaryButton>

                            <Text className="text-center text-[16px] leading-[1.35] text-ink-2">
                                Suele tardar un par de segundos.
                            </Text>

                            {failure ? (
                                <Pressable
                                    onPress={rellenarAMano}
                                    accessibilityRole="button"
                                    accessibilityLabel="Rellenar a mano"
                                    className="min-h-[48px] w-full flex-row items-center justify-center rounded-full border-2 border-border-strong bg-surface-container-lowest px-4 active:bg-hover-control"
                                >
                                    <Text className="text-[17px] font-sans-bold text-ink">Rellenar a mano</Text>
                                </Pressable>
                            ) : null}

                            <Pressable
                                onPress={sinEnlace}
                                disabled={reading}
                                accessibilityRole="button"
                                accessibilityLabel="No tengo enlace"
                                accessibilityState={{ disabled: reading }}
                                className={`min-h-[48px] w-full flex-row items-center justify-center gap-1.5 rounded-[14px] px-3 active:bg-primary-soft ${
                                    reading ? 'opacity-50' : ''
                                }`}
                            >
                                <Text className="text-[16px] font-sans-bold text-primary-dark underline">
                                    No tengo enlace: lo escribo yo
                                </Text>
                            </Pressable>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
