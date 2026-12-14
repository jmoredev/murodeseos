import React, { useState } from 'react';
import {
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from '@/components/ui/AppIcon';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ProfileSelect } from '@/components/profile/ProfileSelect';
import { MyWishCard, WishHearts } from '@/components/wishlist/MyWishCard';
import { CategoryPicker } from '@/components/wishlist/CategoryPicker';
import { CategoryTile } from '@/components/wishlist/CategoryIcon';
import { WishPhotoField } from '@/components/wishlist/WishPhotoField';
import type { GiftItem, Priority } from '@/components/WishlistCard';
import { parsePriceInput } from '@/lib/format-price';
import { useKeyboardInset } from '@/lib/use-keyboard-inset';
import { categoryMeta, type WishCategory } from '@/lib/wishlist/category';
import { priorityHearts, priorityWords, visibilityLine } from '@/lib/wishlist/my-list';
import {
    MAX_WISH_LINKS,
    WISH_CATEGORY_CHANGE,
    WISH_CATEGORY_LABEL,
    WISH_PRICE_HINT,
    WISH_TITLE_LABEL,
    groupVisibilityWord,
    visibilityHint,
    wishCategoryHelp,
    wishFormCanAddLink,
    wishFormLinkHost,
    wishFormLinksForSave,
    type WishFormGroup,
} from '@/lib/wishlist/wish-form';

/**
 * El formulario de un deseo (artboard `06-formulario-deseo.html`), para añadir y para editar.
 *
 * Es una pieza **presentacional**: los datos, el guardado, el borrado y los flujos de borrador
 * (compartir y `/wishlist/add`) viven en `WishListTab`, que es quien escribe en la base. Aquí sólo
 * se pinta lo que se le pasa y se avisa de lo que el usuario toca, porque el mismo formulario
 * tiene que servir a las dos formas del artboard (pantalla completa en móvil y ventana centrada
 * sobre «Mi lista» en escritorio) sin duplicar campos ni copy.
 *
 * Lo que cambia respecto al formulario de antes:
 *
 * - **La foto del producto vuelve** (S14, L15), después de «Enlaces de la tienda»: se adjunta por
 *   enlace o desde la galería —en web, el selector de archivos— sobre `image_url` y el
 *   almacenamiento `wishlist-images` de siempre, con vista previa, «Cambiar» y «Quitar». Las
 *   listas no la pintan (la tarjeta de «Mi lista» usa el icono) y el detalle sí. Lo que el bloque
 *   enseña es lo que se guarda: quitarla la deja vacía, y no tocarla conserva la que había.
 * - **La ilusión se dice con palabras** («Un detalle / Me gustaría / Me hace mucha ilusión») sobre
 *   `priority`, con los mismos corazones que la tarjeta.
 * - **«¿Quién puede verlo?» en todas las plataformas** (S12), con radios y, en «Solo algunos
 *   grupos», cada grupo diciendo «Lo verá» o «No lo verá». Se sigue guardando en
 *   `excluded_group_ids`: un grupo nuevo ve el deseo salvo que se le excluya.
 * - **Varios enlaces** (S13): hasta cinco, normalizados y sin repetidos al guardar. La tarjeta
 *   sólo pinta uno, y la vista previa de escritorio lo dice con palabras.
 * - **«Borrar este deseo»** sólo al editar, al final y separado: no se puede borrar lo que aún no
 *   existe. La confirmación la pone la pantalla (`ConfirmModal`, T4a).
 * - **La categoría** (T9b2 · S24, S25) va **entre el título y el precio**, como en el artboard: la
 *   etiqueta «Categoría», el nombre y «Cambiar», que abre las doce (`CategoryPicker`). La línea de
 *   ayuda («Elegida a partir del título») la decide `wishCategoryHelp`: la pantalla le pasa si el
 *   usuario tocó el selector en esta sesión, porque la regla del título la lleva ella.
 */

/** Las monedas del formulario. La última **borra** la moneda (`NULL`), que es distinto de EUR. */
export const WISH_CURRENCIES: readonly { value: string; label: string }[] = [
    { value: 'EUR', label: '€ EUR' },
    { value: 'USD', label: 'US$' },
    { value: 'GBP', label: '£' },
    { value: 'ARS', label: 'ARS' },
    { value: 'MXN', label: 'MXN' },
    { value: '', label: 'Sin moneda' },
];

