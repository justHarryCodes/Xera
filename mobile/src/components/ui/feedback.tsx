import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { initials } from '@/lib/format';
import { color, font, gradient, radius, space } from '@/theme';
import { Button } from './button';
import { Icon, type IconName } from './icon';
import { T } from './text';

/** Photo, or initials on the warm gradient. */
export function Avatar({ name, uri, size = 44, rounded = 'full' }: { name: string; uri?: string | null; size?: number; rounded?: 'full' | 'card' }) {
  const shape = { width: size, height: size, borderRadius: rounded === 'full' ? size / 2 : radius.lg };
  if (uri) return <Image source={{ uri }} style={shape} contentFit="cover" accessibilityIgnoresInvertColors transition={150} />;
  return (
    <LinearGradient colors={gradient.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[shape, { alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={{ color: color.white, fontWeight: '800', fontSize: size * 0.36 }}>{initials(name)}</Text>
    </LinearGradient>
  );
}

export function Badge({ label, tone = 'brand', icon }: { label: string; tone?: 'brand' | 'success' | 'muted' | 'danger' | 'dark'; icon?: IconName }) {
  const [bg, fg] = { brand: [color.brandSoft, color.brandDark], success: [color.successSoft, color.success], muted: [color.sand, color.inkSoft], danger: [color.dangerSoft, color.danger], dark: [color.ink, color.white] }[tone];
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      {icon && <Icon name={icon} size={12} tint={fg} />}
      <Text style={{ color: fg, fontSize: font.caption, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

/** ★ 4.9 (200). Shows "New" when there are no reviews. `onPhoto` draws it on a frosted chip over an image. */
export function Rating({ avg, count, onPhoto }: { avg: number | null; count: number; onPhoto?: boolean }) {
  return (
    <View style={[s.rating, onPhoto && s.ratingOnPhoto]} accessibilityLabel={count ? `Rated ${avg?.toFixed(1)} from ${count} reviews` : 'No reviews yet'}>
      <Icon name="star" size={12} tint={color.star} />
      <Text style={s.ratingText}>{count ? avg?.toFixed(1) : 'New'}</Text>
      {!!count && <Text style={s.ratingCount}>({count})</Text>}
    </View>
  );
}

/** Orange price tag, e.g. ₦15,000 /day. */
export const PricePill = ({ children }: { children: string }) => (
  <LinearGradient colors={gradient.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.price}>
    <Text style={{ color: color.white, fontWeight: '800', fontSize: font.small }}>{children}</Text>
  </LinearGradient>
);

/** Friendly empty state: icon in a warm circle, a line of why, and one action. */
export function EmptyState({ icon = 'sparkles-outline', title, body, action, style }: {
  icon?: IconName; title: string; body?: string; action?: { label: string; onPress: () => void }; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[s.empty, style]}>
      <View style={s.emptyIcon}><Icon name={icon} size={28} tint={color.brand} /></View>
      <T variant="title" center>{title}</T>
      {body && <T muted center style={{ maxWidth: 300 }}>{body}</T>}
      {action && <Button label={action.label} onPress={action.onPress} style={{ marginTop: space.sm, alignSelf: 'stretch' }} />}
    </View>
  );
}

export const Loading = ({ style }: { style?: StyleProp<ViewStyle> }) => (
  <View style={[{ padding: space.xxl, alignItems: 'center' }, style]} accessibilityLabel="Loading"><ActivityIndicator color={color.brand} /></View>
);

/** Pulsing placeholder block for loading layouts. */
export function Skeleton({ w = '100%', h = 16, r = radius.md, style }: { w?: number | `${number}%`; h?: number; r?: number; style?: StyleProp<ViewStyle> }) {
  const [pulse] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0.5, duration: 700, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return <Animated.View style={[{ width: w, height: h, borderRadius: r, backgroundColor: color.sand, opacity: pulse }, style]} />;
}

export function ErrorState({ error, retry }: { error: unknown; retry: () => void }) {
  const message = error instanceof Error ? error.message : 'Something went wrong.';
  return <EmptyState icon="cloud-offline-outline" title="Couldn't load this" body={message} action={{ label: 'Try again', onPress: retry }} />;
}

/** Shown on member-only screens when signed out. */
export function SignInPrompt({ title, body, icon = 'lock-closed-outline' }: { title: string; body: string; icon?: IconName }) {
  return <EmptyState icon={icon} title={title} body={body} action={{ label: 'Sign in or create account', onPress: () => router.push('/sign-in') }} />;
}

/** Inline message box (errors, tips). */
export function Notice({ tone = 'danger', children }: { tone?: 'danger' | 'info' | 'success'; children: ReactNode }) {
  const [bg, fg, icon] = ({ danger: [color.dangerSoft, color.danger, 'alert-circle'], info: [color.brandSoft, color.brandDark, 'information-circle'], success: [color.successSoft, color.success, 'checkmark-circle'] } as const)[tone];
  return (
    <View style={[s.notice, { backgroundColor: bg }]} accessibilityRole="alert">
      <Icon name={icon} size={18} tint={fg} />
      <Text style={{ color: fg, flex: 1, fontSize: font.small + 1, lineHeight: 18, fontWeight: '600' }}>{children}</Text>
    </View>
  );
}

/** Carousel / onboarding page dots; the active one stretches. */
export function PagerDots({ count, index, light }: { count: number; index: number; light?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center' }} accessibilityLabel={`Page ${index + 1} of ${count}`}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ height: 6, width: i === index ? 22 : 6, borderRadius: 3, backgroundColor: i === index ? (light ? color.white : color.brand) : light ? 'rgba(255,255,255,0.5)' : color.brandTint }} />
      ))}
    </View>
  );
}

/** "Step 2 of 4" bar for multi-step forms. */
export function StepProgress({ step, total }: { step: number; total: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6 }} accessibilityLabel={`Step ${step} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i < step ? color.brand : color.brandTint }} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  ratingOnPhoto: { backgroundColor: 'rgba(255,255,255,0.92)', paddingHorizontal: 7, paddingVertical: 3, borderRadius: radius.pill },
  ratingText: { fontSize: font.small, fontWeight: '800', color: color.ink },
  ratingCount: { fontSize: font.caption, color: color.muted },
  price: { alignSelf: 'flex-start', paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.sm },
  empty: { alignItems: 'center', gap: space.sm, padding: space.xl, marginHorizontal: space.lg, marginVertical: space.md, borderRadius: radius.xl, backgroundColor: color.white, borderWidth: 1, borderColor: color.line },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: color.brandSoft, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  notice: { flexDirection: 'row', gap: space.sm, alignItems: 'center', padding: space.md, borderRadius: radius.md },
});
