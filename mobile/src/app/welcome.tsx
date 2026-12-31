import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Icon, Logo, PagerDots, T, type IconName } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useArea } from '@/lib/area';
import { markIntroSeen, usePrefs } from '@/lib/prefs';
import { color, gradient, radius, shadow, space } from '@/theme';

/** First launch: three slides on what Xera does, then create an account, sign in, or just look around. */

type Slide = { key: string; icon: IconName; title: string; body: string; chips: { icon: IconName; label: string }[] };

const SLIDES: Slide[] = [
  {
    key: 'find', icon: 'construct', title: 'Find trusted hands near you',
    body: 'Artisans and contractors across Nigeria, sorted by how far they are from your site.',
    chips: [{ icon: 'checkmark-circle', label: 'Verified pros' }, { icon: 'location', label: 'Near you' }],
  },
  {
    key: 'compare', icon: 'pricetags', title: 'Compare material prices',
    body: 'See what stores near you charge for cement, tiles and more, before you drive there.',
    chips: [{ icon: 'trending-down', label: 'Cheapest first' }, { icon: 'car', label: 'Delivery' }],
  },
  {
    key: 'book', icon: 'chatbubbles', title: 'Book and chat in one place',
    body: 'Send a job request, agree the details in chat, and rate the work when it’s done.',
    chips: [{ icon: 'calendar', label: 'Book a date' }, { icon: 'star', label: 'Honest reviews' }],
  },
];

function Art({ slide, size }: { slide: Slide; size: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[s.halo, { width: size * 0.92, height: size * 0.92, borderRadius: size }]} />
      <LinearGradient colors={gradient.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[{ width: size * 0.56, height: size * 0.56, borderRadius: size, alignItems: 'center', justifyContent: 'center' }, shadow.raised]}>
        <Icon name={slide.icon} size={size * 0.22} tint={color.white} />
      </LinearGradient>
      {slide.chips.map((c, i) => (
        <View key={c.label} style={[s.floatChip, shadow.card, i === 0 ? { top: size * 0.12, left: 0 } : { bottom: size * 0.12, right: 0 }]}>
          <Icon name={c.icon} size={16} tint={color.brand} />
          <T variant="small" style={{ color: color.ink, fontWeight: '700' }}>{c.label}</T>
        </View>
      ))}
    </View>
  );
}

export default function Welcome() {
  const { me } = useAuth();
  const { width, height } = useWindowDimensions();
  const list = useRef<ComponentRef<typeof FlatList<Slide>>>(null);
  const [index, setIndex] = useState(0);
  const last = index === SLIDES.length - 1;
  const art = Math.min(width * 0.78, height * 0.4, 360);

  // After the tour: ask about location once (if we haven't and no area is set), then carry on.
  const { area } = useArea();
  const asked = usePrefs()?.location;
  const leave = (next: 'home' | 'signin' | 'signup') => {
    markIntroSeen();
    if (!asked && !area) return router.replace({ pathname: '/location', params: { next } });
    router.replace('/');
    if (next === 'signin') router.push('/sign-in');
    if (next === 'signup') router.push({ pathname: '/sign-in', params: { mode: 'signup' } });
  };
  const go = (i: number) => { setIndex(i); list.current?.scrollToIndex({ index: i, animated: true }); };

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={s.top}>
          <Logo size={28} />
          {!last && (
            <Pressable onPress={() => leave('home')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Skip introduction">
              <T variant="strong" style={{ color: color.muted }}>Skip</T>
            </Pressable>
          )}
        </View>

        <FlatList ref={list} data={SLIDES} horizontal pagingEnabled showsHorizontalScrollIndicator={false} keyExtractor={(x) => x.key} bounces={false}
          onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          renderItem={({ item }) => (
            <View style={{ width, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl, gap: space.xl }}>
              <Art slide={item} size={art} />
              <View style={{ gap: space.sm, maxWidth: 360 }}>
                <T variant="display" center>{item.title}</T>
                <T muted center style={{ fontSize: 15, lineHeight: 22 }}>{item.body}</T>
              </View>
            </View>
          )} />

        <View style={s.bottom}>
          <PagerDots count={SLIDES.length} index={index} />
          {last && me ? (
            <Button label="Let's go" size="lg" iconRight="arrow-forward" onPress={() => leave('home')} />
          ) : last ? (
            <View style={{ gap: space.sm }}>
              <Button label="Create an account" size="lg" onPress={() => leave('signup')} />
              <Button label="I already have an account" variant="outline" size="lg" onPress={() => leave('signin')} />
              <Button label="Look around first" variant="ghost" onPress={() => leave('home')} />
            </View>
          ) : (
            <Button label="Next" size="lg" iconRight="arrow-forward" onPress={() => go(index + 1)} />
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.xl, paddingVertical: space.md },
  halo: { position: 'absolute', backgroundColor: color.brandSoft, borderWidth: 1, borderColor: color.brandTint },
  floatChip: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: color.white, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill, borderWidth: 1, borderColor: color.line },
  bottom: { paddingHorizontal: space.xl, paddingBottom: space.lg, gap: space.xl },
});