/** Las tres ilusiones, en el orden del artboard. */
const ILUSIONES: readonly Priority[] = ['low', 'medium', 'high'];

/** Lo que se edita en el formulario. El precio vive aparte, como texto que se está tecleando. */
export interface WishFormFields {
    title: string;
    notes: string;
    priority: Priority;
    /** Código ISO de la moneda; `''` es «Sin moneda» (se guarda `NULL`). */
    currency: string;
    links: string[];
    excludedGroupIds: string[];
    /** La foto del deseo: la que ya tenía, la que trajo la extracción o la que se acaba de poner. */
    imageUrl?: string;
    /** Una de las 12 claves de §9.1; nunca vacía (S24: «Otro regalo» por defecto). */
    category: WishCategory;
}

export interface WishFormProps {
    visible: boolean;
    /** `new` = «Nuevo deseo / Guardar deseo»; `edit` = «Editar deseo / Guardar cambios». */
    mode: 'new' | 'edit';
    isDesktop: boolean;
    fields: WishFormFields;
    onChange: (patch: Partial<WishFormFields>) => void;
    priceInput: string;
    onPriceInputChange: (text: string) => void;
    priceError: string | null;
    groups: readonly WishFormGroup[];
    /** Dominio del que se rellenó el deseo; `null` = nada se acaba de leer. */
    prefilledFrom: string | null;
    /** El usuario eligió la categoría con «Cambiar» en esta sesión: el título ya no la adivina. */
    categoryPicked: boolean;
    /** La categoría elegida en la hoja de las doce. */
    onPickCategory: (category: WishCategory) => void;
    saving: boolean;
    /** Hay una foto subiendo: guardar espera a que termine (S14). */
    uploading: boolean;
    /** Móvil: abre la galería; la pantalla pide permiso y sube la foto. */
    onPickImageFromGallery: () => void;
    /** Web: sube el archivo elegido en el selector del bloque de la foto. */
    onUploadImageFile: (file: File) => void;
    onClose: () => void;
    onSave: () => void;
    /** Sólo al editar: pide la confirmación de borrado a la pantalla. */
    onDelete?: () => void;
}

/** El contorno de 2 px del sistema nuevo (§12.2, S5) para todo campo. */
const CAMPO =
    'h-14 w-full rounded-[14px] border-2 border-border-control bg-surface-container-lowest px-3.5 text-[17px] font-sans text-ink';

function Etiqueta({ children }: { children: React.ReactNode }) {
    return <Text className="mb-1.5 text-[17px] font-sans-bold leading-[1.25] text-ink">{children}</Text>;
}

/** Una tarjeta de radio de la ilusión: corazones, «Elegido» y la palabra. */
function IlusionCard({
    prioridad,
    elegida,
    onPress,
}: {
    prioridad: Priority;
    elegida: boolean;
    onPress: () => void;
}) {
    const palabra = priorityWords(prioridad);

    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="radio"
            accessibilityState={{ checked: elegida }}
            aria-checked={elegida}
            accessibilityLabel={palabra}
            testID={`wish-priority-${prioridad}`}
            className={`min-h-[59px] flex-1 justify-center rounded-[16px] border-2 p-3 active:opacity-90 ${
                elegida ? 'border-primary bg-selected' : 'border-border-control bg-surface-container-lowest'
            }`}
        >
            <View className="flex-row items-center justify-between gap-2">
                <WishHearts llenos={priorityHearts(prioridad)} />
                {elegida ? (
                    <View className="flex-row items-center gap-1">
                        <Text className="text-[17px] font-sans-bold text-primary-dark">Elegido</Text>
                        <AppIcon
                            name="check"
                            size={18}
                            className="text-primary-dark"
                            accessibilityElementsHidden
                            importantForAccessibility="no"
                        />
                    </View>
                ) : null}
            </View>
            <Text className="mt-1 text-[17px] font-sans-bold leading-[1.25] text-ink">{palabra}</Text>
        </Pressable>
    );
}

