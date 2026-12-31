import { useInfiniteQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import type { ArtisanCard, ContractorCard, Page, ProductCard } from '@xera/api';
import { ArtisanRow, ContractorRow, ProductRow } from '@/components/cards';
import { canPostJobs, JobsFeed, PostJobCard } from '@/components/jobs';
import { useAuth } from '@/lib/auth';
import { EmptyState, ErrorState, Icon, Loading, Screen, SearchBar, Segmented, Skeleton, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useArea } from '@/lib/area';
import { color, space } from '@/theme';

type Tab = 'artisans' | 'contractors' | 'materials' | 'jobs';
const TABS: { key: Tab; label: string; path: string; placeholder: string }[] = [
  { key: 'artisans', label: 'Artisans', path: '/artisans', placeholder: 'Tiler, plumber, electrician…' },
  { key: 'contractors', label: 'Contractors', path: '/contractors', placeholder: 'Roofing, building, finishing…' },
  { key: 'materials', label: 'Materials', path: '/products', placeholder: 'Cement, tiles, paint…' },
  { key: 'jobs', label: 'Jobs', path: '/jobs', placeholder: '' },
];

type Item = ArtisanCard | ContractorCard | ProductCard;

/** Search all three, or see jobs near you: pick a kind (4 choices, law 2), type, scroll the nearest-first list. */
export default function Discover() {
  const params = useLocalSearchParams<{ tab?: Tab; q?: string }>();
  const [tab, setTab] = useState<Tab>(params.tab ?? 'artisans');
  const [input, setInput] = useState(params.q ?? '');
  const [q, setQ] = useState(params.q ?? '');
  const { area, query } = useArea();
  const { me } = useAuth();
  const jobs = tab === 'jobs';
  const [radius, setRadius] = useState(10); // km; the server's default
  const t = TABS.find((x) => x.key === tab)!;
  const wider = radius < 50 ? 50 : radius < 100 ? 100 : null;

  // Home's chips and "See all" links land here with a tab and maybe a search:
  // adopt them whenever they change (adjusting state during render, no effect needed).
  const incoming = `${params.tab ?? ''}|${params.q ?? ''}`;
  const [seen, setSeen] = useState(incoming);
  if (seen !== incoming) {
    setSeen(incoming);
    if (params.tab) setTab(params.tab);
    setInput(params.q ?? '');
    setQ(params.q ?? '');
  }

  const results = useInfiniteQuery({
    queryKey: ['search', tab, q, query, radius],
    enabled: !!area && !jobs,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api<Page<Item>>(t.path, { query: { ...query, q, page: pageParam, radius: radius === 10 ? undefined : radius } }),
    getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
  });
  const items = results.data?.pages.flatMap((p) => p.items) ?? [];
  const total = results.data?.pages[0]?.total ?? 0;

  return (
    <Screen scroll={false}
      header={(
        <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.md, gap: space.md }}>
          <T variant="heading">Discover</T>
          {!jobs && <SearchBar value={input} onChangeText={(v) => { setInput(v); if (!v) setQ(''); }} onSubmit={() => setQ(input.trim())} placeholder={t.placeholder} />}
          <Segmented options={TABS} value={tab} onChange={setTab} />
          <Pressable onPress={() => router.push('/area')} accessibilityRole="button" accessibilityLabel={area ? `Near ${area.label}. Change area` : 'Set your area'}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="location-outline" size={15} tint={color.brand} />
            <T variant="small" numberOfLines={1} style={{ flexShrink: 1 }}>{area ? (jobs ? `Jobs nearest to ${area.label}` : `Within ${radius} km of ${area.label}`) : 'Set your area'}</T>
            <T variant="small" style={{ color: color.brandDark, fontWeight: '700' }}>{area ? 'Change' : 'Set'}</T>
          </Pressable>
        </View>
      )}>
      {jobs ? (
        <JobsFeed view="near" header={canPostJobs(me?.role) ? <PostJobCard /> : undefined} />
      ) : !area ? (
        <EmptyState icon="location-outline" title="Set your area first" body="Results are sorted by distance from you." action={{ label: 'Set my area', onPress: () => router.push('/area') }} />
      ) : results.isPending ? (
        <View style={{ gap: space.md, paddingHorizontal: space.lg }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={124} r={20} />)}</View>
      ) : results.isError ? <ErrorState error={results.error} retry={results.refetch} /> : (
        <FlatList
          data={items}
          keyExtractor={(i) => ('productId' in i ? i.productId : i.id)}
          contentContainerStyle={{ gap: space.xs, paddingBottom: space.xxl }}
          ListHeaderComponent={<T variant="caption" style={{ paddingHorizontal: space.lg }}>{total} result{total === 1 ? '' : 's'}{q ? ` for “${q}”` : ''}</T>}
          ListEmptyComponent={wider
            ? <EmptyState icon="search-outline" title={`Nothing within ${radius} km`} body="Try another word, or look a bit further out." action={{ label: `Search within ${wider} km`, onPress: () => setRadius(wider) }} />
            : <EmptyState icon="search-outline" title="Nothing here yet" body="Try another word. New pros and stores join every week." />}
          renderItem={({ item }) => tab === 'artisans' ? <ArtisanRow a={item as ArtisanCard} /> : tab === 'contractors' ? <ContractorRow c={item as ContractorCard} /> : <ProductRow p={item as ProductCard} />}
          onEndReached={() => results.hasNextPage && !results.isFetchingNextPage && results.fetchNextPage()}
          onEndReachedThreshold={0.5}
          refreshing={results.isRefetching}
          onRefresh={results.refetch}
          ListFooterComponent={results.isFetchingNextPage ? <Loading /> : undefined}
        />
      )}
    </Screen>
  );
}
