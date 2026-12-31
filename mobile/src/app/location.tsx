import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Icon, Notice, Screen, T, type IconName } from '@/components/ui';
import { useArea } from '@/lib/area';
import { markLocationAsked } from '@/lib/prefs';
import { color, gradient, radius, shadow, space } from '@/theme';

/**
 * Asked once, right after the welcome tour: say why we want location *before* the system
 * prompt (so people can make an informed choice), then show the system prompt on "Allow".
 * Refusing is fine: they pick an area instead. (UX laws 2, 13.)
 */

const WHY: { icon: IconName; text: string }[] = [
  { icon: 'navigate-outline', text: 'Artisans and stores sorted by how close they are to you' },
  { icon: 'pricetags-outline', text: 'Material prices from stores you can actually reach' },
  { icon: 'shield-checkmark-outline', text: 'Only used while the app is open, and sent rounded to about 100 m' },
];

type Next = 'home' | 'signin' | 'signup';

export default function LocationPermission() {
  const { next = 'home' } = useLocalSearchParams<{ next?: Next }>();
  const { locateMe, permission, openSettings } = useArea();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; blocked: boolean } | null>(null);

  const go = () => {
    markLocationAsked();
    router.replace('/');
    if (next === 'signin') router.push('/sign-in');
    if (next === 'signup') router.push({ pathname: '/sign-in', params: { mode: 'signup' } });
  };
  const allow = async () => {
    setBusy(true);
    const r = await locateMe();
    setBusy(false);
    if (r.ok) return go();
    setError({ message: r.message, blocked: r.reason === 'blocked' });
  };
  const pickArea = () => {
    markLocationAsked();
    go();
    router.push('/area');
  };
  const blocked = error?.blocked || permission === 'blocked';

  return (
    <Screen scroll={false} edges={['top', 'bottom']} contentStyle={{ paddingHorizontal: space.xl, justifyContent: 'center', gap: space.xl }}
      footer={(
        <View style={{ gap: space.sm }}>
          {blocked ? (
            <>
              <Button label="Open Settings" icon="settings-outline" size="lg" onPress={openSettings} />
              <Button label="Choose my area instead" variant="ghost" onPress={pickArea} />
            </>
          ) : error ? (
            // Refused: picking an area is now the way forward (one primary action, law 10).
            <>
              <Button label="Choose my area" icon="map-outline" size="lg" onPress={pickArea} />
              <Button label="Try again" variant="ghost" loading={busy} onPress={allow} />
            </>
          ) : (
            <>
              <Button label="Allow location" icon="location" size="lg" loading={busy} onPress={allow} />
              <Button label="Choose my area instead" variant="ghost" onPress={pickArea} />
            </>
          )}
        </View>
      )}>
      <View style={{ alignItems: 'center', gap: space.lg }}>
        <View style={s.halo}>
          <LinearGradient colors={gradient.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.pin, shadow.raised]}>
            <Icon name="location" size={44} tint={color.white} />
          </LinearGradient>
        </View>
        <View style={{ gap: space.sm }}>
          <T variant="display" center>See what’s near you</T>
          <T muted center style={{ fontSize: 15, lineHeight: 22 }}>Xera works best when it knows roughly where your site is.</T>
        </View>
      </View>
      <View style={s.list}>
        {WHY.map((w) => (
          <View key={w.text} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <View style={s.icon}><Icon name={w.icon} size={18} tint={color.brandDark} /></View>
            <T style={{ flex: 1 }}>{w.text}</T>
          </View>
        ))}
      </View>
      {error && <Notice tone={error.blocked ? 'danger' : 'info'}>{error.message}</Notice>}
    </Screen>
  );
}

const s = StyleSheet.create({
  halo: { width: 150, height: 150, borderRadius: 75, backgroundColor: color.brandSoft, alignItems: 'center', justifyContent: 'center' },
  pin: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' },
  list: { gap: space.md, padding: space.lg, borderRadius: radius.xl, borderWidth: 1, borderColor: color.line },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: color.brandSoft, alignItems: 'center', justifyContent: 'center' },
});