/** Una fila de enlace: el dominio, la URL editable y «Quitar». */
function EnlaceRow({
    index,
    url,
    onChange,
    onRemove,
}: {
    index: number;
    url: string;
    onChange: (text: string) => void;
    onRemove: () => void;
}) {
    const host = wishFormLinkHost(url);

    return (
        <View className="flex-row items-center gap-2.5 rounded-[14px] border border-border-strong bg-surface-container-lowest py-1.5 pl-2.5">
            <View className="h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sand">
                <AppIcon
                    name="link"
                    size={21}
                    className="text-sand-ink"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                />
            </View>
            <View className="min-w-0 flex-1">
                {host ? (
                    <Text numberOfLines={1} className="text-[17px] font-sans-bold leading-[1.2] text-ink">
                        {host}
                    </Text>
                ) : null}
                <TextInput
                    value={url}
                    onChangeText={onChange}
                    placeholder="https://tienda.com/articulo"
                    accessibilityLabel={host ? `Enlace de ${host}` : `Enlace de la tienda ${index + 1}`}
                    testID={`wish-link-input-${index}`}
                    keyboardType="url"
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={{ fontSize: 16 }}
                    className="w-full py-1 text-[16px] font-sans text-ink"
                />
            </View>
            <Pressable
                onPress={onRemove}
                accessibilityRole="button"
                accessibilityLabel={host ? `Quitar el enlace de ${host}` : 'Quitar el enlace'}
                testID={`wish-link-remove-${index}`}
                className="min-h-[48px] shrink-0 justify-center rounded-xl px-2.5 active:bg-primary-soft"
            >
                <Text className="text-[17px] font-sans-bold text-primary-dark underline">Quitar</Text>
            </Pressable>
        </View>
    );
}

