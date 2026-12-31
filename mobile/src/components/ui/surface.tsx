import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { color, radius, shadow, space } from '@/theme';
import { IconButton } from './button';
import { T } from './text';

/**
 * Page shell on a plain white background: safe areas, optional scroll + pull-to-refresh,
 * optional keyboard avoidance and a pinned footer (e.g. "Book" button).
 */
export function Screen({ children, scroll = true, refreshing, onRefresh, edges = ['top'], header, footer, keyboard, contentStyle, background = color.bg }: {
  children: ReactNode; scroll?: boolean; refreshing?: boolean; onRefresh?: () => void; edges?: Edge[]; header?: ReactNode; footer?: ReactNode;
  keyboard?: boolean; contentStyle?: StyleProp<ViewStyle>; background?: string;
}) {
  const body = scroll ? (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
      contentContainerStyle={[{ paddingBottom: space.xxxl }, contentStyle]}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={color.brand} colors={[color.brand]} /> : undefined}>
      {children}
    </ScrollView>
  ) : <View style={[{ flex: 1 }, contentStyle]}>{children}</View>;

  const inner = (
    <SafeAreaView edges={edges} style={{ flex: 1 }}>
      {header}
      {body}
      {footer && <View style={s.footer}>{footer}</View>}
    </SafeAreaView>
  );
  return (
    <View style={{ flex: 1, backgroundColor: background }}>
      {keyboard ? <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>{inner}</KeyboardAvoidingView> : inner}
    </View>
  );
}

/** In-screen top bar (screens draw their own instead of the native header, like the references). */
export function TopBar({ title, back, right, left, children, center }: { center?: boolean; title?: string; back?: boolean | (() => void); right?: ReactNode; left?: ReactNode; children?: ReactNode }) {
  const onBack = typeof back === 'function' ? back : () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View style={s.topbar}>
      <View style={s.side}>{back ? <IconButton icon="chevron-back" label="Back" onPress={onBack} /> : left}</View>
      {children ? <View style={{ flex: 1 }}>{children}</View> : title ? <T variant="title" numberOfLines={1} style={{ flex: 1, textAlign: back || center ? 'center' : 'left' }} accessibilityRole="header">{title}</T> : <View style={{ flex: 1 }} />}
      <View style={[s.side, { alignItems: 'flex-end' }]}>{right}</View>
    </View>
  );
}

/** Rounded white surface with a soft shadow. Pass onPress to make it a button. */
export function Card({ children, onPress, style, padded = true, label, flat }: {
  children: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; padded?: boolean; label?: string; flat?: boolean;
}) {
  const box = [s.card, !flat && shadow.card, padded && { padding: space.lg }, style];
  if (!onPress) return <View style={box}>{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [box, pressed && { transform: [{ scale: 0.99 }], opacity: 0.95 }]}>
      {children}
    </Pressable>
  );
}

/** Section title with an optional "See all" style action. */
export function Section({ title, action, children, style }: { title: string; action?: { label: string; onPress: () => void }; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ gap: space.md }, style]}>
      <View style={s.sectionHead}>
        <T variant="title" accessibilityRole="header">{title}</T>
        {action && (
          <Pressable onPress={action.onPress} hitSlop={10} accessibilityRole="button" accessibilityLabel={`${action.label}: ${title}`}>
            <T variant="small" style={{ color: color.brandDark, fontWeight: '700' }}>{action.label}</T>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

export const Divider = ({ inset = 0 }: { inset?: number }) => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: color.lineStrong, marginLeft: inset }} />;

/** "──── or continue with ────" */
export function DividerText({ children, tone = 'light' }: { children: string; tone?: 'light' | 'dark' }) {
  const rule = [s.rule, tone === 'dark' && { backgroundColor: color.onDarkLine }];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <View style={rule} /><T variant="caption" style={tone === 'dark' ? { color: color.onDarkMuted } : undefined}>{children}</T><View style={rule} />
    </View>
  );
}

const s = StyleSheet.create({
  footer: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.lg, backgroundColor: color.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  topbar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm, minHeight: 56 },
  side: { minWidth: 44 },
  card: { backgroundColor: color.white, borderRadius: radius.xl, borderWidth: 1, borderColor: color.line },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg },
  rule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: color.lineStrong },
});
