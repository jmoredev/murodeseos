import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { AuthAlert } from '@/components/auth/AuthAlert';
import { FIELD_BASE, FIELD_IDLE, LABEL, PLACEHOLDER_INK } from '@/components/auth/styles';
import { getCssColor } from '@/lib/color-utils';
import { SAVE_COPY } from '@/lib/profile/copy';
import {
    changedProfileColumns,
    loadProfileColumns,
    normalizedColumnValue,
    type ProfilePatch,
    type ProfileRowValues,
} from '@/lib/profile/section-save';
import {
    OTHER_SIZE,
    SHIRT_SIZES,
    SHOE_SIZES,
    PANTS_SIZES,
    sizeValue,
    toSizeChoice,
    type SizeChoice,
} from '@/lib/profile/sizes';
import { ProfileSectionPanel, ProfileSectionScreen, ProfileLoadError } from './ProfileSectionFrame';
import { ProfileSectionSkeleton } from './ProfileSectionSkeleton';
import { ProfileSelect, type ProfileSelectOption } from './ProfileSelect';
import { useProfileSectionSave } from './useProfileSectionSave';
import type { SaveBarState } from './ProfileSaveBar';

/**
 * «Tallas y gustos» (10 · P2, T3b): camiseta, pantalón, calzado, color y marcas, con su «Guardar
 * cambios».
 *
 * Las reglas del tramo que esta pantalla hace cumplir:
 *
 * - **Guarda sólo sus columnas** (`shirt_size`, `pants_size`, `shoe_size`, `favorite_color`,
 *   `favorite_brands`) y sólo las que cambian: un guardado aquí no puede pisar «Tus datos y
 *   fechas».
 * - **Lista corta + «Otra…»** (S10): el selector no obliga a escribir «M» en el teclado, pero una
 *   talla guardada que no esté en la lista —«42 larga»— **no se pierde**: se enseña como «Otra…»
 *   con su texto y se guarda tal cual hasta que el usuario la cambie (`lib/profile/sizes.ts`).
 * - **El color favorito lleva su muestra** y las marcas se escriben como se quiera.
 * - La pista dice cómo funciona y la nota recuerda que estas tallas también se piden al añadir un
 *   deseo de ropa o calzado.
 * - **Sin la fila leída no se guarda**: si la carga falla, la pantalla enseña el aviso con su
 *   «Reintentar» y no pinta el formulario, porque sin la fila con la que comparar el guardado no
 *   escribiría nada y anunciar «Cambios guardados» sería mentira.
 *
 * Se pinta igual en la pantalla con URL y en el panel de escritorio (`ProfileSectionScreen` /
 * `ProfileSectionPanel`): el formulario es uno solo.
 */

const COLUMNAS = [
    'shirt_size',
    'pants_size',
    'shoe_size',
    'favorite_color',
    'favorite_brands',
] as const;

interface TallasForm {
    shirt: SizeChoice;
    pants: SizeChoice;
    shoe: SizeChoice;
    color: string;
    brands: string;
}

const SIN_TALLA: SizeChoice = { choice: '', other: '' };

const FORM_VACIO: TallasForm = {
    shirt: SIN_TALLA,
    pants: SIN_TALLA,
    shoe: SIN_TALLA,
    color: '',
    brands: '',
};

function formularioDeFila(fila: ProfileRowValues): TallasForm {
    return {
        shirt: toSizeChoice(normalizedColumnValue(fila.shirt_size), SHIRT_SIZES),
        pants: toSizeChoice(normalizedColumnValue(fila.pants_size), PANTS_SIZES),
        shoe: toSizeChoice(normalizedColumnValue(fila.shoe_size), SHOE_SIZES),
        color: normalizedColumnValue(fila.favorite_color) ?? '',
        brands: normalizedColumnValue(fila.favorite_brands) ?? '',
    };
}

/** Las opciones de un selector de talla: «Sin talla», la lista corta y «Otra…» (S10). */
function opcionesDeTalla(sizes: readonly string[]): ProfileSelectOption[] {
    return [
        { value: '', label: 'Sin talla' },
        ...sizes.map((talla) => ({ value: talla, label: talla })),
        { value: OTHER_SIZE, label: 'Otra…' },
    ];
}

const OPCIONES_CAMISETA = opcionesDeTalla(SHIRT_SIZES);
const OPCIONES_PANTALON = opcionesDeTalla(PANTS_SIZES);
const OPCIONES_CALZADO = opcionesDeTalla(SHOE_SIZES);

interface TallaFieldProps {
    label: string;
    value: SizeChoice;
    options: readonly ProfileSelectOption[];
    onChange: (choice: SizeChoice) => void;
    /** Base de los testID del selector (`<base>-select`) y del texto (`<base>-other`). */
    testID: string;
}

