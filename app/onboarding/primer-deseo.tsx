import React from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { firstParam } from '@/lib/auth/next';
import { useWishLinkReader, WishLinkField } from '@/components/wishlist/WishLinkReader';
import { PrimaryButton } from '@/components/ui/PrimaryButton';

/**
 * «Tu primer deseo» (artboard `02-personas-primero.html`, pantalla 1d; T10c2, S27).
 *
 * Es el final del alta: el perfil (`/profile/setup`) trae aquí a quien no viene de una invitación
 * y todavía no tiene deseos, tanto justo después de registrarse como en el primer inicio de
 * sesión tras confirmar el correo (las dos entradas pasan por el perfil). No hace falta ninguna
 * marca para no repetirla: el perfil sólo se pide mientras está incompleto, así que al salir de
 * aquí por cualquier camino no se vuelve a ver.
 *
 * Usa el mismo lector que «Nuevo deseo»: lo leído queda como borrador pendiente y la lista de
 * deseos lo abre en el formulario al recibir el foco. El nombre y el dibujo llegan por la ruta;
 * sin ellos se saluda igual, sin inventar nada.
 */
export default function PrimerDeseoPage() {
    const router = useRouter();
    const params = useLocalSearchParams<{ nombre?: string | string[]; dibujo?: string | string[] }>();
    const nombre = firstParam(params.nombre)?.trim();
    const dibujo = firstParam(params.dibujo)?.trim();
    const saludo = `¡Listo${nombre ? `, ${nombre}` : ''}!${dibujo ? ` ${dibujo}` : ''}`;

    // `replace`: el alta queda detrás y «atrás» no debe volver a ella.
    const lector = useWishLinkReader(() => router.replace('/?tab=wishlist' as never));
    const { failure, reading, leer, sinEnlace, rellenarAMano } = lector;

    return (
        <SafeAreaView className="flex-1 bg-surface">
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
                <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 16 }}>
                    <View className="w-full max-w-[560px] self-center pt-4">
                        <Text
                            accessibilityRole="header"
                            className="text-[28px] font-display-extrabold leading-[1.15] tracking-[-0.02em] text-ink"
                        >
                            {saludo}
                        </Text>
                        <Text className="mt-2 text-[17px] leading-[1.35] text-ink-2">
                            Ahora apunta lo primero que te gustaría recibir.
                        </Text>

                        <WishLinkField
                            reader={lector}
                            helper="Leemos la página y rellenamos por ti el nombre, el precio y la categoría."
                        />

                        <View className="mt-5 gap-1.5">
                            <PrimaryButton
                                onPress={leer}
                                disabled={reading}
                                accessibilityLabel="Leer el enlace"
                                testID="first-wish-read"
                                className="rounded-[14px]"
                            >
                                <Text className="text-[17px] font-sans-bold text-on-primary">
                                    {reading ? 'Leyendo…' : 'Leer el enlace'}
                                </Text>
                            </PrimaryButton>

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
                                accessibilityLabel="No tengo enlace: lo escribo yo"
                                accessibilityState={{ disabled: reading }}
                                testID="first-wish-no-link"
                                className={`min-h-[48px] w-full flex-row items-center justify-center rounded-[14px] px-3 active:bg-primary-soft ${
                                    reading ? 'opacity-50' : ''
                                }`}
                            >
                                <Text className="text-[16px] font-sans-bold text-primary-dark underline">
                                    No tengo enlace: lo escribo yo
                                </Text>
                            </Pressable>

                            <Pressable
                                onPress={() => router.replace('/')}
                                disabled={reading}
                                accessibilityRole="button"
                                accessibilityLabel="Hacerlo más tarde · Ir al inicio"
                                accessibilityState={{ disabled: reading }}
                                testID="first-wish-later"
                                className="min-h-[48px] w-full flex-row items-center justify-center rounded-[14px] px-3 active:bg-hover-control"
                            >
                                <Text className="text-[16px] font-sans-bold text-ink-2">
                                    Hacerlo más tarde · Ir al inicio
                                </Text>
                            </Pressable>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
