import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import type { JobAlertItem, JobView } from '@xera/api';
import { AlertsList, canPostJobs, JobsFeed, MyQuotesFeed, PostJobCard } from '@/components/jobs';
import { Chip, ChipRow, Icon, Notice, Screen, SearchBar, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useArea } from '@/lib/area';
import { useAuth } from '@/lib/auth';
import { activeFilters, type JobFilterParams } from '@/lib/jobs';
import { color, space } from '@/theme';

type Tab = JobView | 'quotes';

/**
 * Jobs tab, open to visitors. Everyone sees open jobs near their area (search, filters, alerts);
 * pros also get "For you" and "My quotes", members "Saved", customers and contractors "Posted by me".
 */
export default function Jobs() {
  const { me } = useAuth();
  const { area } = useArea();
  const params = useLocalSearchParams<JobFilterParams & { view?: string }>();
  const filters: JobFilterParams = { q: params.q || undefined, trade: params.trade || undefined, radius: params.radius || undefined, min: params.min || undefined, max: params.max || undefined, posted: params.posted || undefined };
  const role = me?.role ?? null;
  const pro = role === 'ARTISAN' || role === 'CONTRACTOR';
  const poster = role === 'CLIENT' || role === 'CONTRACTOR';
  const options: { key: Tab; label: string }[] = [
    ...(pro ? [{ key: 'matched' as const, label: 'For you' }] : []),
    { key: 'near', label: 'Near you' },
    ...(role ? [{ key: 'saved' as const, label: 'Saved' }] : []),
    ...(pro ? [{ key: 'quotes' as const, label: 'My quotes' }] : []),
    ...(poster ? [{ key: 'mine' as const, label: 'Posted by me' }] : []),
  ];
  const [tab, setTab] = useState<Tab>((params.view as Tab) || (pro ? 'matched' : 'near'));
  // Opening /jobs?view=quotes (from Profile) switches the tab even when Jobs is already open.
  const [lastView, setLastView] = useState(params.view);
  if (lastView !== params.view) { setLastView(params.view); if (params.view) setTab(params.view as Tab); }
  const current = options.some((o) => o.key === tab) ? tab : 'near'; // the role can change on sign-in or out
  const [input, setInput] = useState(filters.q ?? '');
  // Keep the box in step when the search changes from elsewhere (Clear filters, the filter sheet).
  const [lastQ, setLastQ] = useState(filters.q);
  if (lastQ !== filters.q) { setLastQ(filters.q); setInput(filters.q ?? ''); }
  const extra = activeFilters(filters);
  const filterKey = JSON.stringify(filters);
  const [alertedFor, setAlertedFor] = useState<string | null>(null); // 'Alert saved' only for the search it was saved for
  const alerted = alertedFor === filterKey;

  const qc = useQueryClient();
  const alert = useMutation({
    mutationFn: () => api<JobAlertItem[]>('/job-alerts', { method: 'POST', body: {
      q: filters.q, tradeId: filters.trade ? Number(filters.trade) : undefined, radiusKm: filters.radius ? Number(filters.radius) : 25,
      minBudgetKobo: filters.min ? Number(filters.min) * 100 : undefined, lgaId: area?.kind === 'lga' ? area.lga : undefined,
    } }),
    onSuccess: () => { setAlertedFor(filterKey); void qc.invalidateQueries({ queryKey: ['job-alerts'] }); },
  });

  const nearHeader = (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm }}>
        <T variant="caption" style={{ flex: 1 }} numberOfLines={1}>{area ? `Nearest to ${area.label} first` : 'Newest first, across Nigeria'}</T>
        <Pressable accessibilityRole="button" onPress={() => (me ? alert.mutate() : router.push('/sign-in'))} disabled={alert.isPending || alerted}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 }}>
          <Icon name={alerted ? 'notifications' : 'notifications-outline'} size={15} tint={color.brandDark} />
          <T variant="small" style={{ color: color.brandDark, fontWeight: '700' }}>{alerted ? 'Alert saved' : me ? 'Alert me' : 'Sign in for alerts'}</T>
        </Pressable>
      </View>
      {alert.error && <Notice>{alert.error instanceof ApiError ? alert.error.message : 'Alert not saved. Try again.'}</Notice>}
      {canPostJobs(role) && !extra && !filters.q && <PostJobCard />}
    </View>
  );

  return (
    <Screen scroll={false}
      header={(
        <View style={{ paddingTop: space.sm, paddingBottom: space.md, gap: space.md }}>
          <T variant="heading" style={{ paddingHorizontal: space.lg }}>Jobs</T>
          {options.length > 1 && (
            <ChipRow>{options.map((o) => <Chip key={o.key} label={o.label} selected={o.key === current} onPress={() => setTab(o.key)} />)}</ChipRow>
          )}
          {current === 'near' && (
            <View style={{ flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <SearchBar value={input} onChangeText={(v) => { setInput(v); if (!v) router.setParams({ q: '' }); }} onSubmit={() => router.setParams({ q: input.trim() })} placeholder="Search jobs: tiles, POP, wiring…" />
              </View>
              <Pressable onPress={() => router.push({ pathname: '/job-filters', params: filters })} accessibilityRole="button" accessibilityLabel={extra ? `Filters, ${extra} on` : 'Filters'}
                style={{ height: 48, paddingHorizontal: space.md, borderRadius: 14, borderWidth: 1, borderColor: extra ? color.brand : color.line, backgroundColor: extra ? color.brandSoft : color.white, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon name="options-outline" size={18} tint={extra ? color.brandDark : color.ink} />
                {extra > 0 && <T variant="small" style={{ color: color.brandDark, fontWeight: '700' }}>{extra}</T>}
              </Pressable>
            </View>
          )}
        </View>
      )}>
      {current === 'quotes' ? <MyQuotesFeed />
        : <JobsFeed key={current} view={current} filters={current === 'near' ? filters : undefined}
          header={current === 'near' ? nearHeader : current === 'saved' ? <AlertsList /> : current === 'mine' ? <PostJobCard /> : undefined} />}
    </Screen>
  );
}
