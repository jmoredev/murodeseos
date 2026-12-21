import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { ProfileSelect, type ProfileSelectOption } from '@/components/profile/ProfileSelect';
import { firstParam, sanitizeNext } from '@/lib/auth/next';
import { AVATARS } from '@/lib/profile/avatars';
import {
    birthYearOptions,
    daysInMonth,
    formatProfileDate,
    MONTH_NAMES,
    SANTO_YEAR,
    YEARLESS_BIRTH_YEAR,
} from '@/lib/profile/dates';
import { findSaint, normalizeSaintName } from '@/lib/profile/santoral';

/**
 * Alta del usuario nuevo, en dos pasos (`02-personas-primero.html` · 1b y 1c, S26/S27):
 *
 * - **Paso 1 (identidad)**: dibujo entre los 8 primeros `AVATARS` —al azar si el perfil no tiene
 *   ninguno—, vista previa «Así te verán» y nombre obligatorio (mínimo 3 caracteres).
 * - **Paso 2 (fechas)**: cumpleaños con día, mes y año **opcional** (sin año se guarda el año
 *   marcador `1904`, bisiesto) y santo con día y mes, año fijo `2000` (S11). Si el primer nombre
 *   está en el santoral propio, se sugiere su primera fecha del año con «Sí, es ese» / «No, otra
 *   fecha»; «No, otra fecha» descarta la sugerencia de ese nombre (otro nombre vuelve a sugerir)
 *   y descubre y enfoca los selectores manuales.
 *
 * El nombre sigue siendo el **único** dato obligatorio. «Guardar y continuar» y «Ahora no» hacen
 * **un solo `upsert`** con nombre, dibujo y fechas (las fechas a `null` en «Ahora no»); las tallas
 * y el estilo ya no se piden aquí y **sus columnas no se incluyen** en el upsert, así que un perfil
 * que ya las tenga no las pierde. Al guardar se continúa al `next` interno de T10b2 si lo hay; si
 * no, a «Tu primer deseo» (`/onboarding/primer-deseo`, T10c2) si aún no tiene deseos, y a la
 * portada si ya los tiene o no se pueden contar.
 */

const SETUP_AVATARS = AVATARS.slice(0, 8);

function avatarAlAzar(): string {
    const indice = Math.floor(Math.random() * SETUP_AVATARS.length);
    return SETUP_AVATARS[indice]?.emoji ?? SETUP_AVATARS[0].emoji;
}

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

/** `true` sólo si se pudo contar y no hay ninguno: ante la duda, la portada (S27, T10c2). */
async function notieneDeseos(userId: string): Promise<boolean> {
    try {
        const { count, error } = await supabase
            .from('wishlist_items')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', userId);
        return !error && count === 0;
    } catch {
        return false;
    }
}