/** Una talla: el selector corto y, sólo si se elige «Otra…», su campo de texto. */
function TallaField({ label, value, options, onChange, testID }: TallaFieldProps) {
    return (
        <View className="min-w-0">
            <ProfileSelect
                label={label}
                value={value.choice}
                options={options}
                onChange={(choice) => onChange({ ...value, choice })}
                testID={`${testID}-select`}
            />

            {value.choice === OTHER_SIZE ? (
                <TextInput
                    testID={`${testID}-other`}
                    value={value.other}
                    onChangeText={(other) => onChange({ ...value, other })}
                    accessibilityLabel={`${label}: otra talla`}
                    placeholder="Escribe la talla"
                    placeholderTextColor={PLACEHOLDER_INK}
                    autoCapitalize="none"
                    autoCorrect={false}
                    className={`mt-2 ${FIELD_BASE} ${FIELD_IDLE}`}
                />
            ) : null}
        </View>
    );
}

export interface ProfileTallasSectionProps {
    userId: string;
    /** `screen` es la pantalla con URL; `panel`, el panel derecho del escritorio. */
    variant?: 'screen' | 'panel';
    onBack?: () => void;
    /** Lo que se ha guardado, para que el índice que está al lado diga lo nuevo sin recargar. */
    onSaved?: (patch: ProfilePatch) => void;
    /** Resumen del otro apartado, para la tarjeta «El otro apartado» del panel. */
    otherSummary?: string;
    onOpenOther?: () => void;
}

