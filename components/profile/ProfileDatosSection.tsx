import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { AuthAlert } from '@/components/auth/AuthAlert';
import {
    FIELD_BASE,
    FIELD_IDLE,
    FIELD_INVALID,
    LABEL,
    PLACEHOLDER_INK,
} from '@/components/auth/styles';
import { useToast } from '@/components/Toast';
import { MIN_NAME_LENGTH, SAVE_COPY } from '@/lib/profile/copy';
import {
    birthYearOptions,
    daysInMonth,
    formatBirthYear,
    formatProfileDate,
    MONTH_NAMES,
    parseProfileDate,
    SANTO_YEAR,
    YEARLESS_BIRTH_YEAR,
} from '@/lib/profile/dates';
import { saveProfileAvatar } from '@/lib/profile/avatar-save';
import {
    changedProfileColumns,
    loadProfileColumns,
    normalizedColumnValue,
    type ProfilePatch,
    type ProfileRowValues,
} from '@/lib/profile/section-save';
import { AvatarSheet } from './AvatarSheet';
import { ProfileAvatarButton } from './ProfileAvatarButton';
import {
    ProfileLoadError,
    ProfileSectionPanel,
    ProfileSectionScreen,
} from './ProfileSectionFrame';
import { ProfileSectionSkeleton } from './ProfileSectionSkeleton';
import { ProfileSelect, type ProfileSelectOption } from './ProfileSelect';
import { useProfileSectionSave } from './useProfileSectionSave';
import type { SaveBarState } from './ProfileSaveBar';

/**
 * «Tus datos y fechas» (10 · P1, T3b): nombre, dibujo, cumpleaños y santo, con su «Guardar cambios».
 *
 * Las reglas del tramo que esta pantalla hace cumplir:
 *
 * - **Guarda sólo sus columnas** (`display_name`, `birth_date`, `name_day`) y sólo las que cambian:
 *   un guardado aquí no puede pisar «Tallas y gustos» (`lib/profile/section-save.ts`).
 * - **El cumpleaños lleva año** (S10) y se escribe `AAAA-MM-DD`; los avisos de cumpleaños no
 *   enseñan la edad, sólo «X cumple años pronto.»; **el santo sólo día y mes** (S10) y se escribe
 *   con el año fijo `2000`, bisiesto, así que el 29 de febrero es un valor válido (S11). Los dos se
 *   siguen leyendo sin año para mostrarlos (`lib/profile/dates.ts`).
 * - **El año del cumpleaños es opcional** (S27): «Sin año» guarda el año marcador `1904`
 *   (bisiesto) y un cumpleaños guardado con `1904` se muestra como «Sin año».
 * - **No hay sugerencia de santo por el nombre** (S10), aunque el artboard la dibuje.
 * - **El nombre de menos de 3 letras no deja guardar** y lo dice junto al campo y en la barra.
 * - **Una fecha a medias no deja guardar**: con el día sin el mes (o el santo sin día o mes) el
 *   guardado no escribiría lo que se ve, así que se avisa junto a la fecha y en la barra. Vaciar
 *   una fecha entera sí se puede: eso es «sin fecha», no una fecha incompleta.
 * - **Sin la fila leída no se guarda**: si la carga falla, la pantalla enseña el aviso con su
 *   «Reintentar» y no pinta el formulario, porque guardar a ciegas sólo podría fingir que guardó.
 * - **El dibujo se guarda al elegirlo** (nota 5): es la misma hoja y el mismo guardado del índice.
 * - El fallo de guardado conserva lo escrito; sin conexión la barra ofrece «Reintentar».
 *
 * Se pinta igual en la pantalla con URL y en el panel de escritorio (`ProfileSectionScreen` /
 * `ProfileSectionPanel`): el formulario es uno solo.
 */

const COLUMNAS = ['display_name', 'avatar_url', 'birth_date', 'name_day'] as const;

const AVATAR_POR_DEFECTO = '👤';