export function WishForm({
    visible,
    mode,
    isDesktop,
    fields,
    onChange,
    priceInput,
    onPriceInputChange,
    priceError,
    groups,
    prefilledFrom,
    categoryPicked,
    onPickCategory,
    saving,
    uploading,
    onPickImageFromGallery,
    onUploadImageFile,
    onClose,
    onSave,
    onDelete,
}: WishFormProps) {
    const insets = useSafeAreaInsets();
    // En web `KeyboardAvoidingView` no encoge: estimamos el solape con `visualViewport` y lo
    // sumamos al padding inferior de la barra fija, que es lo que el teclado tapaba.
    const keyboardInset = useKeyboardInset(Platform.OS === 'web' && !isDesktop);
    // «Solo algunos grupos» es un estado de la **vista**: las exclusiones pueden estar vacías
    // (entonces no lo ve nadie excluido) y aun así el usuario está eligiendo a quién dejar fuera.
    // Se deriva al abrir, y al volver a «Todos mis grupos» se limpian las exclusiones.
    const [soloAlgunos, setSoloAlgunos] = useState(() => fields.excludedGroupIds.length > 0);
    // La hoja de las doce categorías es un estado de la **vista**: se abre con «Cambiar» y se cierra
    // al elegir (o al cerrarla sin elegir).
    const [categoriaAbierta, setCategoriaAbierta] = useState(false);

    const esNuevo = mode === 'new';
    const titulo = esNuevo ? 'Nuevo deseo' : 'Editar deseo';
    const etiquetaGuardar = saving
        ? 'Guardando deseo'
        : esNuevo
          ? 'Guardar deseo'
          : 'Guardar cambios';
    const textoGuardar = saving ? 'Guardando…' : esNuevo ? 'Guardar deseo' : 'Guardar cambios';

    // Las filas de enlace que se pintan: siempre hay una, aunque el deseo no tenga ninguna, para
    // que el campo exista sin tener que pulsar «Añadir otra tienda» primero.
    const filasDeEnlace = fields.links.length > 0 ? fields.links : [''];
    const enlacesEscritos = fields.links.filter((link) => link.trim() !== '');
    // Lo que la vista previa cuenta es lo que se va a guardar (S15, R3-002): normalizado, sin
    // repetidos y como mucho cinco, la misma regla que aplica el guardado.
    const enlacesGuardados = wishFormLinksForSave(enlacesEscritos);
    const puedeAnadirEnlace = wishFormCanAddLink(filasDeEnlace);

    // La categoría de ahora y su línea de ayuda (S25): la clave la manda `categoryMeta` y la ayuda
    // dice si la adivinó el título —sólo cuando no la eligió el usuario y no es «Otro regalo»—.
    const categoria = categoryMeta(fields.category);
    const ayuda = wishCategoryHelp({
        title: fields.title,
        category: categoria.key,
        picked: categoryPicked,
    });

    const escribirEnlace = (index: number, text: string) => {
        const siguiente = [...filasDeEnlace];
        siguiente[index] = text;
        onChange({ links: siguiente });
    };

    const quitarEnlace = (index: number) => {
        onChange({ links: filasDeEnlace.filter((_, i) => i !== index) });
    };

    const anadirEnlace = () => {
        onChange({ links: [...filasDeEnlace, ''] });
    };

    const alternarGrupo = (groupId: string) => {
        const excluidos = fields.excludedGroupIds;
        onChange({
            excludedGroupIds: excluidos.includes(groupId)
                ? excluidos.filter((id) => id !== groupId)
                : [...excluidos, groupId],
        });
    };

    const elegirTodosLosGrupos = () => {
        setSoloAlgunos(false);
        onChange({ excludedGroupIds: [] });
    };

    // La vista previa es la tarjeta de verdad de «Mi lista», con lo que se está escribiendo: si
    // la tarjeta cambia, la vista previa cambia con ella, sin una segunda maqueta que mantener.
    const previa: GiftItem = {
        id: 'vista-previa',
        title: fields.title || 'Tu deseo',
        links: enlacesGuardados,
        imageUrl: fields.imageUrl,
        price: parsePriceInput(priceInput),
        currency: fields.currency === '' ? null : fields.currency,
        notes: fields.notes,
        priority: fields.priority,
        excludedGroupIds: fields.excludedGroupIds,
        category: fields.category,
    };

    const campos = (
        <View className="gap-3">
            <View>
                <Etiqueta>¿Qué te gustaría?</Etiqueta>
                <TextInput
                    value={fields.title}
                    onChangeText={(text) => onChange({ title: text })}
                    placeholder={WISH_TITLE_LABEL}
                    accessibilityLabel={WISH_TITLE_LABEL}
                    testID="wish-title-input"
                    style={{ fontSize: 17 }}
                    className={CAMPO}
                />
            </View>

            <View>
                <Etiqueta>{WISH_CATEGORY_LABEL}</Etiqueta>
                {/* La categoría, entre el título y el precio (S25). Tocar la fila entera —el nombre,
                    la ayuda o «Cambiar»— abre las doce: un solo trabajo, un solo toque. */}
                <Pressable
                    testID="wish-category-select"
                    onPress={() => setCategoriaAbierta(true)}
                    accessibilityRole="button"
                    accessibilityLabel={
                        ayuda ? `Categoría: ${categoria.name}. ${ayuda}` : `Categoría: ${categoria.name}`
                    }
                    className="min-h-[56px] flex-row items-center gap-2.5 rounded-[14px] border-2 border-border-control bg-surface-container-lowest px-2.5 py-1.5 active:bg-primary-soft"
                >
                    <CategoryTile category={fields.category} size={40} />
                    <View className="min-w-0 flex-1">
                        <Text
                            testID="wish-category-name"
                            className="text-[17px] font-display-extrabold leading-[1.25] text-ink"
                        >
                            {categoria.name}
                        </Text>
                        {ayuda ? (
                            <Text
                                testID="wish-category-help"
                                className="text-[16px] leading-[1.25] font-sans text-ink-2"
                            >
                                {ayuda}
                            </Text>
                        ) : null}
                    </View>
                    <View className="shrink-0 flex-row items-center gap-0.5">
                        <Text className="text-[17px] font-sans-bold text-primary-dark underline">
                            {WISH_CATEGORY_CHANGE}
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
            </View>

            <View>
                <View className="flex-row items-start gap-2.5">
                    <View className="min-w-0 flex-1">
                        <Etiqueta>Precio (opcional)</Etiqueta>
                        <TextInput
                            value={priceInput}
                            onChangeText={onPriceInputChange}
                            placeholder="0,00"
                            accessibilityLabel="Precio (opcional)"
                            testID="wish-price-input"
                            keyboardType="decimal-pad"
                            inputMode="decimal"
                            style={{ fontSize: 17 }}
                            className={CAMPO}
                        />
                    </View>
                    <View className="w-[118px] shrink-0">
                        <Etiqueta>Moneda</Etiqueta>
                        <ProfileSelect
                            label="Moneda"
                            value={fields.currency}
                            options={WISH_CURRENCIES}
                            onChange={(currency) => onChange({ currency })}
                            testID="wish-currency"
                        />
                    </View>
                </View>
                {priceError ? (
                    <View className="mt-1.5 flex-row items-start gap-1.5">
                        <AppIcon
                            name="info"
                            size={19}
                            className="mt-px text-danger"
                            accessibilityElementsHidden
                            importantForAccessibility="no"
                        />
                        <Text role="alert" testID="wish-price-error" className="min-w-0 flex-1 text-[17px] font-sans-bold leading-[1.3] text-danger">
                            {priceError}
                        </Text>
                    </View>
                ) : (
                    <Text className="mt-1.5 text-[16px] leading-[1.35] text-ink-2">{WISH_PRICE_HINT}</Text>
                )}
            </View>

            <View>
                <Text className="mb-1.5 text-[17px] font-sans-bold leading-[1.25] text-ink">
                    ¿Cuánta ilusión te hace?
                </Text>
                <View
                    role="radiogroup"
                    aria-label="¿Cuánta ilusión te hace?"
                    className={isDesktop ? 'flex-row gap-2.5' : 'gap-1.5'}
                >
                    {ILUSIONES.map((prioridad) => (
                        <IlusionCard
                            key={prioridad}
                            prioridad={prioridad}
                            elegida={fields.priority === prioridad}
                            onPress={() => onChange({ priority: prioridad })}
                        />
                    ))}
                </View>
            </View>

            <View>
                <Etiqueta>Nota (opcional)</Etiqueta>
                <TextInput
                    value={fields.notes}
                    onChangeText={(text) => onChange({ notes: text })}
                    placeholder="Talla, color, detalles…"
                    accessibilityLabel="Nota (opcional)"
                    testID="wish-notes-input"
                    multiline
                    textAlignVertical="top"
                    style={{ fontSize: 17, minHeight: 96 }}
                    className="w-full rounded-[14px] border-2 border-border-control bg-surface-container-lowest px-3.5 py-3 text-[17px] font-sans text-ink"
                />
            </View>

            {groups.length > 0 ? (
                <View>
                    <Text className="mb-1.5 text-[17px] font-sans-bold leading-[1.25] text-ink">
                        ¿Quién puede verlo?
                    </Text>
                    <View
                        role="radiogroup"
                        aria-label="¿Quién puede verlo?"
                        className={isDesktop ? 'flex-row gap-2.5' : 'gap-1.5'}
                    >
                        <Pressable
                            onPress={elegirTodosLosGrupos}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: !soloAlgunos }}
                            aria-checked={!soloAlgunos}
                            accessibilityLabel="Todos mis grupos"
                            testID="wish-visibility-all"
                            className={`min-h-[48px] flex-1 flex-row items-center gap-3 rounded-[16px] border-2 px-3.5 py-1.5 active:opacity-90 ${
                                !soloAlgunos ? 'border-primary bg-selected' : 'border-border-control bg-surface-container-lowest'
                            }`}
                        >
                            <Text className="min-w-0 flex-1 text-[17px] font-sans-bold text-ink">
                                Todos mis grupos
                            </Text>
                            {!soloAlgunos ? (
                                <View className="flex-row items-center gap-1">
                                    <Text className="text-[17px] font-sans-bold text-primary-dark">Elegido</Text>
                                    <AppIcon
                                        name="check"
                                        size={18}
                                        className="text-primary-dark"
                                        accessibilityElementsHidden
                                        importantForAccessibility="no"
                                    />
                                </View>
                            ) : null}
                        </Pressable>
                        <Pressable
                            onPress={() => setSoloAlgunos(true)}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: soloAlgunos }}
                            aria-checked={soloAlgunos}
                            accessibilityLabel="Solo algunos grupos"
                            testID="wish-visibility-some"
                            className={`min-h-[48px] flex-1 flex-row items-center gap-3 rounded-[16px] border-2 px-3.5 py-1.5 active:opacity-90 ${
                                soloAlgunos ? 'border-primary bg-selected' : 'border-border-control bg-surface-container-lowest'
                            }`}
                        >
                            <Text className="min-w-0 flex-1 text-[17px] font-sans-bold text-ink">
                                Solo algunos grupos
                            </Text>
                            {soloAlgunos ? (
                                <View className="flex-row items-center gap-1">
                                    <Text className="text-[17px] font-sans-bold text-primary-dark">Elegido</Text>
                                    <AppIcon
                                        name="check"
                                        size={18}
                                        className="text-primary-dark"
                                        accessibilityElementsHidden
                                        importantForAccessibility="no"
                                    />
                                </View>
                            ) : null}
                        </Pressable>
                    </View>

                    {soloAlgunos ? (
                        <View className="mt-1 gap-0.5 pl-3.5">
                            {groups.map((group) => {
                                const loVe = !fields.excludedGroupIds.includes(group.id);
                                const palabra = groupVisibilityWord(loVe);

                                return (
                                    <Pressable
                                        key={group.id}
                                        onPress={() => alternarGrupo(group.id)}
                                        accessibilityRole="checkbox"
                                        accessibilityState={{ checked: loVe }}
                                        aria-checked={loVe}
                                        accessibilityLabel={`${group.name}: ${palabra}`}
                                        testID={`wish-group-${group.id}`}
                                        className="min-h-[48px] flex-row items-center gap-3 rounded-xl px-1.5 active:bg-hover-row"
                                    >
                                        <AppIcon
                                            name={loVe ? 'check-square' : 'square'}
                                            size={24}
                                            className={loVe ? 'text-primary' : 'text-ink-2'}
                                            accessibilityElementsHidden
                                            importantForAccessibility="no"
                                        />
                                        <Text className="min-w-0 flex-1 text-[17px] font-sans text-ink">
                                            {group.name}
                                        </Text>
                                        <Text
                                            className={`text-[17px] font-sans-bold ${
                                                loVe ? 'text-accent' : 'text-ink-2'
                                            }`}
                                        >
                                            {palabra}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>
                    ) : (
                        <Text className="mt-1.5 text-[16px] leading-[1.35] text-ink-2">
                            {visibilityHint(groups)}
                        </Text>
                    )}
                </View>
            ) : null}

            <View>
                <Text className="mb-1.5 text-[17px] font-sans-bold leading-[1.25] text-ink">
                    Enlaces de la tienda
                </Text>
                <View className="gap-1.5">
                    {filasDeEnlace.map((url, index) => (
                        <EnlaceRow
                            // El índice es la identidad de la fila mientras se escribe: dos filas
                            // vacías son iguales, así que la URL no puede serlo.
                            key={index}
                            index={index}
                            url={url}
                            onChange={(text) => escribirEnlace(index, text)}
                            onRemove={() => quitarEnlace(index)}
                        />
                    ))}
                </View>
                {puedeAnadirEnlace ? (
                    <Pressable
                        onPress={anadirEnlace}
                        accessibilityRole="button"
                        accessibilityLabel="Añadir otra tienda"
                        testID="wish-link-add"
                        className="mt-1 min-h-[48px] flex-row items-center gap-1.5 self-start rounded-[14px] px-1 active:bg-primary-soft"
                    >
                        <AppIcon
                            name="plus"
                            size={20}
                            className="text-primary-dark"
                            accessibilityElementsHidden
                            importantForAccessibility="no"
                        />
                        <Text className="text-[16px] font-sans-bold text-primary-dark underline">
                            Añadir otra tienda
                        </Text>
                    </Pressable>
                ) : (
                    <Text testID="wish-link-max" className="mt-1.5 text-[16px] leading-[1.35] text-ink-2">
                        Máximo {MAX_WISH_LINKS} enlaces: quita uno para añadir otra tienda.
                    </Text>
                )}
            </View>

            {/* La foto del producto (S14) va después de los enlaces: es el otro dato que el enlace
                de la tienda también puede rellenar. */}
            <WishPhotoField
                imageUrl={fields.imageUrl ?? ''}
                onChangeImageUrl={(imageUrl) => onChange({ imageUrl })}
                onPickFromGallery={onPickImageFromGallery}
                onUploadFile={onUploadImageFile}
                uploading={uploading}
                disabled={saving}
            />

            {!esNuevo && onDelete ? (
                <View className="mt-1 border-t-2 border-border pt-2">
                    <Pressable
                        onPress={onDelete}
                        accessibilityRole="button"
                        accessibilityLabel="Borrar este deseo"
                        testID="wish-delete"
                        className="min-h-[48px] flex-row items-center gap-2 self-start rounded-xl px-1 active:bg-danger-soft"
                    >
                        <AppIcon
                            name="trash-2"
                            size={20}
                            className="text-danger"
                            accessibilityElementsHidden
                            importantForAccessibility="no"
                        />
                        <Text className="text-[17px] font-sans-bold text-danger underline">
                            Borrar este deseo
                        </Text>
                    </Pressable>
                </View>
            ) : null}
        </View>
    );

    const avisoRellenado =
        esNuevo && prefilledFrom ? (
            <View className="mb-3 flex-row items-start gap-2 rounded-[16px] border border-accent-line bg-accent-soft px-3 py-1.5">
                <AppIcon
                    name="check"
                    size={20}
                    className="mt-0.5 text-accent"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                />
                <Text className="min-w-0 flex-1 text-[17px] leading-[1.3] text-accent-ink">
                    Rellenado a partir de <Text className="font-display-extrabold">{prefilledFrom}</Text>. Revisa
                    que esté bien.
                </Text>
            </View>
        ) : null;

    return (
        <>
            <Modal
                visible={visible}
                animationType={isDesktop ? 'fade' : 'slide'}
                transparent={isDesktop}
                presentationStyle="fullScreen"
                onRequestClose={onClose}
            >
                <View
                    className={`flex-1 ${
                        isDesktop ? 'items-center justify-center bg-ink/40 px-4' : 'bg-surface'
                    }`}
                >
                    {isDesktop ? (
                        <Pressable
                            className="absolute inset-0"
                            onPress={onClose}
                            accessibilityElementsHidden
                            importantForAccessibility="no"
                        />
                    ) : null}

                    <KeyboardAvoidingView
                        enabled={!isDesktop}
                        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                        className={
                            isDesktop
                                ? 'w-full max-w-[880px]'
                                : 'w-full min-w-0 flex-1'
                        }
                    >
                        <View
                            className={`bg-surface-container-lowest ${
                                isDesktop
                                    ? 'max-h-[85vh] min-h-0 w-full flex-col overflow-hidden rounded-[24px] shadow-sh-dialog'
                                    : 'h-full w-full'
                            }`}
                            style={isDesktop ? { maxHeight: '85dvh' as never } : undefined}
                        >
                            {isDesktop ? (
                                <View className="flex-row items-center justify-between gap-4 border-b border-border px-6 py-3.5">
                                    <Text
                                        accessibilityRole="header"
                                        className="min-w-0 flex-1 text-[26px] font-display-extrabold leading-[1.15] tracking-[-0.02em] text-ink"
                                    >
                                        {titulo}
                                    </Text>
                                    <Pressable
                                        onPress={onClose}
                                        accessibilityRole="button"
                                        accessibilityLabel="Cerrar formulario"
                                        className="h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-border-strong bg-surface-container-lowest active:bg-hover-control"
                                    >
                                        <AppIcon name="x" size={22} className="text-ink" />
                                    </Pressable>
                                </View>
                            ) : (
                                // La pantalla del formulario es completa (el `Modal` no es transparente
                                // en móvil), así que la cabecera respeta el hueco del sistema.
                                <View
                                    className="flex-row items-center gap-2 px-4"
                                    style={{ paddingTop: insets.top + 8 }}
                                >
                                    <Pressable
                                        onPress={onClose}
                                        accessibilityRole="button"
                                        accessibilityLabel="Cerrar formulario"
                                        className="min-h-[44px] flex-row items-center gap-1 rounded-full pr-2 active:opacity-80"
                                    >
                                        <AppIcon name="arrow-left" size={20} className="text-ink" />
                                        <Text className="text-[17px] font-sans-bold text-ink">Atrás</Text>
                                    </Pressable>
                                    <Text
                                        accessibilityRole="header"
                                        className="min-w-0 flex-1 text-[25px] font-display-extrabold leading-[1.15] tracking-[-0.02em] text-ink"
                                    >
                                        {titulo}
                                    </Text>
                                </View>
                            )}

                            {isDesktop ? (
                                <View className="min-h-0 flex-1 flex-row gap-6 px-6 pt-3.5">
                                    <ScrollView
                                        className="min-h-0 min-w-0 flex-1"
                                        keyboardShouldPersistTaps="handled"
                                        contentContainerStyle={{ paddingBottom: 16 }}
                                        showsVerticalScrollIndicator
                                    >
                                        {avisoRellenado}
                                        {campos}
                                    </ScrollView>

                                    <View className="w-[300px] shrink-0 pb-2">
                                        <Text className="text-[20px] font-display-extrabold leading-[1.2] tracking-[-0.01em] text-ink">
                                            Así lo verán tus grupos
                                        </Text>
                                        <Text className="mt-1 text-[16px] leading-[1.3] text-ink-2">
                                            La misma tarjeta que en la lista de un grupo.
                                        </Text>
                                        <Text className="mb-1.5 mt-3 text-[16px] font-sans-bold text-primary-dark">
                                            Vista previa
                                        </Text>
                                        {/* La línea del ojo, como en la tarjeta de la lista (S15, A4). */}
                                        <MyWishCard
                                            item={previa}
                                            visibility={visibilityLine(fields.excludedGroupIds, groups)}
                                        />
                                        {enlacesGuardados.length >= 2 ? (
                                            <Text
                                                testID="wish-preview-links-note"
                                                className="mt-2.5 text-[16px] leading-[1.35] text-ink-2"
                                            >
                                                En la tarjeta se ve un solo icono de enlace; al abrir el deseo se ven
                                                los {enlacesGuardados.length} enlaces.
                                            </Text>
                                        ) : null}
                                    </View>
                                </View>
                            ) : (
                                <ScrollView
                                    testID="wish-form-scroll"
                                    className="min-h-0 flex-1"
                                    keyboardShouldPersistTaps="handled"
                                    // La barra fija crece con el teclado (`keyboardInset`); el hueco final
                                    // crece lo mismo para que no tape los últimos campos (S15, R3-003).
                                    contentContainerStyle={{
                                        paddingHorizontal: 16,
                                        paddingBottom: 120 + keyboardInset,
                                        paddingTop: 8,
                                    }}
                                >
                                    {avisoRellenado}
                                    {campos}
                                </ScrollView>
                            )}

                            {isDesktop ? (
                                <View className="flex-row items-center justify-end gap-3 border-t border-border px-6 py-3">
                                    <Pressable
                                        onPress={onClose}
                                        accessibilityRole="button"
                                        accessibilityLabel="Cancelar"
                                        className="min-h-[48px] justify-center rounded-full border-2 border-border-strong bg-surface-container-lowest px-5 active:bg-hover-control"
                                    >
                                        <Text className="text-[17px] font-sans-bold text-ink">Cancelar</Text>
                                    </Pressable>
                                    <PrimaryButton
                                        onPress={onSave}
                                        disabled={saving || uploading}
                                        accessibilityLabel={etiquetaGuardar}
                                        testID="wish-form-save"
                                        className="px-5"
                                        textClassName="text-[17px] font-sans-bold text-on-primary"
                                    >
                                        {textoGuardar}
                                    </PrimaryButton>
                                </View>
                            ) : (
                                <View
                                    testID="wish-form-bar"
                                    className="absolute inset-x-0 bottom-0 border-t border-border bg-surface-container-lowest px-4 pt-3 shadow-sh-bar"
                                    style={{ paddingBottom: 12 + insets.bottom + keyboardInset }}
                                >
                                    <PrimaryButton
                                        onPress={onSave}
                                        disabled={saving || uploading}
                                        accessibilityLabel={etiquetaGuardar}
                                        testID="wish-form-save"
                                        className="rounded-full"
                                        textClassName="text-[17px] font-sans-bold text-on-primary"
                                    >
                                        {textoGuardar}
                                    </PrimaryButton>
                                </View>
                            )}
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

        {/* La hoja de las doce (T9b2 · S25) va **fuera** del modal del formulario, como la de
            reservar va fuera de la del detalle: una capa encima de otra, con su propio atrás. */}
        <CategoryPicker
            visible={categoriaAbierta}
            value={fields.category}
            onClose={() => setCategoriaAbierta(false)}
            onSelect={onPickCategory}
        />
        </>
    );
}
