import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import type { DiscoverData } from '@xera/api';
import { ArtisanTile, ContractorTile, ProductTile, PromoCarousel, Shelf, type Promo } from '@/components/cards';
import { useLookups } from '@/components/lga-select';
import { Avatar, Chip, ChipRow, EmptyState, ErrorState, Icon, IconButton, iconFor, LogoMark, Screen, SearchBar, Section, Skeleton, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useArea } from '@/lib/area';
import { useAuth } from '@/lib/auth';
import { color, space } from '@/theme';

const hour = () => new Date().getHours();
const greeting = () => (hour() < 12 ? 'Good morning' : hour() < 17 ? 'Good afternoon' : 'Good evening');
const discover = (tab: 'artisans' | 'contractors' | 'materials', q?: string) => router.push({ pathname: '/discover', params: { tab, ...(q ? { q } : {}) } });

/**
 * Home, in reading order: who/where + bell (law 1), search (law 20), popular trades,
 * one promo row, then shelves near you. Most-used first, rarely-used in Profile.
 */
export default function Home() {
  const { me } = useAuth();
  const { area, query } = useArea();
  const lookups = useLookups();
  const feed = useQuery({ queryKey: ['discover', query], queryFn: () => api<DiscoverData>('/discover', { query }) });
  const first = me?.fullName?.split(' ')[0];
  const near = feed.data?.area ? ` near ${feed.data.area.split(',')[0]}` : '';
  const trades = (lookups.data?.trades ?? []).filter((t) => t.parentId != null).slice(0, 10);

  // Job posts are for customers and contractors; signed-out visitors see it too (sign-in comes first).
  const canPostJob = !me || me.role === 'CLIENT' || me.role === 'CONTRACTOR';
  const promos: Promo[] = [
    ...(canPostJob ? [{ key: 'job', tag: 'Have a job in mind?', title: 'Post a job, get replies from pros', body: 'Describe it once. Pros near your site message you.', cta: 'Post a job', icon: 'briefcase' as const, onPress: () => router.push('/post-job') }] : []),
    { key: 'materials', tag: 'Save on materials', title: 'Compare prices before you buy', body: 'Cement, tiles, paint and more from stores near you.', cta: 'Compare prices', icon: 'pricetags', onPress: () => discover('materials') },
    { key: 'artisans', tag: 'Book in minutes', title: 'Find a trusted artisan near you', body: 'See ratings, rates and distance, then book.', cta: 'Find artisans', icon: 'construct', onPress: () => discover('artisans') },
    { key: 'contractors', tag: 'Big project?', title: 'Get a contractor for the whole build', body: 'Companies that cover your state.', cta: 'See contractors', icon: 'business', onPress: () => discover('contractors') },
  ];

  return (
    <Screen refreshing={feed.isRefetching} onRefresh={() => void feed.refetch()} contentStyle={{ gap: space.xl }}>
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          {me ? <Avatar name={me.fullName ?? me.email} size={46} /> : <LogoMark size={44} />}
          <Pressable style={{ flex: 1 }} onPress={() => router.push('/area')} accessibilityRole="button" accessibilityLabel={area ? `Your area: ${area.label}. Change` : 'Set your area'}>
            <T variant="small">{first ? `${greeting()}, ${first}` : greeting()}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon name="location" size={15} tint={color.brand} />
              <T variant="title" numberOfLines={1} style={{ flexShrink: 1 }}>{area?.label ?? 'Set your area'}</T>
              <Icon name="chevron-down" size={15} tint={color.inkSoft} />
            </View>
          </Pressable>
          <IconButton icon="notifications-outline" label={me?.counts.notifications ? `Alerts, ${me.counts.notifications} new` : 'Alerts'} onPress={() => router.push('/alerts')} badge={me?.counts.notifications || undefined} />
        </View>
        <SearchBar onPress={() => discover('artisans')} placeholder="Search artisans, materials, contractors" />
      </View>

      {!area && (
        <EmptyState icon="location-outline" title="Where are you building?" body="Set your area to see artisans and stores near you, nearest first."
          action={{ label: 'Set my area', onPress: () => router.push('/area') }} style={{ marginVertical: 0 }} />
      )}

      {trades.length > 0 && (
        <Section title="Browse by trade" action={{ label: 'See all', onPress: () => discover('artisans') }}>
          <ChipRow>{trades.map((t) => <Chip key={t.id} label={t.name} icon={iconFor(t.name)} tone="warm" onPress={() => discover('artisans', t.name)} />)}</ChipRow>
        </Section>
      )}

      <PromoCarousel items={promos} />

      {feed.isPending ? (
        <View style={{ paddingHorizontal: space.lg, gap: space.md }}>
          <Skeleton w={180} h={20} />
          <View style={{ flexDirection: 'row', gap: space.md }}><Skeleton w={168} h={210} r={20} /><Skeleton w={168} h={210} r={20} /></View>
        </View>
      ) : feed.isError ? <ErrorState error={feed.error} retry={feed.refetch} /> : (
        <>
          {feed.data.artisans.length > 0 && (
            <Section title={`Artisans${near}`} action={{ label: 'See all', onPress: () => discover('artisans') }}>
              <Shelf data={feed.data.artisans} keyOf={(a) => a.id} render={(a) => <ArtisanTile a={a} />} />
            </Section>
          )}
          {feed.data.products.length > 0 && (
            <Section title={`Materials${near}`} action={{ label: 'See all', onPress: () => discover('materials') }}>
              <Shelf data={feed.data.products} keyOf={(p) => p.productId} render={(p) => <ProductTile p={p} />} />
            </Section>
          )}
          {feed.data.contractors.length > 0 && (
            <Section title={feed.data.area ? 'Contractors in your state' : 'Contractors'} action={{ label: 'See all', onPress: () => discover('contractors') }}>
              <Shelf data={feed.data.contractors} keyOf={(c) => c.id} render={(c) => <ContractorTile c={c} />} />
            </Section>
          )}
        </>
      )}
    </Screen>
  );
}
