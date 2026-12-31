import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { color, font, HIT, radius, space } from '@/theme';
import { Icon, type IconName } from './icon';
import { T } from './text';

/** Text field: label, leading icon, error/hint, and a show/hide toggle when `secure`. */
export function Field({ label, icon, error, hint, secure, right, style, tone = 'light', ...input }: TextInputProps & {
  label?: string; icon?: IconName; error?: string | null; hint?: string; secure?: boolean; right?: ReactNode; style?: StyleProp<ViewStyle>;
  /** `dark`: white label and text on an underline, for deep-blue panels. */
  tone?: 'light' | 'dark';
}) {
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const dark = tone === 'dark';
  return (
    <View style={[{ gap: dark ? 2 : 6 }, style]}>
      {label && <T variant="label" style={dark ? { color: color.onDark } : undefined}>{label}</T>}
      <View style={dark
        ? [s.line, focused && { borderBottomColor: color.onDark }, !!error && { borderBottomColor: color.dangerOnDark }]
        : [s.field, focused && s.fieldFocus, !!error && s.fieldError]}>
        {icon && <Icon name={icon} size={18} tint={dark ? color.onDarkMuted : focused ? color.brand : color.faint} />}
        <TextInput {...input} placeholderTextColor={dark ? color.onDarkFaint : color.faint} secureTextEntry={secure && !shown}
          accessibilityLabel={input.accessibilityLabel ?? label ?? input.placeholder}
          onFocus={(e) => { setFocused(true); input.onFocus?.(e); }} onBlur={(e) => { setFocused(false); input.onBlur?.(e); }}
          style={[s.input, dark && { color: color.onDark }, input.multiline && { minHeight: 96, textAlignVertical: 'top', paddingTop: space.md }]} />
        {secure && (
          <Pressable onPress={() => setShown((v) => !v)} hitSlop={12} accessibilityRole="button" accessibilityLabel={shown ? 'Hide password' : 'Show password'}>
            <Icon name={shown ? 'eye-off-outline' : 'eye-outline'} size={20} tint={dark ? color.onDarkMuted : color.muted} />
          </Pressable>
        )}
        {right}
      </View>
      {error ? <T variant="small" style={{ color: dark ? color.dangerOnDark : color.danger }}>{error}</T>
        : hint ? <T variant="caption" style={dark ? { color: color.onDarkMuted } : undefined}>{hint}</T> : null}
    </View>
  );
}

/**
 * Search pill. With `onPress` it's a button that opens search; otherwise a real input.
 * `onFilter` adds the round filter button on the right.
 */
export function SearchBar({ value, onChangeText, onSubmit, placeholder = 'What do you need?', onPress, onFilter, autoFocus, trailing }: {
  value?: string; onChangeText?: (v: string) => void; onSubmit?: () => void; placeholder?: string; onPress?: () => void; onFilter?: () => void;
  autoFocus?: boolean; trailing?: ReactNode;
}) {
  const box = (
    <View style={s.search}>
      <Icon name="search" size={20} tint={color.inkSoft} />
      {onPress ? <T muted style={{ flex: 1 }} numberOfLines={1}>{placeholder}</T> : (
        <TextInput value={value} onChangeText={onChangeText} onSubmitEditing={onSubmit} placeholder={placeholder} placeholderTextColor={color.faint}
          returnKeyType="search" autoFocus={autoFocus} accessibilityLabel={placeholder} style={[s.input, { paddingVertical: 0 }]} />
      )}
      {!!value && !onPress && (
        <Pressable onPress={() => onChangeText?.('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search">
          <Icon name="close-circle" size={18} tint={color.faint} />
        </Pressable>
      )}
      {trailing}
      {onFilter && (
        <Pressable onPress={onFilter} accessibilityRole="button" accessibilityLabel="Filters" style={s.filter}>
          <Icon name="options-outline" size={18} tint={color.brandDark} />
        </Pressable>
      )}
    </View>
  );
  return onPress ? <Pressable onPress={onPress} accessibilityRole="search" accessibilityLabel={placeholder}>{box}</Pressable> : box;
}

/** Pill chip: selectable filter or category. */
export function Chip({ label, selected, onPress, icon, tone = 'light' }: { label: string; selected?: boolean; onPress?: () => void; icon?: IconName; tone?: 'light' | 'warm' }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" accessibilityState={{ selected: !!selected }} hitSlop={4}
      style={({ pressed }) => [s.chip, tone === 'warm' && !selected && { backgroundColor: color.brandSoft, borderColor: color.brandSoft },
        selected && s.chipOn, pressed && { opacity: 0.8 }]}>
      {icon && <Icon name={icon} size={16} tint={selected ? color.white : color.brandDark} />}
      <T variant="small" style={{ fontWeight: '700', color: selected ? color.white : color.ink }}>{label}</T>
    </Pressable>
  );
}

/** Horizontally scrolling row of chips, padded to the screen edge. */
export function ChipRow({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={style} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg }}>
      {children}
    </ScrollView>
  );
}

