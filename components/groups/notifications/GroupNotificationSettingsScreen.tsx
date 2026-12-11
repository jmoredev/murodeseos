import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { AuthBackLink } from '@/components/auth/AuthBackLink';
import { ProfileSelect, type ProfileSelectOption } from '@/components/profile/ProfileSelect';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { useToast } from '@/components/Toast';
import {
    getGroupNotificationPreferences,
    setGroupNotificationPreferences,
    type GroupNotificationPreferences,
    type GroupNotificationType,
} from '@/lib/group-notification-preferences';
import { SAVE_COPY } from '@/lib/profile/copy';
import {
    LEAD_DAYS_CHOICES,
    getGroupReminderLeadDays,
    leadDaysLabel,
    setGroupReminderLeadDays,
} from '@/lib/reminder-utils';
import { NOTIFICATIONS_COPY, GROUP_NOTIFICATION_ROWS } from './copy';
import { GroupNotificationsSkeleton } from './GroupNotificationsSkeleton';
import { NotificationSettingsLoadError } from './NotificationSettingsLoadError';
import { PreferenceSwitch } from './PreferenceSwitch';

/**
 * «Avisos de «Familia Martín»» (04 · P3, T7f · S4, S7, S18): la pantalla propia que sustituye al
 * modal de notificaciones del grupo, con las palabras y la forma del artboard.
 *
 * Las reglas del tramo que esta pantalla hace cumplir:
 *
 * - **Se dibujan cinco avisos**, mapeados sobre las claves que ya existen
 *   (`GROUP_NOTIFICATION_ROWS`): el sexto tipo guardado —`draw_performed`, el sorteo— no se enseña
 *   aquí y **su valor no se toca al guardar**.
 * - **Un solo guardado** con un solo botón: los cinco interruptores van en **una** escritura
 *   (`setGroupNotificationPreferences`), no una por interruptor.
 * - **La antelación es una lista corta** (3/7/14 días); un valor guardado fuera de la lista —el 15
 *   por defecto— se enseña tal cual y se conserva hasta que el usuario elija otro. La antelación se
 *   escribe sólo si cambió, y con la validación de siempre (`setGroupReminderLeadDays`, 1–365).
 * - **Un fallo se cuenta sin perder lo elegido:** ni el estado ni la antelación se revierten; el
 *   brindis de error se queda hasta que se cierre (patrón de `Toast`), y no se anuncia un guardado
 *   que no ocurrió.
 * - **La carga tiene las dos caras de T6a**: el esqueleto con la forma de la pantalla y, si falla,
 *   el aviso con «Reintentar».
 *
 * La ruta (`app/groups/[id]/avisos.tsx`) resuelve la sesión y el nombre del grupo; esta pieza no
 * habla de navegación, sólo recibe «volver» y el nombre para la vuelta.
 */

export interface GroupNotificationSettingsScreenProps {
    userId: string;
    groupId: string;
    /** El nombre del grupo: es la etiqueta de la vuelta («‹ Familia Martín»). */
    groupName: string;
    onBack: () => void;
}

/** Las opciones del selector: la lista corta del artboard y, si hace falta, el valor guardado. */
function leadDaysOptions(current: number): ProfileSelectOption[] {
    const values = (LEAD_DAYS_CHOICES as readonly number[]).includes(current)
        ? [...LEAD_DAYS_CHOICES]
        : [...LEAD_DAYS_CHOICES, current].sort((a, b) => a - b);

    return values.map((days) => ({ value: String(days), label: leadDaysLabel(days) }));
}

