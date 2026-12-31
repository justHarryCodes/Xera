import { Image } from 'expo-image';
import { View } from 'react-native';
import { color } from '@/theme';

/**
 * The Xera logo: an X stacked from nine building blocks (yellow keystone in the middle)
 * joined to a hand-drawn "era". Same drawing as the web logo and
 * docs/brand/logo-concepts/xera-blocks.svg.
 */
const X_BLOCKS: [number, number][] = [[0, 0], [4, 0], [1, 1], [3, 1], [2, 2], [1, 3], [3, 3], [0, 4], [4, 4]];
const ERA_PATH = 'M94,70 H138 A22,22 0 1 0 132.9,84.1 M162,100 V70 A22,22 0 0 1 184,48 H190 M250,70 A22,22 0 1 0 206,70 A22,22 0 1 0 250,70 M250,40 V100';

const lockupSvg = (ink: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 14 266 92">${X_BLOCKS.map(([c, r]) =>
      `<rect x="${c * 16 + 1}" y="${20 + r * 16 + 1}" width="14" height="14" rx="2.5" fill="${c === 2 && r === 2 ? color.accent : ink}"/>`).join('')}` +
    `<path d="${ERA_PATH}" fill="none" stroke="${ink}" stroke-width="16" stroke-linecap="butt" stroke-linejoin="round"/></svg>`,
  )}`;
const LOCKUP = { dark: lockupSvg(color.ink), light: lockupSvg(color.white) };

/** App-icon style mark: the block X in a rounded tile. `tone="light"` for coloured backgrounds. */
export function LogoMark({ size = 32, tone = 'dark' }: { size?: number; tone?: 'dark' | 'light' }) {
  const light = tone === 'light';
  const cell = (size * 0.62) / 5; // the X fills ~62% of the tile
  const pad = (size - cell * 5) / 2;
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.28, backgroundColor: light ? color.white : color.ink }}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {X_BLOCKS.map(([c, r]) => (
        <View key={`${c}-${r}`} style={{
          position: 'absolute', left: pad + c * cell + cell * 0.06, top: pad + r * cell + cell * 0.06,
          width: cell * 0.88, height: cell * 0.88, borderRadius: cell * 0.18,
          backgroundColor: c === 2 && r === 2 ? color.accent : light ? color.ink : color.white,
        }} />
      ))}
    </View>
  );
}

/** The full "Xera" logo. `size` is its height; `tone="light"` for dark backgrounds. */
export function Logo({ size = 30, tone = 'dark' }: { size?: number; tone?: 'dark' | 'light' }) {
  return (
    <Image source={{ uri: tone === 'light' ? LOCKUP.light : LOCKUP.dark }} contentFit="contain"
      style={{ height: size, width: (size * 266) / 92 }} accessibilityRole="header" accessibilityLabel="Xera" />
  );
}
