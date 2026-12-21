import React, { useRef, useState } from 'react';
import { ActivityIndicator, Text, TextInput, View } from 'react-native';
import { extractableLink } from '@/lib/link-extraction';
import { requestProductDraft } from '@/lib/extract-product-client';
import { savePendingDraft } from '@/lib/share-draft';
import { AppIcon } from '@/components/ui/AppIcon';

/**
 * El lector de enlaces que comparten «Nuevo deseo» (`/wishlist/add`) y «Tu primer deseo»
 * (`/onboarding/primer-deseo`, artboard 02 · 1d, T10c2).
 *
 * Las dos pantallas preguntan una sola cosa antes del formulario: o hay enlace (y se lee), o no
 * lo hay (y el formulario se abre vacío). Lo que deciden se deja como borrador pendiente
 * (`savePendingDraft`) y la lista de deseos lo consume al recibir el foco, así que el formulario
 * no cambia de comportamiento. Cada pantalla sólo dice **adónde** se vuelve (`onDone`).
 *
 * Nunca deja al usuario sin formulario: si la página no se puede leer, se queda con el motivo y
 * [Rellenar a mano], que conserva el enlace (S2 y S5 de `odd/tasks/compartir-producto.md`).
 */

/** Se dice la otra salida en el propio error: quien no tiene enlace no sabe que existe el botón. */
export const ERROR_SIN_ENLACE = 'Pega un enlace válido o elige «No tengo enlace».';
/** La página no se pudo leer: el enlace no se pierde y se completa a mano (artboard, estado 1). */
export const ERROR_PAGINA = 'No pudimos leer esa página. Rellena los datos a mano: el enlace ya está guardado.';
/**
 * La cuota es por usuario, no un problema de la tienda: decir «no pudimos leer la página» haría
 * que el usuario cambiara de enlace en vez de esperar (artboard, estado 3).
 */
export const ERROR_CUOTA =
    'Has agotado las lecturas por ahora. Espera unos minutos o rellena el deseo a mano.';

/** El motivo del fallo y el enlace que lo provocó, que es el que conserva [Rellenar a mano]. */
type Fallo = { message: string; link: string };

export type WishLinkReader = {
    value: string;
    setValue: (text: string) => void;
    error: string | null;
    failure: Fallo | null;
    reading: boolean;
    /** Lee el enlace escrito y, si la página se lee, deja el borrador y llama a `onDone`. */
    leer: () => Promise<void>;
    /** Formulario vacío: `{}` es un borrador válido. */
    sinEnlace: () => void;
    /** Tras un fallo: el formulario se abre con el enlace, sin datos leídos. */
    rellenarAMano: () => void;
};

export function useWishLinkReader(onDone: () => void): WishLinkReader {
    const [value, setRawValue] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [failure, setFailure] = useState<Fallo | null>(null);
    const [reading, setReading] = useState(false);
    // Guarda de reentrada: `reading` deshabilita los botones, pero un doble toque puede colarse
    // antes del render. Cada petición gasta cuota del usuario, así que el tope no puede depender
    // solo de la UI.
    const enVuelo = useRef(false);

    const setValue = (text: string) => {
        setRawValue(text);
        if (error) setError(null);
    };

    const leer = async () => {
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
                onDone();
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
        savePendingDraft({});
        onDone();
    };

    const rellenarAMano = () => {
        // El enlace nunca se pierde (S2): llega al formulario aunque la página no se haya leído.
        savePendingDraft({ links: failure ? [failure.link] : [] });
        onDone();
    };

    return { value, setValue, error, failure, reading, leer, sinEnlace, rellenarAMano };
}

/** El campo del enlace con su ayuda, su error, el «Leyendo la página…» y el motivo del fallo. */
export function WishLinkField({ reader, helper }: { reader: WishLinkReader; helper: string }) {
    const { value, setValue, error, failure, reading } = reader;
    return (
        <>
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
                        onChangeText={setValue}
                        keyboardType="url"
                        autoCapitalize="none"
                        autoCorrect={false}
                        accessibilityLabel="Enlace del deseo"
                        accessibilityInvalid={!!error}
                        testID="wish-link-input"
                    />
                </View>
                <Text className="mt-1.5 text-[16px] leading-[1.35] text-ink-2">{helper}</Text>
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
        </>
    );
}