interface DatosSeleccion {
    day: string;
    month: string;
    year: string;
}

interface SantoSeleccion {
    day: string;
    month: string;
}

interface DatosForm {
    displayName: string;
    avatar: string;
    birth: DatosSeleccion;
    santo: SantoSeleccion;
}

const SIN_FECHA: DatosSeleccion = { day: '', month: '', year: '' };
const SIN_SANTO: SantoSeleccion = { day: '', month: '' };

const FORM_VACIO: DatosForm = {
    displayName: '',
    avatar: AVATAR_POR_DEFECTO,
    birth: SIN_FECHA,
    santo: SIN_SANTO,
};

/** «AAAA-MM-DD» con año, o `null` si faltan día o mes; sin año escribe el marcador 1904. */
function fechaDeCumpleanos({ day, month, year }: DatosSeleccion): string | null {
    if (!day || !month) return null;

    return formatProfileDate({
        day: Number(day),
        month: Number(month),
        year: Number(year) || YEARLESS_BIRTH_YEAR,
    });
}

/** El santo se guarda con el año fijo `2000` (bisiesto) y sólo se muestra día y mes (S11). */
function fechaDeSanto({ day, month }: SantoSeleccion): string | null {
    if (!day || !month) return null;

    return formatProfileDate({ day: Number(day), month: Number(month), year: SANTO_YEAR });
}

function formularioDeFila(fila: ProfileRowValues): DatosForm {
    const cumple = parseProfileDate(
        typeof fila.birth_date === 'string' ? fila.birth_date : null,
    );
    const santo = parseProfileDate(typeof fila.name_day === 'string' ? fila.name_day : null);

    return {
        displayName: normalizedColumnValue(fila.display_name) ?? '',
        avatar: normalizedColumnValue(fila.avatar_url) ?? AVATAR_POR_DEFECTO,
        birth: cumple
            ? {
                  day: String(cumple.day),
                  month: String(cumple.month),
                  year: cumple.year === YEARLESS_BIRTH_YEAR ? '' : String(cumple.year),
              }
            : SIN_FECHA,
        santo: santo
            ? { day: String(santo.day), month: String(santo.month) }
            : SIN_SANTO,
    };
}

/** Las opciones de día que existen en ese mes y año (el año vacío usa uno bisiesto). */
function opcionesDeDia(month: string, year: string): ProfileSelectOption[] {
    const mes = Number(month) || 1;
    const anio = Number(year) || YEARLESS_BIRTH_YEAR;
    const dias = daysInMonth(anio, mes);

    return [
        { value: '', label: '—' },
        ...Array.from({ length: dias }, (_, indice) => ({
            value: String(indice + 1),
            label: String(indice + 1),
        })),
    ];
}

const OPCIONES_DE_MES: readonly ProfileSelectOption[] = [
    { value: '', label: '—' },
    ...MONTH_NAMES.map((nombre, indice) => ({ value: String(indice + 1), label: nombre })),
];

