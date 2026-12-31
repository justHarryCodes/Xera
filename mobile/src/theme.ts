import { Platform, type ViewStyle } from 'react-native';

/**
 * Xera mobile design tokens (see DESIGN.md).
 * Warm and friendly on a plain white background: laterite-orange accents with a soft
 * orange gradient for primary actions, rounded white cards with gentle shadows, pill chips.
 * Screens use these tokens only, never raw values.
 */
export const color = {
  bg: '#FFFFFF',
  ink: '#0B2E59', // deep blue: text, dark surfaces
  inkSoft: '#3A5578',
  muted: '#5E7088',
  faint: '#9AA8B8',
  line: '#E6ECF2',
  lineStrong: '#D3DCE6',
  sand: '#F1F5FA', // soft cool panel
  brand: '#1F5FA8', // mid blue: links, selected states, badges, icons
  brandLight: '#7FB3E6', // light blue
  brandDark: '#0B2E59',
  brandSoft: '#EEF4FB',
  brandTint: '#DCE8F6',
  accent: '#F5B82E', // warm yellow: the main call to action, always with ink text
  accentSoft: '#FEF5DC',
  beige: '#F3EBDD',
  sage: '#A9BBA0', // "available" pills, with ink text
  sageSoft: '#E4EBE0',
  success: '#2F7A4F',
  successSoft: '#E4EBE0',
  warning: '#9A6A00',
  star: '#F5B82E',
  danger: '#C62828',
  dangerSoft: '#FDECEC',
  white: '#FFFFFF',
  overlay: 'rgba(11,46,89,0.55)',
  // On the deep-blue (ink) panels, like the sign-in screen
  onDark: '#FFFFFF',
  onDarkMuted: 'rgba(255,255,255,0.68)',
  onDarkFaint: 'rgba(255,255,255,0.42)',
  onDarkLine: 'rgba(255,255,255,0.24)',
  onDarkTrack: 'rgba(255,255,255,0.12)',
  dangerOnDark: '#FFB4AB',
  // Frosted tiles on the light role headers (customer, vendor) of the Profile tab
  glass: 'rgba(255,255,255,0.62)',
} as const;

/** [start, end] pairs for expo-linear-gradient. */
export const gradient = {
  brand: ['#2E70BD', color.brand] as const, // avatars, banners, icon circles (white on top)
  accent: ['#F7C552', color.accent] as const, // primary buttons (ink on top)
  warm: [color.beige, '#FAF6EF'] as const, // soft panels, placeholders
  dark: ['#163F73', color.ink] as const,
};

export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const font = {
  caption: 11,
  small: 12,
  body: 14,
  bodyLg: 15,
  title: 17,
  heading: 22,
  display: 28,
  hero: 34,
} as const;

export const radius = { none: 0, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, curve: 56, pill: 999 } as const; // curve: the sign-in screen's join

/** Soft deep-blue shadows. Android uses elevation. */
export const shadow = {
  card: Platform.select<ViewStyle>({
    ios: { shadowColor: color.ink, shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
    android: { elevation: 3, shadowColor: color.ink },
    default: { boxShadow: '0 6px 18px rgba(11,46,89,0.08)' } as ViewStyle,
  }),
  raised: Platform.select<ViewStyle>({
    ios: { shadowColor: color.ink, shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
    android: { elevation: 6, shadowColor: color.ink },
    default: { boxShadow: '0 8px 20px rgba(11,46,89,0.16)' } as ViewStyle,
  }),
} as const;

/** Minimum touch target. */
export const HIT = 44;
