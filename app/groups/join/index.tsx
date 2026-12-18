import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter, useLocalSearchParams } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { joinGroup } from '@/lib/group-utils';
import { getInvitePreview, type InvitePreview } from '@/lib/groups/invite-preview';
import { joinNextPath, firstParam } from '@/lib/auth/next';
import { clearPendingInviteJoin, consumePendingInviteJoin, markPendingInviteJoin } from '@/lib/auth/pending-invite';
import { signOut } from '@/lib/sign-out';
import {
    CONFIRM_JOIN_ACTION,
    CONFIRM_JOIN_SIGNOUT_ACTION,
    CONFIRM_JOIN_SIGNOUT_ERROR,
    INVITED_LOGIN_ACTION,
    INVITED_WELCOME_BODY,
    INVITE_HOME_ACTION,
    INVITE_PREVIEW_ERROR,
    INVITE_RETRY_ACTION,
    INVITE_SIGNUP_ACTION,
    JOIN_ERROR_BODY,
    JOIN_ERROR_TITLE,
    confirmJoinTitle,
    confirmJoinUserName,
    invitedWelcomeTitle,
    isUnknownGroupCodeError,
    joinFailureMessage,
} from '@/lib/people/join';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { useTourTarget } from '@/components/tour/TourTargetProvider';

/**
 * La ruta de invitación (`/groups/join`, T10b2 y T10b3 · S7, S9, S26).
 *
 * Con `?code=` y sesión, une por `joinGroup` una sola vez (aunque StrictMode repita el efecto) y
 * aterriza en el grupo; ya miembro aterriza igual; un código inexistente dice «Ese código no
 * existe» con «Ir a Inicio»; un fallo de red ofrece «Volver a intentarlo» sin perder el código.
 * Si la sesión ya estaba abierta al abrir el enlace, pregunta antes de unir («Vas a unirte a
 * «<grupo>» como <nombre>» con «Unirme» y «No soy yo · Cerrar sesión»); sólo se salta la pregunta
 * cuando la ruta acaba de mandar al invitado al acceso o al alta de esta misma invitación (marca
 * de un solo uso en `sessionStorage`, nunca en la URL).
 * Sin sesión no lanza: enseña la bienvenida con la vista previa del RPC y lleva a acceso o alta
 * con un `next` interno que vuelve a esta ruta.
 *
 * Sin `?code=` queda el formulario manual de siempre, con el objetivo `unirse-form` del tour (S7).
 */

type PreviewState =
    | { status: 'loading' }
    | { status: 'ready'; preview: InvitePreview }
    | { status: 'missing' }
    | { status: 'error' };

type JoinAttempt =
    | { kind: 'joined'; groupId: string }
    | { kind: 'unknown' }
    | { kind: 'error'; message: string };

type JoinState =
    | { status: 'joining' }
    | { status: 'not-found' }
    | { status: 'error'; message: string }
    | { status: 'done' };

function firstText(value: string | string[] | undefined): string {
    return firstParam(value) ?? '';
}

function isNoSessionError(err: unknown): boolean {
    const e = err as { name?: string; code?: string; message?: string } | null;
    return (
        e?.name === 'AuthSessionMissingError' ||
        e?.code === 'AuthSessionMissing' ||
        /auth session missing/i.test(e?.message ?? '')
    );
}

async function readDisplayName(userId: string): Promise<string | null> {
    try {
        const { data } = await supabase
            .from('profiles')
            .select('display_name')
            .eq('id', userId)
            .maybeSingle();
        const raw = (data as { display_name?: unknown } | null)?.display_name;
        return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
    } catch {
        return null;
    }
}

async function readSession(): Promise<{
    failed?: unknown;
    userId?: string | null;
    displayName?: string | null;
    email?: string | null;
}> {
    try {
        const { data, error } = await supabase.auth.getUser();
        if (error && !isNoSessionError(error)) return { failed: error };
        const user = data?.user;
        if (!user) return { userId: null };
        return {
            userId: user.id,
            displayName: await readDisplayName(user.id),
            email: typeof user.email === 'string' ? user.email : null,
        };
    } catch (err) {
        if (isNoSessionError(err)) return { userId: null };
        console.error('No se pudo leer la sesión en /groups/join:', err);
        return { failed: err };
    }
}