export interface ProfileDatosSectionProps {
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

export function ProfileDatosSection({
    userId,
    variant = 'screen',
    onBack,
    onSaved,
    otherSummary = '',
    onOpenOther,
}: ProfileDatosSectionProps) {
    const { showToast, ToastComponent } = useToast();

    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [original, setOriginal] = useState<ProfileRowValues | null>(null);
    const [form, setForm] = useState<DatosForm>(FORM_VACIO);
    const [avatarSheetOpen, setAvatarSheetOpen] = useState(false);
    const [savingAvatar, setSavingAvatar] = useState(false);

    const { saving, saveError, saved, save, touch } = useProfileSectionSave(userId, onSaved);

    /**
     * Cada lectura lleva su número: si se reintenta la carga mientras la anterior sigue en vuelo,
     * sólo la última puede dejar su resultado (y su `loading`), como en el refrésculo del índice.
     */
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

            console.error('Error cargando tus datos:', err);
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

    const nombre = form.displayName.trim();
    const nombreInvalido = nombre.length < MIN_NAME_LENGTH;

    /**
     * Una fecha **a medias** —alguna pieza elegida y otra no— no se puede guardar: el guardado
     * escribiría `null` y borraría lo que el usuario no quería borrar. Vacía del todo sí vale.
     */
    const cumpleVacio = !form.birth.day && !form.birth.month && !form.birth.year;
    const cumpleAMedias = !cumpleVacio && !(form.birth.day && form.birth.month);
    const santoVacio = !form.santo.day && !form.santo.month;
    const santoAMedias = !santoVacio && !(form.santo.day && form.santo.month);
    const fechaAMedias = cumpleAMedias || santoAMedias;

    const anioGuardado = form.birth.year;
    const anios: ProfileSelectOption[] = useMemo(() => {
        const ventana = birthYearOptions().map(String);
        // Un año guardado fuera de la ventana (p. ej. 1900) se añade al final para que
        // se siga viendo en vez de pintar el selector vacío.
        const lista =
            anioGuardado && !ventana.includes(String(anioGuardado))
                ? [...ventana, String(anioGuardado)]
                : ventana;
        return [{ value: '', label: 'Sin año' }, ...lista.map((anio) => ({ value: anio, label: formatBirthYear(Number(anio)) }))];
    }, [anioGuardado]);

    const opcionesCumpleDia = useMemo(
        () => opcionesDeDia(form.birth.month, form.birth.year),
        [form.birth.month, form.birth.year],
    );
    const opcionesSantoDia = useMemo(
        () => opcionesDeDia(form.santo.month, String(SANTO_YEAR)),
        [form.santo.month],
    );

    const cambiarNombre = useCallback(
        (valor: string) => {
            touch();
            setForm((actual) => ({ ...actual, displayName: valor }));
        },
        [touch],
    );

    const fijarDiaCumple = useCallback(
        (valor: string) => {
            touch();
            setForm((actual) => ({ ...actual, birth: { ...actual.birth, day: valor } }));
        },
        [touch],
    );

    /**
     * Al cambiar el mes (o el año) se recorta el día al último que existe: elegir «31» y pasar a
     * febrero no puede dejar una fecha que no existe en el calendario.
     */
    const fijarMesCumple = useCallback(
        (valor: string) => {
            touch();
            setForm((actual) => {
                const max = daysInMonth(Number(actual.birth.year) || SANTO_YEAR, Number(valor) || 1);
                const dia = Number(actual.birth.day) > max ? String(max) : actual.birth.day;

                return { ...actual, birth: { ...actual.birth, month: valor, day: dia } };
            });
        },
        [touch],
    );

    const fijarAnioCumple = useCallback(
        (valor: string) => {
            touch();
            setForm((actual) => {
                const max = daysInMonth(
                    Number(valor) || SANTO_YEAR,
                    Number(actual.birth.month) || 1,
                );
                const dia = Number(actual.birth.day) > max ? String(max) : actual.birth.day;

                return { ...actual, birth: { ...actual.birth, year: valor, day: dia } };
            });
        },
        [touch],
    );

    const fijarDiaSanto = useCallback(
        (valor: string) => {
            touch();
            setForm((actual) => ({ ...actual, santo: { ...actual.santo, day: valor } }));
        },
        [touch],
    );

    const fijarMesSanto = useCallback(
        (valor: string) => {
            touch();
            setForm((actual) => {
                const max = daysInMonth(SANTO_YEAR, Number(valor) || 1);
                const dia = Number(actual.santo.day) > max ? String(max) : actual.santo.day;

                return { ...actual, santo: { ...actual.santo, month: valor, day: dia } };
            });
        },
        [touch],
    );

    /** El dibujo, como en el índice: se guarda al elegirlo y sólo `avatar_url` de la fila propia. */
    const elegirDibujo = useCallback(
        async (emoji: string) => {
            const anterior = form.avatar;

            setForm((actual) => ({ ...actual, avatar: emoji }));
            setSavingAvatar(true);

            try {
                await saveProfileAvatar(userId, emoji);
                onSaved?.({ avatar_url: emoji });
            } catch (err) {
                console.error('Error actualizando el dibujo:', err);
                setForm((actual) => ({ ...actual, avatar: anterior }));
                showToast(SAVE_COPY.avatarFailed, 'error');
            } finally {
                setSavingAvatar(false);
            }
        },
        [form.avatar, onSaved, showToast, userId],
    );

    const guardar = useCallback(async () => {
        // Sin la fila leída no hay nada con lo que comparar: guardar aquí fingiría un guardado.
        if (!original || nombreInvalido || fechaAMedias) return;

        const patch = changedProfileColumns(original, {
            display_name: form.displayName,
            birth_date: fechaDeCumpleanos(form.birth),
            name_day: fechaDeSanto(form.santo),
        });

        const guardado = await save(patch);

        if (guardado) {
            setOriginal((actual) => ({ ...(actual ?? {}), ...patch }));
        }
    }, [fechaAMedias, form.birth, form.displayName, form.santo, nombreInvalido, original, save]);

    if (loading) {
        return (
            <ProfileSectionSkeleton message="Cargando tus datos" testID="profile-datos-loading" />
        );
    }

    const saveState: SaveBarState = !original
        ? 'load-error'
        : nombreInvalido
          ? 'name-error'
          : fechaAMedias
            ? 'date-error'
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
            <View className="mt-2.5 flex-row items-start gap-3.5 rounded-[18px] border border-border bg-surface-container-lowest px-3.5 py-3 shadow-sh-1">
                <ProfileAvatarButton
                    avatar={form.avatar}
                    onPress={() => setAvatarSheetOpen(true)}
                    testID="profile-section-avatar"
                />

                <View className="min-w-0 flex-1">
                    <Text className={LABEL}>Tu nombre</Text>
                    <TextInput
                        testID="profile-name-input"
                        value={form.displayName}
                        onChangeText={cambiarNombre}
                        accessibilityLabel="Tu nombre"
                        aria-invalid={nombreInvalido}
                        accessibilityDescribedBy={
                            nombreInvalido ? 'profile-name-error' : 'profile-name-hint'
                        }
                        autoCapitalize="words"
                        autoComplete="nickname"
                        autoCorrect={false}
                        placeholder="Tu nombre"
                        placeholderTextColor={PLACEHOLDER_INK}
                        className={`${FIELD_BASE} ${nombreInvalido ? FIELD_INVALID : FIELD_IDLE}`}
                    />

                    {nombreInvalido ? (
                        <View className="mt-1.5 flex-row items-start gap-[7px]">
                            <AppIcon
                                name="alert-triangle"
                                size={18}
                                className="mt-px text-danger"
                                accessibilityElementsHidden
                                importantForAccessibility="no"
                            />
                            <Text
                                nativeID="profile-name-error"
                                testID="profile-name-error"
                                className="flex-1 text-[16px] font-sans-bold leading-[1.35] text-danger-dark"
                            >
                                {SAVE_COPY.nameInvalid}
                            </Text>
                        </View>
                    ) : (
                        <Text
                            nativeID="profile-name-hint"
                            className="mt-1.5 text-[16px] leading-[1.35] text-ink-2"
                        >
                            Mínimo 3 letras. Es el nombre que verán tus grupos.
                        </Text>
                    )}
                </View>
            </View>

            <View className="mt-4">
                <View className="flex-row flex-wrap items-baseline gap-2">
                    <Text
                        accessibilityRole="header"
                        className="text-[24px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
                    >
                        Tus fechas
                    </Text>
                    <Text className="text-[16px] font-sans leading-[1.3] text-ink-2">
                        Solo el día y el mes
                    </Text>
                </View>

                <View className="mt-2.5 rounded-[18px] border border-border bg-surface-container-lowest px-3.5 py-3 shadow-sh-1">
                    <Text className="mb-2 text-[18px] font-sans-bold leading-[1.25] text-ink">
                        Tu cumpleaños
                    </Text>
                    <View className="flex-row gap-2.5">
                        <View className="w-[104px]">
                            <ProfileSelect
                                label="Día"
                                value={form.birth.day}
                                options={opcionesCumpleDia}
                                onChange={fijarDiaCumple}
                                testID="profile-birth-day"
                            />
                        </View>
                        <View className="min-w-0 flex-1">
                            <ProfileSelect
                                label="Mes"
                                value={form.birth.month}
                                options={OPCIONES_DE_MES}
                                onChange={fijarMesCumple}
                                testID="profile-birth-month"
                            />
                        </View>
                        <View className="w-[104px]">
                            <ProfileSelect
                                label="Año"
                                value={form.birth.year}
                                options={anios}
                                onChange={fijarAnioCumple}
                                testID="profile-birth-year"
                            />
                        </View>
                    </View>

                    {cumpleAMedias ? (
                        <Text
                            nativeID="profile-birth-error"
                            testID="profile-birth-error"
                            role="alert"
                            className="mt-1.5 text-[16px] font-sans-bold leading-[1.35] text-danger-dark"
                        >
                            {SAVE_COPY.birthIncomplete}
                        </Text>
                    ) : null}

                    <Text className="mb-2 mt-3.5 text-[18px] font-sans-bold leading-[1.25] text-ink">
                        Tu santo{' '}
                        <Text className="text-[16px] font-sans text-ink-2">(opcional)</Text>
                    </Text>
                    <View className="flex-row gap-2.5">
                        <View className="w-[104px]">
                            <ProfileSelect
                                label="Día"
                                value={form.santo.day}
                                options={opcionesSantoDia}
                                onChange={fijarDiaSanto}
                                testID="profile-santo-day"
                            />
                        </View>
                        <View className="min-w-0 flex-1">
                            <ProfileSelect
                                label="Mes"
                                value={form.santo.month}
                                options={OPCIONES_DE_MES}
                                onChange={fijarMesSanto}
                                testID="profile-santo-month"
                            />
                        </View>
                    </View>

                    {santoAMedias ? (
                        <Text
                            nativeID="profile-santo-error"
                            testID="profile-santo-error"
                            role="alert"
                            className="mt-1.5 text-[16px] font-sans-bold leading-[1.35] text-danger-dark"
                        >
                            {SAVE_COPY.santoIncomplete}
                        </Text>
                    ) : null}
                </View>
            </View>
        </>
    );