export function ProfileTallasSection({
    userId,
    variant = 'screen',
    onBack,
    onSaved,
    otherSummary = '',
    onOpenOther,
}: ProfileTallasSectionProps) {
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [original, setOriginal] = useState<ProfileRowValues | null>(null);
    const [form, setForm] = useState<TallasForm>(FORM_VACIO);

    const { saving, saveError, saved, save, touch } = useProfileSectionSave(userId, onSaved);

    /** Si se reintenta la carga, sólo la última lectura puede dejar su resultado. */
    const carga = useRef(0);

    const cargar = useCallback(async () => {
        const numero = ++carga.current;

        try {
            const fila = await loadProfileColumns(userId, COLUMNAS);

            if (carga.current !== numero) return;

            setOriginal(fila);
            setForm(formularioDeFila(fila));
            setLoadError('');
        } catch (err) {
            if (carga.current !== numero) return;

            console.error('Error cargando tus tallas:', err);
            setLoadError(SAVE_COPY.loadFailed);
        } finally {
            if (carga.current === numero) setLoading(false);
        }
    }, [userId]);

    useEffect(() => {
        void cargar();

        // Al desmontar, la lectura en vuelo deja de poder escribir estado.
        return () => {
            carga.current += 1;
        };
    }, [cargar]);

    /** «Reintentar» del aviso de carga: vuelve a enseñar el esqueleto y a leer la fila propia. */
    const reintentarCarga = useCallback(() => {
        setLoading(true);
        setLoadError('');
        void cargar();
    }, [cargar]);

    const cambiarTalla = useCallback(
        (clave: 'shirt' | 'pants' | 'shoe', valor: SizeChoice) => {
            touch();
            setForm((actual) => ({ ...actual, [clave]: valor }));
        },
        [touch],
    );

    const cambiarTexto = useCallback(
        (clave: 'color' | 'brands', valor: string) => {
            touch();
            setForm((actual) => ({ ...actual, [clave]: valor }));
        },
        [touch],
    );

    const guardar = useCallback(async () => {
        // Sin la fila leída no hay nada con lo que comparar: guardar aquí fingiría un guardado.
        if (!original) return;

        const patch = changedProfileColumns(original, {
            shirt_size: sizeValue(form.shirt.choice, form.shirt.other),
            pants_size: sizeValue(form.pants.choice, form.pants.other),
            shoe_size: sizeValue(form.shoe.choice, form.shoe.other),
            favorite_color: form.color,
            favorite_brands: form.brands,
        });

        const guardado = await save(patch);

        if (guardado) {
            setOriginal((actual) => ({ ...(actual ?? {}), ...patch }));
        }
    }, [form, original, save]);

    if (loading) {
        return (
            <ProfileSectionSkeleton message="Cargando tus tallas" testID="profile-tallas-loading" />
        );
    }

    const saveState: SaveBarState = !original
        ? 'load-error'
        : saveError === 'offline'
          ? 'offline'
          : saved
            ? 'saved'
            : 'idle';

    const banner = (
        <>
            {saveError ? (
                <AuthAlert
                    variant="error"
                    title={SAVE_COPY.saveFailed}
                    testID="profile-save-banner"
                />
            ) : null}
            {saved && !saveError && variant === 'screen' ? (
                <AuthAlert
                    variant="ok"
                    icon="check"
                    title={SAVE_COPY.savedBanner}
                    testID="profile-saved-banner"
                />
            ) : null}
            {loadError && !original ? <ProfileLoadError onRetry={reintentarCarga} /> : null}
        </>
    );

    const campos = (
        <>
            <View className="mt-2.5 rounded-[18px] border border-border bg-surface-container-lowest px-3.5 py-3 shadow-sh-1">
                <View className="flex-row gap-3">
                    <View className="min-w-0 flex-1">
                        <TallaField
                            label="Camiseta"
                            value={form.shirt}
                            options={OPCIONES_CAMISETA}
                            onChange={(valor) => cambiarTalla('shirt', valor)}
                            testID="profile-shirt"
                        />
                    </View>
                    <View className="min-w-0 flex-1">
                        <TallaField
                            label="Pantalón"
                            value={form.pants}
                            options={OPCIONES_PANTALON}
                            onChange={(valor) => cambiarTalla('pants', valor)}
                            testID="profile-pants"
                        />
                    </View>
                </View>

                <View className="mt-3">
                    <TallaField
                        label="Calzado"
                        value={form.shoe}
                        options={OPCIONES_CALZADO}
                        onChange={(valor) => cambiarTalla('shoe', valor)}
                        testID="profile-shoe"
                    />
                </View>

                <View className="mt-3">
                    <Text className={LABEL}>Color favorito</Text>
                    <View className="relative">
                        <TextInput
                            testID="profile-color-input"
                            value={form.color}
                            onChangeText={(valor) => cambiarTexto('color', valor)}
                            accessibilityLabel="Color favorito"
                            placeholder="azul marino"
                            placeholderTextColor={PLACEHOLDER_INK}
                            autoCapitalize="none"
                            autoCorrect={false}
                            className={`${FIELD_BASE} ${FIELD_IDLE} pr-[58px]`}
                        />
                        <View
                            aria-hidden
                            accessibilityElementsHidden
                            importantForAccessibility="no-hide-descendants"
                            testID="profile-color-swatch"
                            className="border-ink"
                            style={{
                                position: 'absolute',
                                right: 12,
                                top: 14,
                                width: 28,
                                height: 28,
                                borderRadius: 9,
                                borderWidth: 1.5,
                                backgroundColor: getCssColor(form.color),
                            }}
                        />
                    </View>
                </View>

                <View className="mt-3">
                    <Text className={LABEL}>Marcas favoritas</Text>
                    <TextInput
                        testID="profile-brands-input"
                        value={form.brands}
                        onChangeText={(valor) => cambiarTexto('brands', valor)}
                        accessibilityLabel="Marcas favoritas"
                        placeholder="Levi's, Fender"
                        placeholderTextColor={PLACEHOLDER_INK}
                        autoCapitalize="words"
                        autoCorrect={false}
                        className={`${FIELD_BASE} ${FIELD_IDLE}`}
                    />
                </View>

                <Text className="mt-2 text-[16px] leading-[1.35] text-ink-2">
                    Elige la talla de la lista, sin escribir:
                </Text>
            </View>

            <Text className="mt-3 text-[16px] leading-[1.35] text-ink-2">
                Estas tallas también se piden al añadir un deseo de ropa o calzado.
            </Text>
        </>
    );

    return (
        <>
            {variant === 'panel' ? (
                <ProfileSectionPanel
                    index={2}
                    title="Tallas y gustos"
                    subtitle="Para que acierten con el regalo."
                    saved={saved && !saveError}
                    saveState={saveState}
                    saving={saving}
                    onSave={() => void guardar()}
                    saveTestID="profile-tallas-save"
                    banner={banner}
                    other={{
                        title: 'Tus datos y fechas',
                        summary: otherSummary,
                        onPress: onOpenOther ?? (() => {}),
                    }}
                    testID="profile-tallas-panel"
                >
                    {original ? campos : null}
                </ProfileSectionPanel>
            ) : (
                <ProfileSectionScreen
                    title="Tallas y gustos"
                    subtitle="Para que acierten con el regalo."
                    onBack={onBack ?? (() => {})}
                    saveState={saveState}
                    saving={saving}
                    onSave={() => void guardar()}
                    saveTestID="profile-tallas-save"
                    banner={banner}
                    testID="profile-tallas"
                >
                    {original ? campos : null}
                </ProfileSectionScreen>
            )}
        </>
    );
}
