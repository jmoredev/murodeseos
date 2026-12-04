import { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { joinGroup } from '@/lib/group-utils';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { useTourTarget } from '@/components/tour/TourTargetProvider';

export default function JoinGroupPage() {
    const router = useRouter();
    // Objetivo de la parada que explica el código de invitación (S3, S7): la tarjeta que contiene el
    // campo y el botón de unirse.
    const objetivoFormulario = useTourTarget('unirse-form');
    const { code: initialCode } = useLocalSearchParams();
    const [code, setCode] = useState((initialCode as string) || '');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    /**
     * «Volver» de la cabecera, a la pestaña de siempre.
     *
     * Desde T6b esta ruta ya no se abre con el botón de la pestaña —que ahora abre la hoja
     * `components/people/JoinGroupSheet.tsx`—: se llega por su dirección, que es la de los enlaces de
     * invitación. Y así hay dos formas de llegar: desde la app (hay historial detrás) o como primera
     * pantalla (un enlace abierto en una pestaña nueva, un `page.goto`), donde `router.back()` no
     * tiene a dónde volver: React Navigation avisa de un `GO_BACK` sin atender y el botón no hace
     * nada.
     *
     * La salida es la misma que la de «‹ Perfil» (`components/profile/useProfileRoute.ts`): un
     * `dismissTo` al índice de la pestaña, que descarta pantallas hasta ella si está en el historial
     * —volver a lo de siempre— y, si no está, la pone en su lugar. Nadie se queda encerrado en la
     * pantalla de invitación.
     */
    const volver = () => {
        router.dismissTo('/?tab=groups' as never);
    };

    const handleJoin = async () => {
        if (!code.trim()) {
            setError('Debes introducir un código de grupo');
            return;
        }

        setLoading(true);
        setError('');

        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('No se encontró el usuario');

            await joinGroup({
                groupCode: code.trim(),
                userId: user.id
            });

            router.replace('/');
        } catch (err: any) {
            console.error('Error joining group:', err);
            setError(err.message || 'Error al unirse al grupo');
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView className="flex-1 bg-surface">
            <View className="px-6 py-4 flex-row items-center justify-between bg-surface-container-low">
                <Pressable onPress={volver} accessibilityLabel="Volver" className="p-2">
                    <Text className="text-primary font-sans-bold">Volver</Text>
                </Pressable>
                <Text className="text-lg font-display text-on-background">Unirse a un grupo</Text>
                <View className="w-10" />
            </View>

            <ScrollView className="flex-1 p-6">
                <View className="items-center mb-8">
                    <View className="w-24 h-24 bg-surface-container-low rounded-full items-center justify-center shadow-ambient">
                        <Text className="text-5xl">🔑</Text>
                    </View>
                    <Text className="mt-4 text-on-background font-sans-bold text-xl">¿Tienes un código?</Text>
                    <Text className="text-on-surface/70 text-center text-sm mt-2 px-6 font-sans">
                        Introduce el código que te han compartido para unirte al grupo.
                    </Text>
                </View>

                <View className="space-y-6" {...objetivoFormulario}>
                    <View>
                        <Text className="text-sm font-sans-semibold text-on-background mb-2">Código del grupo</Text>
                        <TextInput
                            value={code}
                            onChangeText={(val) => setCode(val.toUpperCase())}
                            placeholder="Ej: AB12C3"
                            placeholderTextColor="#5C4033"
                            maxLength={8}
                            autoCapitalize="characters"
                            className="bg-surface-container-highest p-4 rounded-2xl text-center text-2xl font-sans-bold text-primary tracking-widest"
                        />
                    </View>

                    {error ? (
                        <View className="bg-primary/10 p-4 rounded-xl ring-1 ring-primary/20">
                            <Text className="text-primary text-sm text-center font-sans-medium">{error}</Text>
                        </View>
                    ) : null}

                    <PrimaryButton
                        onPress={handleJoin}
                        disabled={loading}
                        textClassName="text-on-primary font-sans-bold text-lg"
                        accessibilityLabel="Unirse al grupo"
                    >
                        {loading ? (
                            <ActivityIndicator color="#FFFFFF" />
                        ) : (
                            'Unirse al grupo'
                        )}
                    </PrimaryButton>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