    return (
        <>
            {variant === 'panel' ? (
                <ProfileSectionPanel
                    index={1}
                    title="Tus datos y fechas"
                    subtitle="Así te ven tus grupos. Solo se guarda este apartado."
                    saved={saved && !saveError}
                    saveState={saveState}
                    saving={saving}
                    onSave={() => void guardar()}
                    saveTestID="profile-datos-save"
                    banner={banner}
                    other={{
                        title: 'Tallas y gustos',
                        summary: otherSummary,
                        onPress: onOpenOther ?? (() => {}),
                    }}
                    testID="profile-datos-panel"
                >
                    {original ? campos : null}
                </ProfileSectionPanel>
            ) : (
                <ProfileSectionScreen
                    title="Tus datos y fechas"
                    subtitle="Solo cambias lo de esta pantalla."
                    onBack={onBack ?? (() => {})}
                    saveState={saveState}
                    saving={saving}
                    onSave={() => void guardar()}
                    saveTestID="profile-datos-save"
                    banner={banner}
                    testID="profile-datos"
                >
                    {original ? campos : null}
                </ProfileSectionScreen>
            )}

            <AvatarSheet
                isOpen={avatarSheetOpen}
                avatar={form.avatar}
                saving={savingAvatar}
                onChoose={(emoji) => void elegirDibujo(emoji)}
                onClose={() => setAvatarSheetOpen(false)}
            />

            {ToastComponent}
        </>
    );
}