export default function JoinGroupPage() {
    const router = useRouter();
    // Objetivo de la parada que explica el código de invitación (S3, S7): la tarjeta que contiene el
    // campo y el botón de unirse.
    const objetivoFormulario = useTourTarget('unirse-form');
    const params = useLocalSearchParams();
    const codeParam = firstText(params.code).trim();
    const tagParam = firstText(params.de).trim() || null;
    const hasInviteCode = codeParam.length > 0;

    const [code, setCode] = useState(codeParam);
    const [userId, setUserId] = useState<string | null | undefined>(undefined);
    const [viewerName, setViewerName] = useState('tu cuenta');
    const [joinApproved, setJoinApproved] = useState(false);
    const [signOutBusy, setSignOutBusy] = useState(false);
    const [signOutError, setSignOutError] = useState(false);
    const markerRef = useRef<{ key: string; auto: boolean } | null>(null);
    const [sessionFailed, setSessionFailed] = useState(false);
    const [sessionRetry, setSessionRetry] = useState(0);
    const [previewRetry, setPreviewRetry] = useState(0);
    const [joinRetry, setJoinRetry] = useState(0);
    const [previewStored, setPreviewStored] = useState<{ key: string; state: PreviewState } | null>(
        null,
    );
    const [joinStored, setJoinStored] = useState<{ key: string; state: JoinState } | null>(null);
    const joinAttemptRef = useRef<{ key: string; promise: Promise<JoinAttempt> } | null>(null);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [unknownCode, setUnknownCode] = useState(false);
    const manualBusyRef = useRef(false);

    // Sesión: un fallo real al leerla ofrece reintento; sólo «sin sesión» lleva a la bienvenida.
    // Si ya había sesión, la marca de un solo uso decide si se une directo (vuelta del acceso o
    // del alta de esta invitación) o si se pregunta antes (T10b3).
    useEffect(() => {
        let cancelled = false;
        void readSession().then((session) => {
            if (cancelled) return;
            setSessionFailed(Boolean(session.failed));
            if (session.failed) {
                setUserId(undefined);
                setJoinApproved(false);
                return;
            }
            const nextUserId = session.userId ?? null;
            setUserId(nextUserId);
            setViewerName(confirmJoinUserName(session.displayName, session.email));

            if (typeof nextUserId === 'string' && hasInviteCode) {
                const key = `${nextUserId}|${codeParam}`;
                if (!markerRef.current || markerRef.current.key !== key) {
                    markerRef.current = { key, auto: consumePendingInviteJoin(codeParam) };
                }
                setJoinApproved(markerRef.current.auto);
            } else {
                setJoinApproved(false);
            }
        });
        return () => { cancelled = true; };
    }, [sessionRetry, hasInviteCode, codeParam]);

    // La vista previa hace falta sin sesión y con sesión cuando toca preguntar: antes del acceso
    // no se une a nadie, y en la confirmación da el nombre del grupo.
    const previewKey =
        hasInviteCode &&
        userId !== undefined &&
        (userId === null || !joinApproved)
            ? `${codeParam}|${tagParam ?? ''}|${previewRetry}`
            : null;

    useEffect(() => {
        if (!previewKey) return undefined;

        let cancelled = false;

        getInvitePreview(codeParam, tagParam)
            .then((preview) => {
                if (cancelled) return;
                setPreviewStored({
                    key: previewKey,
                    state: preview ? { status: 'ready', preview } : { status: 'missing' },
                });
            })
            .catch((err) => {
                if (cancelled) return;
                console.error('No se pudo cargar la vista previa de la invitación:', err);
                setPreviewStored({ key: previewKey, state: { status: 'error' } });
            });

        return () => {
            cancelled = true;
        };
    }, [previewKey, codeParam, tagParam]);

    const previewState: PreviewState = !previewKey
        ? { status: 'loading' }
        : previewStored?.key === previewKey
          ? previewStored.state
          : { status: 'loading' };

    // Ver la bienvenida de invitado es la prueba de que el acceso o el alta de esta invitación se
    // abandonaron: al pintarla (y al recuperar el foco) se borra la marca para que reabrir el enlace
    // más tarde no una a la sesión actual sin preguntar (R1). Pulsar acceso o alta escribe una nueva.
    const bienvenidaInvitado =
        hasInviteCode && !sessionFailed && userId === null && previewState.status === 'ready';

    useFocusEffect(
        useCallback(() => {
            if (!bienvenidaInvitado) return;
            clearPendingInviteJoin();
        }, [bienvenidaInvitado]),
    );

    // El alta automática del enlace con sesión: una sola promesa por código/sesión/reintento, así
    // que StrictMode puede montar el efecto dos veces sin llamar a `joinGroup` dos veces. Sólo se
    // une cuando la cuenta ya está confirmada: marca consumida o «Unirme» pulsado (T10b3).
    const joinKey =
        typeof userId === 'string' && hasInviteCode && joinApproved
            ? `${userId}|${codeParam}|${joinRetry}`
            : null;

    useEffect(() => {
        if (!joinKey || typeof userId !== 'string' || !hasInviteCode) return undefined;

        if (!joinAttemptRef.current || joinAttemptRef.current.key !== joinKey) {
            const promise = (async (): Promise<JoinAttempt> => {
                try {
                    const result = await joinGroup({ groupCode: codeParam, userId });
                    const groupId = result?.group?.id;
                    if (!groupId) {
                        return {
                            kind: 'error',
                            message: 'No se pudo unir al grupo. Por favor, intenta de nuevo.',
                        };
                    }
                    return { kind: 'joined', groupId };
                } catch (err) {
                    if (isUnknownGroupCodeError(err)) return { kind: 'unknown' };
                    return { kind: 'error', message: joinFailureMessage(err) };
                }
            })();
            joinAttemptRef.current = { key: joinKey, promise };
        }

        const attempt = joinAttemptRef.current;
        let cancelled = false;

        attempt.promise.then((result) => {
            if (cancelled) return;

            if (result.kind === 'joined') {
                setJoinStored({ key: joinKey, state: { status: 'done' } });
                router.replace(`/groups/${result.groupId}` as never);
                return;
            }
            if (result.kind === 'unknown') {
                setJoinStored({ key: joinKey, state: { status: 'not-found' } });
                return;
            }
            setJoinStored({
                key: joinKey,
                state: { status: 'error', message: result.message },
            });
        });

        return () => {
            cancelled = true;
        };
    }, [joinKey, userId, hasInviteCode, codeParam, router]);

    const joinState: JoinState = !joinKey
        ? { status: 'joining' }
        : joinStored?.key === joinKey
          ? joinStored.state
          : { status: 'joining' };

    const retrySession = () => {
        setSessionFailed(false);
        setPreviewRetry((n) => n + 1);
        setJoinRetry((n) => n + 1);
        setSessionRetry((n) => n + 1);
    };

    const volver = () => {
        router.dismissTo('/?tab=groups' as never);
    };

    const irAInicio = () => {
        router.replace('/');
    };

    const nextInvite = hasInviteCode ? joinNextPath(codeParam, tagParam) : null;

    const irAInvitacion = (pathname: '/login' | '/signup') => {
        if (!nextInvite) return;
        // La marca es lo único que permite volver con sesión y unirse sin preguntar; va en
        // sessionStorage y nunca en la URL (T10b3).
        markPendingInviteJoin(codeParam);
        router.push({ pathname, params: { next: nextInvite } });
    };

    const cerrarSesionYVolver = async () => {
        if (signOutBusy) return;
        setSignOutBusy(true);
        setSignOutError(false);

        try {
            await signOut();
        } catch (err) {
            console.error('No se pudo cerrar la sesión en /groups/join:', err);
            // R3-002: se dice en la confirmación, el botón vuelve a estar disponible y no se une.
            setSignOutError(true);
            setSignOutBusy(false);
            return;
        }

        setSignOutBusy(false);
        markerRef.current = null;
        setJoinApproved(false);
        setSessionFailed(false);
        setUserId(null);
    };

    const handleManualJoin = async () => {
        if (!code.trim()) {
            setError('Debes introducir un código de grupo');
            return;
        }
        if (manualBusyRef.current) return;

        const coded = code.trim();
        setUnknownCode(false);
        setError(null);
        manualBusyRef.current = true;
        setLoading(true);

        try {
            let currentUserId = userId;
            if (currentUserId === undefined || sessionFailed) {
                const { failed, userId: next } = await readSession();
                if (failed) { setError(joinFailureMessage(failed)); return; }
                currentUserId = next ?? null;
                setSessionFailed(false);
                setUserId(currentUserId);
            }

            if (!currentUserId) {
                markPendingInviteJoin(coded);
                router.push({
                    pathname: '/login',
                    params: { next: joinNextPath(coded) },
                });
                return;
            }

            const result = await joinGroup({ groupCode: coded, userId: currentUserId });
            const groupId = result?.group?.id;
            if (!groupId) {
                setError('No se pudo unir al grupo. Por favor, intenta de nuevo.');
                return;
            }
            router.replace(`/groups/${groupId}` as never);
        } catch (err) {
            if (isUnknownGroupCodeError(err)) setUnknownCode(true);
            else setError(joinFailureMessage(err));
        } finally {
            manualBusyRef.current = false;
            setLoading(false);
        }
    };

    const notFoundView = (
        <View testID="join-not-found" className="items-center px-6 py-10">
            <Text className="text-center text-[24px] font-display-extrabold text-ink">
                {JOIN_ERROR_TITLE}
            </Text>
            <Text className="mt-2 text-center text-[16px] font-sans leading-[1.4] text-ink-2">
                {JOIN_ERROR_BODY}
            </Text>
            <View className="mt-6 w-full max-w-[360px]">
                <PrimaryButton
                    onPress={irAInicio}
                    accessibilityLabel={INVITE_HOME_ACTION}
                    testID="join-home-button"
                    textClassName="text-on-primary font-sans-bold text-[17px]"
                >
                    {INVITE_HOME_ACTION}
                </PrimaryButton>
            </View>
        </View>
    );

    const retryView = (message: string, onRetry: () => void) => (
        <View testID="join-retry" className="items-center px-6 py-10">
            <Text className="text-center text-[17px] font-sans-medium leading-[1.4] text-primary">
                {message}
            </Text>
            <View className="mt-6 w-full max-w-[360px]">
                <PrimaryButton
                    onPress={onRetry}
                    accessibilityLabel={INVITE_RETRY_ACTION}
                    testID="join-retry-button"
                    textClassName="text-on-primary font-sans-bold text-[17px]"
                >
                    {INVITE_RETRY_ACTION}
                </PrimaryButton>
            </View>
        </View>
    );

    const loadingView = (label: string) => (
        <View className="items-center justify-center px-6 py-16">
            <ActivityIndicator color="#B93D12" accessibilityLabel={label} />
        </View>
    );

    let content: React.ReactNode;

    if (hasInviteCode) {
        if (sessionFailed) {
            content = retryView(INVITE_PREVIEW_ERROR, retrySession);
        } else if (userId === undefined) {
            content = loadingView('Comprobando tu sesión');
        } else if (userId === null) {
            if (previewState.status === 'ready') {
                const { preview } = previewState;
                content = (
                    <View testID="invite-welcome" className="items-center px-6 py-10">
                        <Text className="text-center text-[24px] font-display-extrabold leading-[1.2] text-ink">
                            {invitedWelcomeTitle(preview.groupName, preview.inviterName)}
                        </Text>
                        <Text className="mt-2 text-center text-[17px] font-sans leading-[1.4] text-ink-2">
                            {INVITED_WELCOME_BODY}
                        </Text>
                        <View className="mt-6 w-full max-w-[360px] gap-3">
                            <PrimaryButton
                                onPress={() => irAInvitacion('/signup')}
                                accessibilityLabel={INVITE_SIGNUP_ACTION}
                                testID="invite-signup-button"
                                textClassName="text-on-primary font-sans-bold text-[17px]"
                            >
                                {INVITE_SIGNUP_ACTION}
                            </PrimaryButton>
                            <Pressable
                                onPress={() => irAInvitacion('/login')}
                                accessibilityRole="button"
                                accessibilityLabel={INVITED_LOGIN_ACTION}
                                testID="invite-login-button"
                                className="min-h-[48px] items-center justify-center rounded-full border-2 border-border-strong bg-surface-container-lowest px-4 py-3 active:opacity-90"
                            >
                                <Text className="text-center text-[17px] font-sans-bold text-ink">
                                    {INVITED_LOGIN_ACTION}
                                </Text>
                            </Pressable>
                        </View>
                    </View>
                );
            } else if (previewState.status === 'missing') {
                content = notFoundView;
            } else if (previewState.status === 'error') {
                content = retryView(INVITE_PREVIEW_ERROR, () => setPreviewRetry((n) => n + 1));
            } else {
                content = loadingView('Cargando la invitación');
            }
        } else if (hasInviteCode && !joinApproved) {
            // La confirmación es sólo para un enlace con código: sin código se pinta el formulario
            // manual con su objetivo del tour (R3-001 de `review-c7df3f6db2478e5f`).
            const groupName =
                previewState.status === 'ready' ? previewState.preview.groupName : null;
            content = (
                <View testID="join-confirm" className="items-center px-6 py-10">
                    <Text className="text-center text-[24px] font-display-extrabold leading-[1.2] text-ink">
                        {confirmJoinTitle(groupName, viewerName)}
                    </Text>
                    <View className="mt-6 w-full max-w-[360px] gap-3">
                        <PrimaryButton
                            onPress={() => setJoinApproved(true)}
                            accessibilityLabel={CONFIRM_JOIN_ACTION}
                            testID="join-confirm-button"
                            textClassName="text-on-primary font-sans-bold text-[17px]"
                        >
                            {CONFIRM_JOIN_ACTION}
                        </PrimaryButton>
                        <Pressable
                            onPress={() => void cerrarSesionYVolver()}
                            disabled={signOutBusy}
                            accessibilityRole="button"
                            accessibilityLabel={CONFIRM_JOIN_SIGNOUT_ACTION}
                            accessibilityState={{ disabled: signOutBusy }}
                            testID="join-confirm-signout"
                            className="min-h-[48px] items-center justify-center rounded-full border-2 border-border-strong bg-surface-container-lowest px-4 py-3 active:opacity-90"
                        >
                            <Text className="text-center text-[17px] font-sans-bold text-ink">
                                {CONFIRM_JOIN_SIGNOUT_ACTION}
                            </Text>
                        </Pressable>
                        {signOutError ? (
                            <Text
                                testID="join-confirm-signout-error"
                                className="text-center text-[15px] font-sans-medium text-primary"
                            >
                                {CONFIRM_JOIN_SIGNOUT_ERROR}
                            </Text>
                        ) : null}
                    </View>
                </View>
            );
        } else if (joinState.status === 'not-found') {
            content = notFoundView;
        } else if (joinState.status === 'error') {
            content = retryView(joinState.message, () => setJoinRetry((n) => n + 1));
        } else {
            content = loadingView('Uniéndote al grupo');
        }
    } else {
        content = (
            <ScrollView className="flex-1 p-6">
                <View className="items-center mb-8">
                    <View className="w-24 h-24 bg-surface-container-low rounded-full items-center justify-center shadow-ambient">
                        <Text className="text-5xl">🔑</Text>
                    </View>
                    <Text className="mt-4 text-on-background font-sans-bold text-xl">
                        ¿Tienes un código?
                    </Text>
                    <Text className="text-on-surface/70 text-center text-sm mt-2 px-6 font-sans">
                        Introduce el código que te han compartido para unirte al grupo.
                    </Text>
                </View>

                <View className="space-y-6" {...objetivoFormulario}>
                    <View>
                        <Text className="text-sm font-sans-semibold text-on-background mb-2">
                            Código del grupo
                        </Text>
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

                    {unknownCode ? (
                        <View
                            testID="join-unknown"
                            className="items-center bg-primary/10 p-4 rounded-xl ring-1 ring-primary/20"
                        >
                            <Text className="text-primary text-base text-center font-sans-bold">
                                {JOIN_ERROR_TITLE}
                            </Text>
                            <Text className="mt-1 text-primary text-sm text-center font-sans-medium">
                                {JOIN_ERROR_BODY}
                            </Text>
                            <Pressable
                                onPress={irAInicio}
                                accessibilityRole="button"
                                accessibilityLabel={INVITE_HOME_ACTION}
                                testID="join-home-button"
                                className="mt-3 rounded-full bg-primary px-5 py-2.5 active:opacity-90"
                            >
                                <Text className="text-[15px] font-sans-bold text-on-primary">
                                    {INVITE_HOME_ACTION}
                                </Text>
                            </Pressable>
                        </View>
                    ) : null}

                    {error ? (
                        <View
                            testID="join-error"
                            className="items-center bg-primary/10 p-4 rounded-xl ring-1 ring-primary/20"
                        >
                            <Text className="text-primary text-sm text-center font-sans-medium">
                                {error}
                            </Text>
                            <Pressable
                                onPress={() => void handleManualJoin()}
                                accessibilityRole="button"
                                accessibilityLabel={INVITE_RETRY_ACTION}
                                className="mt-3 rounded-full bg-primary px-5 py-2.5 active:opacity-90"
                            >
                                <Text className="text-[15px] font-sans-bold text-on-primary">
                                    {INVITE_RETRY_ACTION}
                                </Text>
                            </Pressable>
                        </View>
                    ) : null}

                    <PrimaryButton
                        onPress={() => void handleManualJoin()}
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
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-surface">
            <View className="px-6 py-4 flex-row items-center justify-between bg-surface-container-low">
                <Pressable onPress={volver} accessibilityLabel="Volver" className="p-2">
                    <Text className="text-primary font-sans-bold">Volver</Text>
                </Pressable>
                <Text className="text-lg font-display text-on-background">Unirse a un grupo</Text>
                <View className="w-10" />
            </View>

            {content}
        </SafeAreaView>
    );
}
