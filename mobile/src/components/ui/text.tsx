import type { ReactNode } from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { color, font } from '@/theme';

export type TextVariant = 'hero' | 'display' | 'heading' | 'title' | 'body' | 'strong' | 'small' | 'caption' | 'eyebrow' | 'label';

/** All text goes through here so the type ramp stays consistent. */
export function T({ variant = 'body', style, children, numberOfLines, muted, center, accessibilityRole }: {
  variant?: TextVariant; style?: StyleProp<TextStyle>; children: ReactNode; numberOfLines?: number; muted?: boolean; center?: boolean;
  accessibilityRole?: 'header' | 'text';
}) {
  return (
    <Text numberOfLines={numberOfLines} accessibilityRole={accessibilityRole ?? (variant === 'hero' || variant === 'display' || variant === 'heading' ? 'header' : undefined)}
      style={[text[variant], muted && { color: color.muted }, center && { textAlign: 'center' }, style]}>
      {children}
    </Text>
  );
}

const text = StyleSheet.create({
  hero: { fontSize: font.hero, lineHeight: 40, fontWeight: '800', color: color.ink, letterSpacing: -0.8 },
  display: { fontSize: font.display, lineHeight: 34, fontWeight: '800', color: color.ink, letterSpacing: -0.6 },
  heading: { fontSize: font.heading, lineHeight: 28, fontWeight: '800', color: color.ink, letterSpacing: -0.3 },
  title: { fontSize: font.title, lineHeight: 22, fontWeight: '700', color: color.ink },
  body: { fontSize: font.body, lineHeight: 20, color: color.ink },
  strong: { fontSize: font.body, lineHeight: 20, color: color.ink, fontWeight: '700' },
  small: { fontSize: font.small, lineHeight: 16, color: color.inkSoft },
  caption: { fontSize: font.caption, lineHeight: 14, color: color.muted },
  eyebrow: { fontSize: font.caption, fontWeight: '800', color: color.brandDark, letterSpacing: 0.8, textTransform: 'uppercase' },
  label: { fontSize: font.small, fontWeight: '700', color: color.inkSoft },
});