/** Two-to-four option switch (e.g. Sign in / Create account). */
/** Springy, with a little overshoot: the switch's thumb bounces into place. */
export const BOUNCE = { damping: 11, stiffness: 180, mass: 0.8 } as const;

/**
 * Toggle tabs. The selected pill slides to the tab you tap and bounces into place
 * (it just jumps when the phone asks for reduced motion). `tone="dark"` for deep-blue panels.
 */
export function Segmented<K extends string>({ options, value, onChange, style, tone = 'light' }: {
  options: { key: K; label: string }[]; value: K; onChange: (k: K) => void; style?: StyleProp<ViewStyle>; tone?: 'light' | 'dark';
}) {
  const dark = tone === 'dark';
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.key === value));
  const thumbW = width > 0 ? (width - 8) / options.length : 0;
  const x = useSharedValue(0);
  useEffect(() => {
    const to = index * thumbW;
    x.set(reduce || thumbW === 0 ? to : withSpring(to, BOUNCE));
  }, [index, thumbW, reduce, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View accessibilityRole="tablist" onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[s.segment, dark && { backgroundColor: color.onDarkTrack }, style]}>
      {thumbW > 0 && <Animated.View pointerEvents="none" style={[s.segmentThumb, !dark && s.segmentThumbLight, { width: thumbW }, thumb]} />}
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable key={o.key} onPress={() => onChange(o.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={s.segmentItem}>
            <T variant="strong" style={{ color: on ? color.ink : dark ? color.onDarkMuted : color.muted, fontSize: font.small + 1 }}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Six boxes for an emailed code. One hidden input underneath, so paste and SMS/email autofill work. */
export function CodeInput({ value, onChange, onComplete, length = 6, disabled }: {
  value: string; onChange: (v: string) => void; onComplete?: (v: string) => void; length?: number; disabled?: boolean;
}) {
  const ref = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(true);
  return (
    <Pressable onPress={() => ref.current?.focus()} accessibilityLabel={`${length}-digit code`} style={{ flexDirection: 'row', gap: space.sm, justifyContent: 'center' }}>
      {Array.from({ length }, (_, i) => {
        const active = focused && (i === value.length || (i === length - 1 && value.length === length));
        return (
          <View key={i} style={[s.codeBox, value[i] != null && s.codeFilled, active && s.codeActive]}>
            <T style={{ fontSize: 22, fontWeight: '800' }}>{value[i] ?? ''}</T>
          </View>
        );
      })}
      <TextInput ref={ref} value={value} editable={!disabled} autoFocus keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code"
        maxLength={length} caretHidden onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} accessibilityLabel={`${length}-digit code`}
        onChangeText={(t) => {
          const v = t.replace(/\D/g, '').slice(0, length);
          onChange(v);
          if (v.length === length) onComplete?.(v);
        }}
        style={StyleSheet.flatten([StyleSheet.absoluteFill, { opacity: 0.011, color: 'transparent' }])} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52, paddingHorizontal: space.lg, borderRadius: radius.lg, backgroundColor: color.white, borderWidth: 1, borderColor: color.lineStrong },
  fieldFocus: { borderColor: color.brand, backgroundColor: color.white },
  fieldError: { borderColor: color.danger },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48, borderBottomWidth: 1, borderBottomColor: color.onDarkLine },
  // The field's border shows focus, so drop the browser's own outline on web.
  input: { flex: 1, fontSize: font.bodyLg, color: color.ink, paddingVertical: space.md, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null) },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, height: 52, paddingLeft: space.lg, paddingRight: 6, borderRadius: radius.pill, backgroundColor: color.white, borderWidth: 1, borderColor: color.line },
  filter: { width: 40, height: 40, borderRadius: 20, backgroundColor: color.brandSoft, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, paddingHorizontal: space.md + 2, borderRadius: radius.pill, backgroundColor: color.white, borderWidth: 1, borderColor: color.line },
  chipOn: { backgroundColor: color.brand, borderColor: color.brand },
  segment: { flexDirection: 'row', padding: 4, borderRadius: radius.pill, backgroundColor: color.sand },
  segmentItem: { flex: 1, minHeight: HIT, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segmentThumb: { position: 'absolute', top: 4, bottom: 4, left: 4, borderRadius: radius.pill, backgroundColor: color.white },
  segmentThumbLight: { borderWidth: 1, borderColor: color.line },
  codeBox: { width: 48, height: 58, borderRadius: radius.md, borderWidth: 1.5, borderColor: color.lineStrong, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
  codeFilled: { borderColor: color.brandTint, backgroundColor: color.brandSoft },
  codeActive: { borderColor: color.brand },
});