export default function ProfileSetupPage() {
    const router = useRouter();
    const params = useLocalSearchParams();
    const next = sanitizeNext(firstParam(params.next));
    const [step, setStep] = useState<'identity' | 'dates'>('identity');
    const [displayName, setDisplayName] = useState('');
    const [selectedAvatar, setSelectedAvatar] = useState<string>(() => avatarAlAzar());
    const [birthDay, setBirthDay] = useState('');
    const [birthMonth, setBirthMonth] = useState('');
    const [birthYear, setBirthYear] = useState('');
    const [santoDay, setSantoDay] = useState('');
    const [santoMonth, setSantoMonth] = useState('');
    /** Nombre (normalizado) cuya sugerencia se descartó; otro nombre vuelve a sugerir. */
    const [santoDescartadoPara, setSantoDescartadoPara] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const santoDayRef = useRef<any>(null);
    const focusSantoRef = useRef(false);
    /** El dibujo que elige la persona no lo pisa la lectura del perfil que llega después. */
    const avatarElegidoRef = useRef(false);

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (cancelled) return;
                if (!user) {
                    router.replace('/login');
                    return;
                }

                const { data } = await supabase
                    .from('profiles')
                    .select('avatar_url')
                    .eq('id', user.id)
                    .maybeSingle();
                if (cancelled) return;

                const guardado = typeof data?.avatar_url === 'string' ? data.avatar_url.trim() : '';
                if (guardado && !avatarElegidoRef.current) setSelectedAvatar(guardado);
            } catch (err) {
                console.error('Error cargando el perfil del alta:', err);
            }
        };

        void load();

        return () => {
            cancelled = true;
        };
    }, [router]);

    useEffect(() => {
        if (step !== 'dates' || !focusSantoRef.current) return;

        focusSantoRef.current = false;
        const nodo = santoDayRef.current;
        if (nodo && typeof nodo.focus === 'function') nodo.focus();
    }, [step, santoDescartadoPara]);

    const nombreRecortado = displayName.trim();
    const primerNombre = nombreRecortado.split(/\s+/)[0] ?? '';
    const santoConDiaMes = Boolean(santoDay && santoMonth);
    const sugerencia =
        !santoConDiaMes && primerNombre !== '' && santoDescartadoPara !== normalizeSaintName(nombreRecortado)
            ? findSaint(nombreRecortado)
            : null;
    const sugerenciaTexto = sugerencia
        ? `Sugerencia: el santo de ${primerNombre} es el ${sugerencia.day} de ${
              MONTH_NAMES[sugerencia.month - 1]
          }. ¿Es el tuyo?`
        : null;

    const opcionesAnio = useMemo<ProfileSelectOption[]>(() => {
        return [
            { value: '', label: 'Sin año' },
            ...birthYearOptions().map((anio) => ({ value: String(anio), label: String(anio) })),
        ];
    }, []);

    const opcionesCumpleDia = useMemo(
        () => opcionesDeDia(birthMonth, birthYear),
        [birthMonth, birthYear],
    );
    const opcionesSantoDia = useMemo(
        () => opcionesDeDia(santoMonth, String(SANTO_YEAR)),
        [santoMonth],
    );

    const cumpleConDiaMes = Boolean(birthDay && birthMonth);
    const cumpleIncompleto =
        !cumpleConDiaMes && Boolean(birthDay || birthMonth || birthYear);
    const santoIncompleto = !santoConDiaMes && Boolean(santoDay || santoMonth);

    const cambiarDiaCumple = (valor: string) => setBirthDay(valor);
    const cambiarMesCumple = (valor: string) => {
        setBirthMonth(valor);
        const max = daysInMonth(Number(birthYear) || YEARLESS_BIRTH_YEAR, Number(valor) || 1);
        if (Number(birthDay) > max) setBirthDay(String(max));
    };
    const cambiarAnioCumple = (valor: string) => {
        setBirthYear(valor);
        const max = daysInMonth(Number(valor) || YEARLESS_BIRTH_YEAR, Number(birthMonth) || 1);
        if (Number(birthDay) > max) setBirthDay(String(max));
    };
    const cambiarDiaSanto = (valor: string) => setSantoDay(valor);
    const cambiarMesSanto = (valor: string) => {
        setSantoMonth(valor);
        const max = daysInMonth(SANTO_YEAR, Number(valor) || 1);
        if (Number(santoDay) > max) setSantoDay(String(max));
    };

    const handleContinue = () => {
        if (displayName.trim().length < 3) {
            setError('El nombre debe tener al menos 3 caracteres');
            return;
        }

        setError('');
        setStep('dates');
    };

    const handleSave = async (omitirFechas: boolean) => {
        if (loading) return;

        if (displayName.trim().length < 3) {
            setError('El nombre debe tener al menos 3 caracteres');
            return;
        }

        if (!omitirFechas && cumpleIncompleto) {
            setError('Completa el día y el mes del cumpleaños, o déjalo vacío.');
            return;
        }

        if (!omitirFechas && santoIncompleto) {
            setError('Completa el día y el mes del santo, o déjalo vacío.');
            return;
        }

        setLoading(true);
        setError('');

        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('No se encontró el usuario');

            const birthDate = !omitirFechas && cumpleConDiaMes
                ? formatProfileDate({
                      day: Number(birthDay),
                      month: Number(birthMonth),
                      year: Number(birthYear) || YEARLESS_BIRTH_YEAR,
                  })
                : null;
            const nameDay = !omitirFechas && santoConDiaMes
                ? formatProfileDate({
                      day: Number(santoDay),
                      month: Number(santoMonth),
                      year: SANTO_YEAR,
                  })
                : null;

            const { error: updateError } = await supabase
                .from('profiles')
                .upsert({
                    id: user.id,
                    display_name: displayName.trim(),
                    avatar_url: selectedAvatar,
                    birth_date: birthDate,
                    name_day: nameDay,
                    updated_at: new Date().toISOString(),
                });

            if (updateError) throw updateError;

            // Con `next` (una invitación) se sigue a `next` sin pasar por «Tu primer deseo»
            // (S27). Sin él, quien todavía no tiene deseos aterriza en 1d (T10c2); el resto, y
            // cualquier fallo al contarlos, va a la portada: contar no puede bloquear el alta.
            if (next) {
                router.replace(next as never);
            } else if (await notieneDeseos(user.id)) {
                router.replace({
                    pathname: '/onboarding/primer-deseo',
                    params: { nombre: displayName.trim().split(/\s+/)[0], dibujo: selectedAvatar },
                } as never);
            } else {
                router.replace('/');
            }
        } catch (err: any) {
            console.error('Error in profile setup:', err);
            setError(err?.message || 'Error al guardar el perfil');
        } finally {
            setLoading(false);
        }
    };

    const aceptarSanto = () => {
        if (!sugerencia) return;
        setSantoDay(String(sugerencia.day));
        setSantoMonth(String(sugerencia.month));
    };

    const rechazarSanto = () => {
        focusSantoRef.current = true;
        setSantoDescartadoPara(normalizeSaintName(nombreRecortado));
    };

    return (
        <SafeAreaView className="flex-1 bg-surface">
            <ScrollView
                className="flex-1"
                contentContainerStyle={{
                    flexGrow: 1,
                    width: '100%',
                    maxWidth: 448,
                    alignSelf: 'center',
                    paddingHorizontal: 16,
                    paddingBottom: 28,
                    paddingTop: 16,
                }}
                keyboardShouldPersistTaps="handled"
            >
                <View className="flex-row items-center gap-3 py-1">
                    <View className="flex-1 flex-row gap-1.5">
                        <View className={`h-2 flex-1 rounded-full ${step === 'identity' ? 'bg-primary' : 'bg-border-strong'}`} />
                        <View className={`h-2 flex-1 rounded-full ${step === 'dates' ? 'bg-primary' : 'bg-border-strong'}`} />
                    </View>
                    <Text className="text-[16px] font-sans-bold text-ink-2">
                        {step === 'identity' ? 'Paso 1 de 2' : 'Paso 2 de 2'}
                    </Text>
                </View>

                {step === 'identity' ? (
                    <>
                        <Text className="mt-2.5 text-[28px] font-display-extrabold leading-[1.15] tracking-[-0.02em] text-ink">
                            ¿Cómo te van a ver los demás?
                        </Text>
                        <Text className="mt-2 text-[17px] font-sans leading-[1.4] text-ink-2">
                            Tu familia y tus amigos te verán con este nombre y este dibujo.
                        </Text>

                        <View
                            testID="setup-preview"
                            className="mt-4 items-center rounded-[18px] border border-border bg-surface-container-lowest px-4 py-4 shadow-sh-1"
                        >
                            <Text className="text-[16px] font-sans-bold text-primary-dark">
                                Así te verán
                            </Text>
                            <Text testID="setup-preview-avatar" style={{ fontSize: 44, lineHeight: 52 }}>
                                {selectedAvatar}
                            </Text>
                            <Text
                                testID="setup-preview-name"
                                className="mt-1 text-[25px] font-sans-bold leading-[1.15] tracking-[-0.015em] text-ink"
                            >
                                {displayName.trim() || 'Tu nombre'}
                            </Text>
                        </View>

                        <View className="mt-4">
                            <Text className="mb-2 text-[18px] font-sans-bold leading-[1.25] text-ink">
                                Elige tu dibujo
                            </Text>
                            <View className="flex-row flex-wrap gap-2">
                                {SETUP_AVATARS.map(({ emoji, name }) => {
                                    const elegido = emoji === selectedAvatar;

                                    return (
                                        <Pressable
                                            key={emoji}
                                            onPress={() => {
                                                avatarElegidoRef.current = true;
                                                setSelectedAvatar(emoji);
                                            }}
                                            accessibilityRole="radio"
                                            accessibilityState={{ checked: elegido }}
                                            aria-checked={elegido}
                                            accessibilityLabel={elegido ? `${name} · Elegido` : name}
                                            testID={`setup-avatar-${name}`}
                                            className={`relative h-[62px] w-[62px] items-center justify-center rounded-2xl border-2 active:opacity-90 ${
                                                elegido
                                                    ? 'border-primary bg-selected'
                                                    : 'border-border-strong bg-surface-container-lowest'
                                            }`}
                                        >
                                            <Text style={{ fontSize: 28, lineHeight: 32 }}>{emoji}</Text>
                                            {elegido ? (
                                                <View
                                                    aria-hidden
                                                    accessibilityElementsHidden
                                                    importantForAccessibility="no-hide-descendants"
                                                    className="absolute -right-2 -top-2 h-6 w-6 items-center justify-center rounded-full bg-primary shadow-sh-1"
                                                >
                                                    <AppIcon name="check" size={14} className="text-on-primary" />
                                                </View>
                                            ) : null}
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </View>

                        <View className="mt-4">
                            <Text className="mb-1.5 text-[17px] font-sans-bold leading-[1.25] text-ink">
                                Tu nombre o apodo
                            </Text>
                            <TextInput
                                value={displayName}
                                onChangeText={(valor) => {
                                    setDisplayName(valor);
                                    if (error) setError('');
                                }}
                                placeholder="Ej: Lucía"
                                placeholderTextColor="#5C4033"
                                autoCapitalize="words"
                                autoComplete="nickname"
                                autoCorrect={false}
                                accessibilityLabel="Tu nombre o apodo"
                                testID="setup-name-input"
                                className="h-14 w-full rounded-[14px] border-2 border-border-control bg-surface-container-lowest px-3.5 text-[17px] font-sans text-ink"
                            />
                            <Text className="mt-1.5 text-[16px] font-sans leading-[1.35] text-ink-2">
                                Mínimo 3 caracteres.
                            </Text>
                        </View>

                        {error ? (
                            <View className="mt-4 rounded-[16px] border-2 border-danger-line bg-danger-soft p-3">
                                <Text className="text-[16px] font-sans-bold text-danger-dark">{error}</Text>
                            </View>
                        ) : null}

                        <View className="mt-4">
                            <PrimaryButton
                                onPress={handleContinue}
                                testID="setup-continue-button"
                                textClassName="text-on-primary font-sans-bold text-[17px]"
                                accessibilityLabel="Continuar"
                            >
                                Continuar
                            </PrimaryButton>
                        </View>
                    </>
                ) : (
                    <>
                        <Pressable
                            onPress={() => {
                                setError('');
                                setStep('identity');
                            }}
                            disabled={loading}
                            accessibilityRole="button"
                            accessibilityLabel="Volver al paso anterior"
                            accessibilityState={{ disabled: loading }}
                            testID="setup-back-button"
                            className={`mt-2 min-h-[48px] flex-row items-center gap-1 self-start rounded-[12px] pl-1 pr-3 active:opacity-70 ${loading ? 'opacity-50' : ''}`}
                        >
                            <AppIcon name="chevron-left" size={20} className="text-primary-dark" />
                            <Text className="text-[17px] font-sans-bold text-primary-dark">Atrás</Text>
                        </Pressable>

                        <Text className="mt-1 text-[28px] font-display-extrabold leading-[1.15] tracking-[-0.02em] text-ink">
                            ¿Cuándo lo celebras?
                        </Text>
                        <Text className="mt-2 text-[17px] font-sans leading-[1.4] text-ink-2">
                            Así tu familia sabrá cuándo regalarte. El año es opcional.
                        </Text>

                        <View className="mt-4">
                            <Text className="mb-2 text-[18px] font-sans-bold leading-[1.25] text-ink">
                                Tu cumpleaños
                            </Text>
                            <View className="flex-row gap-2.5">
                                <View className="w-[104px]">
                                    <ProfileSelect
                                        label="Día"
                                        value={birthDay}
                                        options={opcionesCumpleDia}
                                        onChange={cambiarDiaCumple}
                                        testID="setup-birth-day"
                                    />
                                </View>
                                <View className="min-w-0 flex-1">
                                    <ProfileSelect
                                        label="Mes"
                                        value={birthMonth}
                                        options={OPCIONES_DE_MES}
                                        onChange={cambiarMesCumple}
                                        testID="setup-birth-month"
                                    />
                                </View>
                                <View className="w-[112px]">
                                    <ProfileSelect
                                        label="Año"
                                        value={birthYear}
                                        options={opcionesAnio}
                                        onChange={cambiarAnioCumple}
                                        testID="setup-birth-year"
                                    />
                                </View>
                            </View>
                        </View>

                        <View className="mt-4">
                            <Text className="mb-2 text-[18px] font-sans-bold leading-[1.25] text-ink">
                                Tu santo (opcional)
                            </Text>

                            {sugerenciaTexto ? (
                                <View
                                    testID="setup-santo-suggestion"
                                    className="rounded-[16px] border border-border-strong bg-sand p-3.5"
                                >
                                    <Text className="text-[17px] font-sans leading-[1.35] text-ink">
                                        {sugerenciaTexto}
                                    </Text>
                                    <View className="mt-3 flex-row gap-2.5">
                                        <Pressable
                                            onPress={aceptarSanto}
                                            accessibilityRole="button"
                                            accessibilityLabel="Sí, es ese"
                                            testID="setup-santo-suggestion-yes"
                                            className="min-h-[48px] flex-1 items-center justify-center rounded-full border-2 border-primary bg-primary-soft px-3 py-2.5 active:opacity-90"
                                        >
                                            <Text className="text-[17px] font-sans-bold text-primary-dark">
                                                Sí, es ese
                                            </Text>
                                        </Pressable>
                                        <Pressable
                                            onPress={rechazarSanto}
                                            accessibilityRole="button"
                                            accessibilityLabel="No, otra fecha"
                                            testID="setup-santo-suggestion-no"
                                            className="min-h-[48px] flex-1 items-center justify-center rounded-full border-2 border-border-strong bg-surface-container-lowest px-3 py-2.5 active:opacity-90"
                                        >
                                            <Text className="text-[17px] font-sans-bold text-ink">
                                                No, otra fecha
                                            </Text>
                                        </Pressable>
                                    </View>
                                </View>
                            ) : (
                                <View className="flex-row gap-2.5">
                                    <View className="w-[104px]">
                                        <ProfileSelect
                                            label="Día"
                                            value={santoDay}
                                            options={opcionesSantoDia}
                                            onChange={cambiarDiaSanto}
                                            testID="setup-santo-day"
                                            triggerRef={santoDayRef}
                                        />
                                    </View>
                                    <View className="min-w-0 flex-1">
                                        <ProfileSelect
                                            label="Mes"
                                            value={santoMonth}
                                            options={OPCIONES_DE_MES}
                                            onChange={cambiarMesSanto}
                                            testID="setup-santo-month"
                                        />
                                    </View>
                                </View>
                            )}
                        </View>

                        {error ? (
                            <View className="mt-4 rounded-[16px] border-2 border-danger-line bg-danger-soft p-3">
                                <Text className="text-[16px] font-sans-bold text-danger-dark">{error}</Text>
                            </View>
                        ) : null}

                        <View className="mt-4">
                            <PrimaryButton
                                onPress={() => void handleSave(false)}
                                disabled={loading}
                                testID="setup-save-button"
                                textClassName="text-on-primary font-sans-bold text-[17px]"
                                accessibilityLabel="Guardar y continuar"
                            >
                                {loading ? 'Guardando...' : 'Guardar y continuar'}
                            </PrimaryButton>

                            <Pressable
                                onPress={() => void handleSave(true)}
                                disabled={loading}
                                accessibilityRole="button"
                                accessibilityLabel="Ahora no"
                                accessibilityState={{ disabled: loading }}
                                testID="setup-skip-button"
                                className={`mt-2 min-h-[48px] items-center justify-center rounded-[14px] px-3 py-2 active:opacity-70 ${loading ? 'opacity-50' : ''}`}
                            >
                                <Text className="text-[16px] font-sans-bold text-primary-dark underline">
                                    Ahora no
                                </Text>
                            </Pressable>

                            <Text className="mt-1 text-center text-[16px] font-sans leading-[1.35] text-ink-2">
                                Podrás añadirlas cuando quieras desde tu perfil.
                            </Text>
                        </View>
                    </>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}
