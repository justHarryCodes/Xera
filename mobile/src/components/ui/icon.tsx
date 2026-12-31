import Ionicons from '@expo/vector-icons/Ionicons';
import type { StyleProp, TextStyle } from 'react-native';
import { color } from '@/theme';

export type IconName = keyof typeof Ionicons.glyphMap;

/** One icon set (Ionicons) for the whole app. Decorative by default. */
export function Icon({ name, size = 20, tint = color.ink, style, label }: { name: IconName; size?: number; tint?: string; style?: StyleProp<TextStyle>; label?: string }) {
  return (
    <Ionicons name={name} size={size} color={tint} style={style}
      accessibilityElementsHidden={!label} importantForAccessibility={label ? 'yes' : 'no-hide-descendants'} accessibilityLabel={label} />
  );
}

/** Best-guess icon for a trade or material category name. */
export function iconFor(name: string): IconName {
  const n = name.toLowerCase();
  const rules: [RegExp, IconName][] = [
    [/electric|cable|switch|light/, 'flash-outline'],
    [/plumb|pipe|water|borehole|tank|sanitary|toilet|basin|shower|tap/, 'water-outline'],
    [/paint|decor|emulsion|gloss/, 'color-palette-outline'],
    [/tile|screed|floor/, 'grid-outline'],
    [/roof/, 'home-outline'],
    [/carpen|timber|door|wood/, 'hammer-outline'],
    [/weld|iron|rod|fabric|steel/, 'construct-outline'],
    [/brick|block|mason|concrete|plaster|cement|sand|granite|structural/, 'cube-outline'],
    [/pop|ceiling/, 'layers-outline'],
    [/window|alumin/, 'albums-outline'],
    [/ac |refrig|air/, 'snow-outline'],
    [/cctv|security/, 'videocam-outline'],
    [/landscap|garden/, 'leaf-outline'],
  ];
  return rules.find(([re]) => re.test(n))?.[1] ?? 'build-outline';
}
