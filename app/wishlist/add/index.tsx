import React, { useRef, useState } from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { extractableLink } from '@/lib/link-extraction';
import { requestProductDraft } from '@/lib/extract-product-client';
import { savePendingDraft } from '@/lib/share-draft';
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

/** Se dice la otra salida en el propio error: quien no tiene enlace no sabe que existe el botón. */
const ERROR_SIN_ENLACE = 'Pega un enlace válido o elige «No tengo enlace».';
/** La página no se pudo leer: el enlace no se pierde y se completa a mano (artboard, estado 1). */
const ERROR_PAGINA = 'No pudimos leer esa página. Rellena los datos a mano: el enlace ya está guardado.';
/**
 * La cuota es por usuario, no un problema de la tienda: decir «no pudimos leer la página» haría
 * que el usuario cambiara de enlace en vez de esperar (artboard, estado 3).
 */
const ERROR_CUOTA =
    'Has agotado las lecturas por ahora. Espera unos minutos o rellena el deseo a mano.';

/** El motivo del fallo y el enlace que lo provocó, que es el que conserva [Rellenar a mano]. */
type Fallo = { message: string; link: string };

export default function WishlistAddPage() {
    const router = useRouter();
    // Objetivo de la parada que explica esta pantalla (S3, S7). El bloque que se resalta es el
    // formulario entero: el enlace, los botones y el aviso de lo que ha pasado.
    const objetivoFormulario = useTourTarget('nuevo-deseo-form');
    const [value, setValue] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [failure, setFailure] = useState<Fallo | null>(null);
    const [reading, setReading] = useState(false);
    // Guarda de reentrada: `reading` deshabilita los botones, pero un doble toque puede colarse
    // antes del render. Cada petición gasta cuota del usuario, así que el tope no puede depender
    // solo de la UI.
    const enVuelo = useRef(false);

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

    const aceptar = async () => {
        if (enVuelo.current) return;

        const link = extractableLink(value);
        if (!link) {
            // Sin enlace no hay nada que pedir: ni red ni cuota.
            setFailure(null);
            setError(ERROR_SIN_ENLACE);
            return;
        }

        setError(null);
        setFailure(null);
        enVuelo.current = true;
        setReading(true);

        try {
            const result = await requestProductDraft(link);

            if (result.status === 'ok') {
                savePendingDraft({
                    title: result.draft.title ?? '',
                    priceText: result.draft.priceText ?? '',
                    imageUrl: result.draft.imageUrl ?? '',
                    currency: result.draft.currency,
                    links: [link],
                    read: true,
                });
                volverAlFormulario();
                return;
            }

            setFailure({
                message: result.reason === 'quota-exceeded' ? ERROR_CUOTA : ERROR_PAGINA,
                link,
            });
        } finally {
            // Pase lo que pase el botón se libera: dejar la pantalla bloqueada en «Leyendo» no
            // tiene salida para el usuario.
            enVuelo.current = false;
            setReading(false);
        }
    };

    const sinEnlace = () => {
        // `{}` es un borrador válido: significa «abre el formulario vacío».
        savePendingDraft({});
        volverAlFormulario();
    };

    const rellenarAMano = () => {
        // El enlace nunca se pierde (S2): llega al formulario aunque la página no se haya leído.
        savePendingDraft({ links: failure ? [failure.link] : [] });
        volverAlFormulario();
    };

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

                        <View className="mt-4">
                            <Text className="mb-1.5 text-[17px] font-sans-bold leading-[1.25] text-ink">
                                Enlace de la tienda
                            </Text>
                            <View className="relative">
                                <AppIcon
                                    name="link"
                                    size={20}
                                    className="absolute left-3.5 top-4 z-10 text-ink-2"
                                    accessibilityElementsHidden
                                    importantForAccessibility="no"
                                />
                                <TextInput
                                    className={`h-14 w-full rounded-[14px] border-2 bg-surface-container-lowest pl-[50px] pr-3.5 text-[17px] font-sans text-ink ${
                                        error ? 'border-danger' : 'border-border-control'
                                    }`}
                                    style={{ fontSize: 17 }}
                                    placeholder="https://tienda.com/articulo"
                                    placeholderTextColor="#5C4033"
                                    value={value}
                                    onChangeText={(text) => {
                                        setValue(text);
                                        if (error) setError(null);
                                    }}
                                    keyboardType="url"
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                    accessibilityLabel="Enlace del deseo"
                                    accessibilityInvalid={!!error}
                                    testID="wish-link-input"
                                />
                            </View>
                            <Text className="mt-1.5 text-[16px] leading-[1.35] text-ink-2">
                                Pega el enlace de la ficha del producto.
                            </Text>
                            {error ? (
                                <Text
                                    className="mt-1.5 text-[17px] font-sans-bold leading-[1.3] text-danger"
                                    role="alert"
                                    accessibilityLiveRegion="polite"
                                >
                                    {error}
                                </Text>
                            ) : null}
                        </View>

                        {reading ? (
                            <View
                                testID="wish-add-reading"
                                className="mt-3.5 flex-row items-start gap-3 rounded-[18px] border border-border-strong bg-surface-container-low p-3.5"
                                accessibilityLiveRegion="polite"
                            >
                                <ActivityIndicator size="small" color="#B93D12" style={{ marginTop: 6 }} />
                                <View className="min-w-0 flex-1">
                                    <Text className="text-[18px] font-sans-bold leading-[1.3] text-ink">
                                        Leyendo la página…
                                    </Text>
                                    <Text className="mt-0.5 text-[17px] leading-[1.35] text-ink-2">
                                        Rellenamos el nombre y el precio por ti.
                                    </Text>
                                </View>
                            </View>
                        ) : null}

                        {failure ? (
                            <View
                                className="mt-3.5 flex-row items-start gap-2.5 rounded-[18px] border border-danger-line bg-danger-soft p-3.5"
                                accessibilityLiveRegion="polite"
                            >
                                <AppIcon
                                    name="info"
                                    size={22}
                                    className="mt-0.5 text-danger"
                                    accessibilityElementsHidden
                                    importantForAccessibility="no"
                                />
                                <Text className="min-w-0 flex-1 text-[17px] leading-[1.4] text-ink">
                                    {failure.message}
                                </Text>
                            </View>
                        ) : null}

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
