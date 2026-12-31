import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { color, font, gradient, HIT, radius, shadow, space } from '@/theme';
import { Icon, type IconName } from './icon';

export type ButtonVariant = 'primary' | 'dark' | 'outline' | 'soft' | 'ghost' | 'danger';

/** The one button. Primary is the warm gradient; use it once per screen. */
export function Button({ label, onPress, variant = 'primary', size = 'md', icon, iconRight, loading, disabled, style, accessibilityLabel }: {
  label: string; onPress: () => void; variant?: ButtonVariant; size?: 'sm' | 'md' | 'lg'; icon?: IconName; iconRight?: IconName;
  loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; accessibilityLabel?: string;
}) {
  const v = VARIANTS[variant];
  const off = disabled || loading;
  const h = size === 'sm' ? 36 : size === 'lg' ? 56 : 50;
  const content = loading ? <ActivityIndicator color={v.fg} /> : (
    <View style={s.row}>
      {icon && <Icon name={icon} size={size === 'sm' ? 16 : 18} tint={v.fg} />}
      <Text style={[s.label, { color: v.fg, fontSize: size === 'sm' ? font.small + 1 : font.bodyLg }]} numberOfLines={1}>{label}</Text>
      {iconRight && <Icon name={iconRight} size={size === 'sm' ? 16 : 18} tint={v.fg} />}
    </View>
  );
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off} onPress={onPress} hitSlop={size === 'sm' ? 4 : 0}
      style={({ pressed }) => [s.base, { minHeight: h, paddingHorizontal: size === 'sm' ? space.md : space.xl }, v.box, variant === 'primary' && !off && shadow.raised,
        off && { opacity: 0.5 }, pressed && { transform: [{ scale: 0.98 }], opacity: 0.92 }, style]}>
      {variant === 'primary' && <LinearGradient colors={gradient.accent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: radius.pill }]} />}
      {content}
    </Pressable>
  );
}

const VARIANTS: Record<ButtonVariant, { box: ViewStyle; fg: string }> = {
  primary: { box: { backgroundColor: color.accent }, fg: color.ink },
  dark: { box: { backgroundColor: color.ink }, fg: color.white },
  outline: { box: { backgroundColor: color.white, borderWidth: 1, borderColor: color.lineStrong }, fg: color.ink },
  soft: { box: { backgroundColor: color.brandSoft }, fg: color.brandDark },
  ghost: { box: { backgroundColor: 'transparent' }, fg: color.brandDark },
  danger: { box: { backgroundColor: color.dangerSoft }, fg: color.danger },
};

/** Round icon button (back, bell, share, filter). `badge` shows a dot, or a number. */
export function IconButton({ icon, onPress, label, variant = 'white', size = HIT, badge, style }: {
  icon: IconName; onPress: () => void; label: string; variant?: 'white' | 'soft' | 'brand' | 'clear' | 'glass'; size?: number;
  badge?: boolean | number; style?: StyleProp<ViewStyle>;
}) {
  const bg = { white: color.white, soft: color.brandSoft, brand: color.brand, clear: 'transparent', glass: 'rgba(255,255,255,0.88)' }[variant];
  const fg = variant === 'brand' ? color.white : variant === 'soft' ? color.brandDark : color.ink;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={Math.max(0, (HIT - size) / 2)}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' },
        variant === 'white' && { borderWidth: 1, borderColor: color.line }, pressed && { opacity: 0.7 }, style]}>
      <Icon name={icon} size={size * 0.46} tint={fg} />
      {!!badge && (
        <View style={[s.badge, typeof badge === 'number' ? s.badgeCount : s.badgeDot]}>
          {typeof badge === 'number' && <Text style={s.badgeText}>{badge > 99 ? '99+' : badge}</Text>}
        </View>
      )}
    </Pressable>
  );
}

/** "Continue with Google" style button. */
export function SocialButton({ provider, onPress, disabled, children }: { provider: 'google'; onPress: () => void; disabled?: boolean; children?: ReactNode }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel="Continue with Google"
      style={({ pressed }) => [s.base, s.social, disabled && { opacity: 0.5 }, pressed && { backgroundColor: color.sand }]}>
      <View style={s.row}>
        {provider === 'google' && <GoogleG />}
        <Text style={[s.label, { color: color.ink }]}>{children ?? 'Continue with Google'}</Text>
      </View>
    </Pressable>
  );
}

/** Google's "G" mark (inline SVG, so there's no image file to ship). */
const GOOGLE_G = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>')}`;

function GoogleG() {
  return <Image source={{ uri: GOOGLE_G }} style={{ width: 20, height: 20 }} accessible={false} />;
}

const s = StyleSheet.create({
  base: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  label: { fontWeight: '700' },
  social: { minHeight: 50, paddingHorizontal: space.xl, backgroundColor: color.white, borderWidth: 1, borderColor: color.lineStrong },
  badge: { position: 'absolute', top: 6, right: 6, backgroundColor: color.brand, borderWidth: 2, borderColor: color.white },
  badgeDot: { width: 10, height: 10, borderRadius: 5 },
  badgeCount: { minWidth: 18, height: 18, borderRadius: 9, top: 2, right: 0, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: color.white, fontSize: 10, fontWeight: '800' },
});
