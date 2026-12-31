import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { color, radius, space } from '@/theme';
import { Badge } from './feedback';
import { Icon, type IconName } from './icon';
import { T } from './text';

/** A rounded group of rows (profile, settings). */
export function ListGroup({ title, children }: { title?: string; children: ReactNode }) {
  const rows = (Array.isArray(children) ? children : [children]).filter(Boolean);
  return (
    <View style={{ gap: space.sm }}>
      {title && <T variant="eyebrow" style={{ paddingHorizontal: space.lg + 4 }}>{title}</T>}
      <View style={s.group}>
        {rows.map((row, i) => (
          <View key={i}>
            {i > 0 && <View style={s.rule} />}
            {row}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Icon · label (· value) · chevron. `danger` for sign-out style rows. */
export function ListRow({ icon, label, value, badge, onPress, danger, chevron = true }: {
  icon: IconName; label: string; value?: string; badge?: number; onPress?: () => void; danger?: boolean; chevron?: boolean;
}) {
  const fg = danger ? color.danger : color.ink;
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={[label, value].filter(Boolean).join(', ')}
      style={({ pressed }) => [s.row, pressed && { backgroundColor: color.sand }]}>
      <View style={[s.icon, danger && { backgroundColor: color.dangerSoft }]}><Icon name={icon} size={18} tint={danger ? color.danger : color.brandDark} /></View>
      <T variant="strong" style={{ flex: 1, color: fg, fontWeight: '600' }}>{label}</T>
      {value && <T variant="small" numberOfLines={1} style={{ maxWidth: 160 }}>{value}</T>}
      {!!badge && <Badge label={String(badge)} />}
      {onPress && chevron && !danger && <Icon name="chevron-forward" size={18} tint={color.faint} />}
    </Pressable>
  );
}

const s = StyleSheet.create({
  group: { marginHorizontal: space.lg, borderRadius: radius.xl, backgroundColor: color.white, borderWidth: 1, borderColor: color.line, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingHorizontal: space.lg },
  icon: { width: 34, height: 34, borderRadius: 17, backgroundColor: color.brandSoft, alignItems: 'center', justifyContent: 'center' },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: color.line, marginLeft: space.lg + 34 + space.md },
});
