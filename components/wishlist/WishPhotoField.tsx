import React, { useRef } from 'react';
import { Image, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';

/**
 * «Foto del producto» (S14): la foto que un deseo sigue admitiendo —por enlace y desde la
 * galería— aunque **las listas ya no la pinten**.
 *
 * El artboard `06` no trae este bloque (la foto se había decidido quitar del formulario, L13), y
 * el propietario la recuperó en L15: se adjunta aquí y se ve aquí; en «Mi lista» y en las listas de
 * grupo manda el icono de la categoría, y el detalle del deseo la sigue enseñando.
 *
 * Es una pieza **presentacional** como el resto del formulario: la subida —permisos, bucket
 * `wishlist-images`, brindis— vive en `WishListTab`, que es quien escribe. Aquí sólo se pinta lo
 * que se le pasa y se avisa de lo que el usuario toca. Lo que se ve es lo que se guarda: la misma
 * `image_url` es la vista previa, el campo del enlace y el dato.
 *
 * La forma es la del sistema nuevo (§12.2, S5): campo de 2 px `border-control` y acciones
 * secundarias de contorno, nunca el relleno `primary` de la acción principal.
 */

/**
 * El contorno de 2 px del sistema nuevo para el campo del enlace. Es el mismo `CAMPO` de
 * `WishForm.tsx`; se repite aquí porque este bloque es la unidad que se puede leer sola.
 */
const CAMPO_FOTO =
    'h-14 w-full rounded-[14px] border-2 border-border-control bg-surface-container-lowest px-3.5 text-[17px] font-sans text-ink';

/** Una acción secundaria del bloque: contorno y superficie clara, como «Cancelar» en el pie. */
function FotoAccion({
    label,
    icon,
    onPress,
    disabled,
    accessibilityLabel,
    testID,
}: {
    label: string;
    icon: AppIconName;
    onPress: () => void;
    disabled: boolean;
    accessibilityLabel: string;
    testID: string;
}) {
    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            accessibilityState={{ disabled }}
            testID={testID}
            className={`min-h-[48px] w-full flex-row items-center justify-center gap-2 rounded-full border-2 border-border-strong bg-surface-container-lowest px-4 active:bg-hover-control ${
                disabled ? 'opacity-50' : ''
            }`}
        >
            <AppIcon
                name={icon}
                size={17}
                className="text-ink"
                accessibilityElementsHidden
                importantForAccessibility="no"
            />
            <Text className="text-[17px] font-sans-bold text-ink">{label}</Text>
        </Pressable>
    );
}

export interface WishPhotoFieldProps {
    /** La `image_url` del deseo tal como está ahora: vista previa, campo y dato son el mismo. */
    imageUrl: string;
    onChangeImageUrl: (url: string) => void;
    /** Móvil: abre la galería del sistema. La pantalla pide permiso y sube el archivo. */
    onPickFromGallery: () => void;
    /** Web: ya hay un archivo elegido en el selector; la pantalla lo sube al bucket. */
    onUploadFile: (file: File) => void;
    /** Hay una subida en vuelo: las acciones esperan y guardar no se puede pulsar. */
    uploading: boolean;
    /** El deseo se está guardando: la foto no se cambia a medias. */
    disabled: boolean;
}

export function WishPhotoField({
    imageUrl,
    onChangeImageUrl,
    onPickFromGallery,
    onUploadFile,
    uploading,
    disabled,
}: WishPhotoFieldProps) {
    const inputRef = useRef<HTMLInputElement | null>(null);
    const bloqueado = disabled || uploading;
    const etiquetaSubiendo = uploading ? 'Subiendo la foto del deseo' : null;

    // En web lo que se abre es el diálogo de archivos, no una galería: el mismo botón sirve para
    // «Añadir foto» y «Cambiar» sin dos caminos distintos.
    const pedirFoto = () => {
        if (Platform.OS === 'web') {
            inputRef.current?.click();
            return;
        }
        onPickFromGallery();
    };

    const alElegirArchivo = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        // El valor se vacía para que elegir **el mismo** archivo otra vez vuelva a disparar el cambio.
        event.target.value = '';
        if (file) onUploadFile(file);
    };

    return (
        <View testID="wish-photo-field">
            <Text className="mb-1.5 text-[17px] font-sans-bold leading-[1.25] text-ink">
                Foto del producto
            </Text>

            {imageUrl ? (
                <View className="mb-2 flex-row items-center gap-3">
                    <Image
                        source={{ uri: imageUrl }}
                        testID="wish-photo-preview"
                        accessibilityLabel="Vista previa de la foto del deseo"
                        resizeMode="cover"
                        className="h-24 w-24 shrink-0 rounded-[14px] border border-border-strong bg-surface-container-high"
                    />
                    <View className="min-w-0 flex-1 gap-1.5">
                        <FotoAccion
                            label={uploading ? 'Subiendo…' : 'Cambiar'}
                            icon="image"
                            onPress={pedirFoto}
                            disabled={bloqueado}
                            accessibilityLabel={etiquetaSubiendo ?? 'Cambiar la foto del deseo'}
                            testID="wish-photo-change"
                        />
                        <FotoAccion
                            label="Quitar"
                            icon="x"
                            onPress={() => onChangeImageUrl('')}
                            disabled={bloqueado}
                            accessibilityLabel="Quitar la foto del deseo"
                            testID="wish-photo-remove"
                        />
                    </View>
                </View>
            ) : null}

            <Text className="mb-1.5 text-[17px] font-sans-bold leading-[1.25] text-ink">
                Enlace de la foto (opcional)
            </Text>
            <TextInput
                value={imageUrl}
                onChangeText={onChangeImageUrl}
                placeholder="https://tienda.com/foto.jpg"
                accessibilityLabel="Enlace de la foto (opcional)"
                testID="wish-image-url-input"
                keyboardType="url"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!disabled}
                style={{ fontSize: 17 }}
                className={CAMPO_FOTO}
            />

            {/* El selector nativo del navegador, oculto: lo abre el botón de la foto. */}
            {Platform.OS === 'web' ? (
                <input
                    ref={inputRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={alElegirArchivo}
                    data-testid="wish-image-file-input"
                />
            ) : null}

            {imageUrl ? null : (
                <View className="mt-1.5">
                    <FotoAccion
                        label={uploading ? 'Subiendo…' : 'Añadir foto'}
                        icon="image"
                        onPress={pedirFoto}
                        disabled={bloqueado}
                        accessibilityLabel={etiquetaSubiendo ?? 'Añadir foto del deseo'}
                        testID="wish-photo-add"
                    />
                </View>
            )}
        </View>
    );
}
