import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { validateNewPassword } from '@/lib/password';
import { getSiteBaseUrl } from '@/lib/site-url';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { InviteBanner } from '@/components/auth/InviteBanner';
import { firstParam, sanitizeNext } from '@/lib/auth/next';
import { useJoinInvitePreview } from '@/lib/auth/use-join-invite';
import {
    INVITE_SIGNUP_ACTION,
    inviteBannerBody,
    inviteBannerTitle,
} from '@/lib/people/join';

export default function SignupPage() {
    const router = useRouter();
    const params = useLocalSearchParams();
    const next = sanitizeNext(firstParam(params.next));
    const inviteState = useJoinInvitePreview(next);
    const invitePreview = inviteState.status === 'ready' ? inviteState.preview : null;
    const inviteActive = invitePreview !== null;
    const submitLabel = inviteActive ? INVITE_SIGNUP_ACTION : 'Registrarse';
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [emailError, setEmailError] = useState('');
    const [confirmPasswordError, setConfirmPasswordError] = useState('');
    const emailErrorId = 'signup-email-error';
    const confirmPasswordErrorId = 'signup-confirm-password-error';
    const formStatusId = 'signup-form-status';

    const validateEmail = (emailValue: string): boolean => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(emailValue);
    };

    const handleSignup = async () => {
        setError('');
        setEmailError('');
        setConfirmPasswordError('');

        if (!validateEmail(email)) {
            setEmailError('Por favor, introduce un correo electrónico válido');
            return;
        }

        if (password !== confirmPassword) {
            setConfirmPasswordError('Las contraseñas no coinciden');
            return;
        }

        const passwordError = validateNewPassword(password);
        if (passwordError) {
            setError(passwordError);
            return;
        }

        setLoading(true);

        try {
            // Enlace absoluto: el correo lo abre el usuario en su navegador, así que no puede
            // apuntar a la máquina desde la que se registró. `getSiteBaseUrl` usa
            // EXPO_PUBLIC_SITE_URL y, si no está, deriva el sitio actual.
            const baseRedirect = `${getSiteBaseUrl()}/login`;
            const redirectTo = next
                ? `${baseRedirect}?next=${encodeURIComponent(next)}`
                : baseRedirect;

            const { data: signupData, error: signupError } = await supabase.auth.signUp({
                email,
                password,
                options: {
                    emailRedirectTo: redirectTo,
                },
            });

            if (signupError) {
                if (signupError.message.includes('already registered')) {
                    setError('Este correo electrónico ya está registrado');
                } else {
                    setError(signupError.message);
                }
                setLoading(false);
                return;
            }

            // Con «Confirm email» apagado, Supabase devuelve la sesión ya abierta: el
            // alta no tiene por qué pedir la misma contraseña otra vez, así que se entra
            // directo al alta de perfil —el mismo destino que usa el login cuando el
            // perfil todavía no tiene nombre—. Si el proyecto sigue exigiendo confirmar
            // el correo no hay sesión y se mantiene el camino de siempre: al login con
            // el aviso de cuenta creada.
            if (signupData.session) {
                if (next) {
                    router.replace({ pathname: '/profile/setup', params: { next } });
                } else {
                    router.replace('/profile/setup');
                }
                return;
            }

            if (next) {
                router.push({ pathname: '/login', params: { registered: 'true', next } });
            } else {
                router.push({ pathname: '/login', params: { registered: 'true' } });
            }
        } catch {
            setError('Ocurrió un error inesperado. Por favor, intenta de nuevo.');
            setLoading(false);
        }
    };

    return (
        <SafeAreaView className="flex-1 bg-surface">
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                className="flex-1"
            >
                <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20 }}>
                    <View className="w-full max-w-sm mx-auto">
                        <Text className="text-3xl font-display text-on-background text-center tracking-tight">
                            Crear una cuenta
                        </Text>
                        <Text className="mt-3 text-sm text-on-surface/70 text-center font-sans">
                            Únete a Muro de deseos hoy
                        </Text>

                        {invitePreview ? (
                            <InviteBanner
                                title={inviteBannerTitle(invitePreview.groupName)}
                                body={inviteBannerBody(invitePreview.inviterName)}
                            />
                        ) : null}

                        {error ? (
                            <View
                                className="mt-6 p-4 bg-primary/10 rounded-2xl ring-1 ring-primary/20"
                                accessibilityLiveRegion="polite"
                                nativeID={formStatusId}
                            >
                                <Text className="text-primary text-sm font-sans-medium">Error: {error}</Text>
                            </View>
                        ) : null}

                        <View className="mt-8 space-y-4">
                            <View>
                                <Text className="text-sm font-sans-semibold text-on-background mb-2">Correo electrónico</Text>
                                <TextInput
                                    className={`p-4 rounded-full bg-surface-container-highest text-on-background font-sans ${emailError ? 'ring-2 ring-primary/30' : ''}`}
                                    style={{ fontSize: 16 }}
                                    placeholder="tu@ejemplo.com"
                                    placeholderTextColor="#5C4033"
                                    value={email}
                                    onChangeText={(text) => {
                                        setEmail(text);
                                        if (emailError && validateEmail(text)) setEmailError('');
                                    }}
                                    autoCapitalize="none"
                                    keyboardType="email-address"
                                    accessibilityLabel="Correo electrónico"
                                    accessibilityInvalid={!!emailError}
                                    accessibilityDescribedBy={emailError ? emailErrorId : undefined}
                                    testID="email-input"
                                />
                                {emailError ? (
                                    <Text nativeID={emailErrorId} className="mt-1 text-xs text-primary font-sans-medium">
                                        {emailError}
                                    </Text>
                                ) : null}
                            </View>

                            <View>
                                <Text className="text-sm font-sans-semibold text-on-background mb-2">Contraseña</Text>
                                <PasswordInput
                                    className="p-4 rounded-full bg-surface-container-highest text-on-background font-sans"
                                    style={{ fontSize: 16 }}
                                    placeholder="••••••••"
                                    placeholderTextColor="#5C4033"
                                    value={password}
                                    onChangeText={setPassword}
                                    accessibilityLabel="Contraseña"
                                    testID="password-input"
                                />
                            </View>

                            <View>
                                <Text className="text-sm font-sans-semibold text-on-background mb-2">Confirmar contraseña</Text>
                                <PasswordInput
                                    className={`p-4 rounded-full bg-surface-container-highest text-on-background font-sans ${confirmPasswordError ? 'ring-2 ring-primary/30' : ''}`}
                                    style={{ fontSize: 16 }}
                                    placeholder="••••••••"
                                    placeholderTextColor="#5C4033"
                                    value={confirmPassword}
                                    onChangeText={setConfirmPassword}
                                    accessibilityLabel="Confirmar contraseña"
                                    accessibilityInvalid={!!confirmPasswordError}
                                    accessibilityDescribedBy={confirmPasswordError ? confirmPasswordErrorId : undefined}
                                    testID="confirm-password-input"
                                />
                                {confirmPasswordError ? (
                                    <Text nativeID={confirmPasswordErrorId} className="mt-1 text-xs text-primary font-sans-medium">
                                        {confirmPasswordError}
                                    </Text>
                                ) : null}
                            </View>

                            <PrimaryButton
                                onPress={handleSignup}
                                disabled={loading}
                                accessibilityLabel={submitLabel}
                                testID="signup-button"
                                textClassName="text-on-primary font-sans-bold text-base"
                            >
                                {loading ? 'Creando cuenta...' : submitLabel}
                            </PrimaryButton>
                        </View>

                        <View className="mt-8">
                            <Text className="text-center text-on-surface/70 font-sans">¿Ya tienes una cuenta?</Text>
                            <Pressable
                                onPress={() =>
                                    next
                                        ? router.push({ pathname: '/login', params: { next } })
                                        : router.push('/login')
                                }
                                accessibilityRole="button"
                                accessibilityLabel="Inicia sesión"
                                testID="login-link"
                                className="mt-2"
                            >
                                <Text className="text-center text-primary font-sans-bold">Inicia sesión</Text>
                            </Pressable>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