export function GroupNotificationSettingsScreen({
    userId,
    groupId,
    groupName,
    onBack,
}: GroupNotificationSettingsScreenProps) {
    const { showToast, ToastComponent } = useToast();

    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
    // Cambiar la clave reejecuta la carga: lo usa «Reintentar».
    const [retryNonce, setRetryNonce] = useState(0);

    const [preferences, setPreferences] = useState<GroupNotificationPreferences | null>(null);
    // Lo que la base tiene y lo que el usuario ha elegido: la comparación decide si hay que
    // escribir la antelación. Van por separado para no perder la elección si el guardado falla.
    const [storedLeadDays, setStoredLeadDays] = useState<number | null>(null);
    const [leadDays, setLeadDays] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            setLoading(true);
            setLoadFailed(false);
            try {
                // Las dos lecturas van juntas: la pantalla no se puede pintar sin ninguna de las dos
                // (sin preferencias no hay interruptores y sin antelación el selector mentiría).
                const [loadedPreferences, loadedLeadDays] = await Promise.all([
                    getGroupNotificationPreferences(userId, groupId),
                    getGroupReminderLeadDays(userId, groupId),
                ]);
                if (cancelled) return;
                setPreferences(loadedPreferences);
                setStoredLeadDays(loadedLeadDays);
                setLeadDays(loadedLeadDays);
            } catch (err) {
                if (cancelled) return;
                console.error('Error cargando los avisos del grupo:', err);
                setLoadFailed(true);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        void load();

        return () => {
            cancelled = true;
        };
    }, [userId, groupId, retryNonce]);

    const options = useMemo(() => (leadDays === null ? [] : leadDaysOptions(leadDays)), [leadDays]);

    if (loading) return <GroupNotificationsSkeleton />;

    if (loadFailed || preferences === null || leadDays === null) {
        return <NotificationSettingsLoadError onRetry={() => setRetryNonce((nonce) => nonce + 1)} />;
    }

    const toggle = (type: GroupNotificationType) => {
        if (saving) return; // Lo que se ve es lo que se está escribiendo: no se toca.
        setPreferences((current) => (current ? { ...current, [type]: !current[type] } : current));
    };

    const save = async () => {
        if (saving) return;
        setSaving(true);
        try {
            // Una escritura con los cinco tipos dibujados; `draw_performed` no viaja.
            const values = GROUP_NOTIFICATION_ROWS.reduce<Partial<GroupNotificationPreferences>>(
                (acc, row) => ({ ...acc, [row.type]: preferences[row.type] }),
                {},
            );
            await setGroupNotificationPreferences(userId, groupId, values);

            if (leadDays !== storedLeadDays) {
                await setGroupReminderLeadDays(userId, groupId, leadDays);
                setStoredLeadDays(leadDays);
            }

            showToast(SAVE_COPY.savedBanner);
        } catch (err) {
            // Lo elegido se queda como está: reintentar el guardado no exige volver a elegirlo.
            console.error('Error guardando los avisos del grupo:', err);
            showToast(SAVE_COPY.saveFailed, 'error');
        } finally {
            setSaving(false);
        }
    };

    return (
        <View testID="avisos" className="flex-1 bg-surface">
            <ScrollView className="flex-1" contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
                {/* El mismo ancho de columna que el formulario del deseo: en escritorio la pantalla
                    no se estira a 1180 px, que es una línea de texto ilegible. */}
                <View className="w-full max-w-[560px] self-center">
                    <AuthBackLink label={groupName} onPress={onBack} testID="avisos-back" />

                    <Text
                        accessibilityRole="header"
                        className="mt-1 text-[28px] font-display-extrabold leading-[1.15] tracking-[-0.02em] text-ink"
                    >
                        {NOTIFICATIONS_COPY.title}
                    </Text>
                    <Text className="mt-1.5 text-[17px] font-sans leading-[1.4] text-ink-2">
                        {NOTIFICATIONS_COPY.legend}
                    </Text>

                    <View role="group" aria-label={NOTIFICATIONS_COPY.legend} className="mt-3.5">
                        {GROUP_NOTIFICATION_ROWS.map((row, index) => (
                            <View
                                key={row.type}
                                className={`flex-row items-center gap-3 py-2.5 ${
                                    index === GROUP_NOTIFICATION_ROWS.length - 1
                                        ? 'pb-1'
                                        : 'border-b border-border'
                                }`}
                            >
                                <View className="min-w-0 flex-1">
                                    <Text className="text-[17px] font-sans-bold leading-[1.3] text-ink">
                                        {row.title}
                                    </Text>
                                    <Text className="mt-0.5 text-[16px] font-sans leading-[1.35] text-ink-2">
                                        {row.description}
                                    </Text>
                                </View>
                                <PreferenceSwitch
                                    title={row.title}
                                    description={row.description}
                                    checked={preferences[row.type]}
                                    onToggle={() => toggle(row.type)}
                                    disabled={saving}
                                />
                            </View>
                        ))}
                    </View>

                    <View className="mt-5" pointerEvents={saving ? 'none' : 'auto'} aria-disabled={saving}>
                        <ProfileSelect
                            label={NOTIFICATIONS_COPY.leadDaysLabel}
                            value={String(leadDays)}
                            options={options}
                            onChange={(value) => {
                                if (!saving) setLeadDays(Number(value));
                            }}
                            testID="avisos-antelacion"
                        />
                    </View>

                    <PrimaryButton
                        onPress={save}
                        accessibilityLabel={NOTIFICATIONS_COPY.save}
                        testID="avisos-save"
                        className="mt-4"
                        textClassName="text-on-primary font-sans-bold text-[17px]"
                    >
                        {saving ? 'Guardando…' : NOTIFICATIONS_COPY.save}
                    </PrimaryButton>

                    <Text className="mt-2.5 text-[16px] font-sans leading-[1.4] text-ink-2">
                        {NOTIFICATIONS_COPY.note}
                    </Text>
                </View>
            </ScrollView>

            {ToastComponent}
        </View>
    );
}
