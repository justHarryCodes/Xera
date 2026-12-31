import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import type { AuthData, CodeSentData, SignUpData } from '@xera/api';
import { BOUNCE, Button, CodeInput, DividerText, Field, Icon, IconButton, Logo, Notice, Screen, Segmented, SocialButton, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { signInWithGoogle } from '@/lib/google';
import { color, radius, space } from '@/theme';

/**
 * Layout: white top with the logo, a deep-blue panel below with one curve where they meet,
 * a Sign in / Sign up switch, underline fields, and Google under the main button.
 *
 * Sign in with email + password, create an account (email + password, then a one-time
 * emailed code to prove the email), reset a forgotten password, or continue with Google.
 */

type Mode = 'signin' | 'signup' | 'verify' | 'forgot' | 'reset';

const PASSWORD_MIN = 8;
const clock = () => Date.now();

export default function SignIn() {
  const { signIn } = useAuth();
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<Mode>(params.mode === 'signup' || params.mode === 'forgot' ? params.mode : 'signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const insets = useSafeAreaInsets();

  // The logo drops in with a bounce when the screen opens, and hops when you switch tabs.
  const reduce = useReducedMotion();
  const lift = useSharedValue(reduce ? 0 : -40);
  const pop = useSharedValue(reduce ? 1 : 0.6);
  useEffect(() => {
    if (reduce) return;
    lift.set(withDelay(80, withSpring(0, { damping: 7, stiffness: 140, mass: 0.9 })));
    pop.set(withDelay(80, withSpring(1, BOUNCE)));
  }, [reduce, lift, pop]);
  const hop = () => {
    if (!reduce) lift.set(withSequence(withTiming(-12, { duration: 140 }), withSpring(0, { damping: 6, stiffness: 220 })));
  };
  const logoStyle = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }, { scale: pop.value }] }));
  const [code, setCode] = useState('');
  const [signupId, setSignupId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState(0);
  const [now, setNow] = useState(clock);

  const codeStep = mode === 'verify' || mode === 'reset';
  const secondsLeft = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  useEffect(() => {
    if (!codeStep) return;
    const t = setInterval(() => setNow(clock()), 1000);
    return () => clearInterval(t);
  }, [codeStep]);

  const go = (m: Mode) => {
    setMode(m);
    setError(null);
    setCode('');
    if (m === 'signin' || m === 'signup') { setPassword(''); setConfirm(''); }
  };

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      if (e instanceof ApiError) {
        const left = typeof e.details.attemptsLeft === 'number' ? ` ${e.details.attemptsLeft} ${e.details.attemptsLeft === 1 ? 'try' : 'tries'} left.` : '';
        setError(e.message + left);
        if (e.code === 'ACCOUNT_EXISTS') go('signin');
      } else setError('Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const done = async (data: AuthData) => {
    setPassword('');
    setCode('');
    setSignupId('');
    await signIn(data);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  const sent = (s: number) => {
    const t = clock();
    setExpiresAt(t + s * 1000);
    setNow(t);
    setCode('');
  };
  const e = email.trim();

  const actions = {
    signin: () => run(async () => done(await api<AuthData>('/auth/login', { method: 'POST', body: { email: e, password } }))),
    signup: () => run(async () => {
      const r = await api<SignUpData>('/auth/signup', { method: 'POST', body: { email: e, password } });
      setSignupId(r.signupId);
      setPassword(''); // the server keeps it, hashed; the phone doesn't need it any more
      setConfirm('');
      sent(r.expiresInSeconds);
      setMode('verify');
    }),
    verify: () => run(async () => done(await api<AuthData>('/auth/signup/verify', { method: 'POST', body: { email: e, code, signupId } }))),
    forgot: () => run(async () => {
      try {
        sent((await api<CodeSentData>('/auth/password/forgot', { method: 'POST', body: { email: e } })).expiresInSeconds);
      } catch (err) {
        if (!(err instanceof ApiError && err.code === 'COOLDOWN')) throw err;
        sent(Number(err.details.retryAfterSeconds ?? 60)); // a code is already on its way
      }
      setMode('reset');
    }),
    reset: () => run(async () => done(await api<AuthData>('/auth/password/reset', { method: 'POST', body: { email: e, code, password } }))),
    google: () => run(async () => {
      const data = await signInWithGoogle();
      if (data) await done(data);
    }),
  };

  const submit = { signin: actions.signin, signup: actions.signup, verify: actions.verify, forgot: actions.forgot, reset: actions.reset }[mode];
  const passwordField = (label: string, isNew: boolean) => (
    <Field tone="dark" label={label} secure value={password} onChangeText={setPassword} placeholder={isNew ? 'At least 8 characters' : 'Your password'}
      autoCapitalize="none" autoCorrect={false} maxLength={128} textContentType={isNew ? 'newPassword' : 'password'} autoComplete={isNew ? 'new-password' : 'current-password'}
      passwordRules={isNew ? `minlength: ${PASSWORD_MIN};` : undefined} onSubmitEditing={submit} returnKeyType="go"
      hint={isNew ? 'At least 8 characters. A short sentence is easy to remember.' : undefined} />
  );
  const mismatch = confirm.length > 0 && confirm !== password;
  const emailField = (
    <Field tone="dark" label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" autoCorrect={false}
      autoComplete="email" keyboardType="email-address" textContentType="emailAddress" returnKeyType="next" />
  );
  const titles: Record<Mode, [string, string]> = {
    signin: ['Welcome back', 'Book pros, chat and track your jobs.'],
    signup: ['Create your account', 'We’ll email you a code once to confirm it’s you.'],
    forgot: ['Forgot your password?', 'We’ll email you a code if there’s an account for this address.'],
    verify: ['Check your email', `Enter the 6-digit code we sent to ${e}. Check spam if you don’t see it.`],
    reset: ['Choose a new password', `Enter the 6-digit code we sent to ${e}, then your new password.`],
  };
  const [title, subtitle] = titles[mode];
  const back = mode === 'signin' || mode === 'signup' ? undefined : () => go(mode === 'verify' ? 'signup' : 'signin');

  const entry = mode === 'signin' || mode === 'signup';
  const link = (label: string, onPress: () => void, align: 'flex-end' | 'center' = 'center') => (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ alignSelf: align, minHeight: 44, justifyContent: 'center', paddingHorizontal: space.xs }}>
      <T variant="small" style={{ fontWeight: '700', color: color.onDark }}>{label}</T>
    </Pressable>
  );

  return (
    <Screen keyboard edges={[]} background={color.ink} contentStyle={{ flexGrow: 1, paddingBottom: 0 }}>
      {/* White top. Its lower-left corner curves into the blue panel. */}
      <View style={{ backgroundColor: color.ink }}>
        <View style={[st.top, { paddingTop: insets.top + space.xs }]}>
          <View style={st.topBar}>
            {back ? <IconButton icon="chevron-back" label="Back" onPress={back} /> : <View style={{ width: 44 }} />}
            <IconButton icon="close" label="Close" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          </View>
          {codeStep
            ? <View style={st.mailBadge}><Icon name="mail-unread-outline" size={34} tint={color.brand} /></View>
            : <Animated.View style={[{ height: 76, justifyContent: 'center' }, logoStyle]}><Logo size={52} /></Animated.View>}
        </View>
      </View>

      {/* Blue panel. Its upper-right corner curves into the white top. */}
      <View style={{ flexGrow: 1, backgroundColor: color.white }}>
        <View style={[st.panel, { paddingBottom: insets.bottom + space.xl }]}>
          {entry ? (
            <>
              <Segmented tone="dark" value={mode} onChange={(m) => { if (m !== mode) hop(); go(m); }} style={{ marginBottom: space.sm }}
                options={[{ key: 'signin', label: 'Sign in' }, { key: 'signup', label: 'Sign up' }]} />
              <T variant="small" center style={{ color: color.onDarkMuted }}>{subtitle}</T>
            </>
          ) : (
            <View style={{ gap: space.xs }}>
              <T variant="heading" center style={{ color: color.onDark }}>{title}</T>
              <T variant="small" center style={{ color: color.onDarkMuted }}>{subtitle}</T>
            </View>
          )}

          {entry && (
            <>
              {emailField}
              {passwordField('Password', mode === 'signup')}
              {mode === 'signup' && (
                <Field tone="dark" label="Confirm password" secure value={confirm} onChangeText={setConfirm} placeholder="Type it again"
                  autoCapitalize="none" autoCorrect={false} maxLength={128} textContentType="newPassword" autoComplete="new-password"
                  onSubmitEditing={submit} returnKeyType="go" error={mismatch ? 'The passwords don’t match.' : null} />
              )}
              {mode === 'signin' && link('Forgot password?', () => go('forgot'), 'flex-end')}
              {error && <Notice>{error}</Notice>}
              <View style={{ marginTop: space.sm }}>
                {mode === 'signin'
                  ? <Button label="Sign in" size="lg" onPress={actions.signin} loading={busy} disabled={!e.includes('@') || !password} />
                  : <Button label="Create account" size="lg" onPress={actions.signup} loading={busy}
                    disabled={!e.includes('@') || password.length < PASSWORD_MIN || confirm !== password} />}
              </View>
              {Platform.OS !== 'web' && (
                <>
                  <DividerText tone="dark">or</DividerText>
                  <SocialButton provider="google" onPress={actions.google} disabled={busy} />
                </>
              )}
            </>
          )}

          {mode === 'forgot' && (
            <>
              {emailField}
              {error && <Notice>{error}</Notice>}
              <Button label="Email me a code" size="lg" onPress={actions.forgot} loading={busy} disabled={!e.includes('@')} />
            </>
          )}

          {codeStep && (
            <>
              <CodeInput value={code} onChange={setCode} disabled={busy} />
              <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }}>
                <Icon name="time-outline" size={14} tint={secondsLeft > 0 ? color.onDarkMuted : color.dangerOnDark} />
                <T variant="small" style={{ color: secondsLeft > 0 ? color.onDarkMuted : color.dangerOnDark }}>
                  {secondsLeft > 0 ? `Code expires in ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}` : 'This code has expired.'}
                </T>
              </View>
              {mode === 'reset' && passwordField('New password', true)}
              {error && <Notice>{error}</Notice>}
              <Button label={mode === 'verify' ? 'Confirm email' : 'Save password and sign in'} size="lg" onPress={mode === 'verify' ? actions.verify : actions.reset} loading={busy}
                disabled={code.length !== 6 || (mode === 'reset' && password.length < PASSWORD_MIN)} />
              {link(secondsLeft > 0 ? 'Use a different email' : 'Get a new code', () => go(mode === 'verify' ? 'signup' : 'forgot'))}
            </>
          )}
        </View>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  top: { backgroundColor: color.white, alignItems: 'center', paddingBottom: space.xxl + space.md, borderBottomLeftRadius: radius.curve },
  topBar: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.lg, marginBottom: space.sm },
  mailBadge: { width: 76, height: 76, borderRadius: radius.pill, backgroundColor: color.brandSoft, alignItems: 'center', justifyContent: 'center' },
  panel: { flexGrow: 1, backgroundColor: color.ink, borderTopRightRadius: radius.curve, paddingHorizontal: space.xl, paddingTop: space.xxl, gap: space.lg },
});
