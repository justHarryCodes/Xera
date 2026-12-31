import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import type React from 'react';
import { FlatList, Pressable, View } from 'react-native';
import type { JobAlertItem, JobItem, JobView, MyQuoteItem, Page } from '@xera/api';
import { Badge, Button, Card, EmptyState, ErrorState, Icon, Loading, Skeleton, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useArea } from '@/lib/area';
import { useAuth } from '@/lib/auth';
import { formatKobo, shortTime } from '@/lib/format';
import { QUOTE_STATUS_LABEL, quotesLabel, START_LABEL, type JobFilterParams } from '@/lib/jobs';
import { color, space } from '@/theme';

/** Customers and contractors post jobs; visitors may start too (they sign in first). */
export const canPostJobs = (role: string | null | undefined) => !role || role === 'CLIENT' || role === 'CONTRACTOR';

const km = (n: number | null) => (n == null ? '' : ` · ${n < 1 ? 'under 1' : Math.round(n)} km`);

function Meta({ icon, children, strong }: { icon: React.ComponentProps<typeof Icon>['name']; children: React.ReactNode; strong?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Icon name={icon} size={14} tint={color.muted} />
      <T variant="small" style={strong ? { color: color.ink, fontWeight: '700' } : undefined}>{children}</T>
    </View>
  );
}

const MINE_STATUS: Record<JobItem['status'], string> = { OPEN: 'Open', CLOSED: 'Closed', HIRED: 'Hired', REMOVED: 'Taken down' };

/** One job. Never shows who posted it, so it's safe for visitors. */
export function JobCard({ job, mine }: { job: JobItem; mine?: boolean }) {
  return (
    <Card onPress={() => router.push(`/jobs/${job.id}`)} label={`${job.title}, ${job.trade}, ${job.area}, ${quotesLabel(job.quoteCount)}`} style={{ gap: space.xs }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm }}>
        <Badge label={job.trade} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {job.saved && <Icon name="bookmark" size={14} tint={color.brand} />}
          <T variant="caption">{mine ? `${MINE_STATUS[job.status]}${job.status === 'OPEN' ? ` · ${job.notified ?? 0} alerted` : ''}` : shortTime(job.createdAt)}</T>
        </View>
      </View>
      <T variant="strong" numberOfLines={2}>{job.title}</T>
      <T variant="small" numberOfLines={2}>{job.details}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: 4, marginTop: 2 }}>
        <Meta icon="location-outline">{job.area.split(',')[0]}{km(job.km)}</Meta>
        <Meta icon="wallet-outline" strong={job.budgetKobo != null}>{job.budgetKobo != null ? formatKobo(job.budgetKobo) : 'Budget not given'}</Meta>
        <Meta icon="time-outline">{START_LABEL[job.start]}</Meta>
        <Meta icon="document-text-outline">{quotesLabel(job.quoteCount)}</Meta>
      </View>
    </Card>
  );
}

/** The one call to action above job lists (law 10: one primary button). */
export function PostJobCard() {
  return (
    <Card style={{ gap: space.sm, backgroundColor: color.brandSoft, borderColor: color.brandSoft }}>
      <T variant="strong">Need something done?</T>
      <T variant="small">Post it once and pros near your site will send you quotes.</T>
      <View style={{ alignSelf: 'flex-start' }}><Button label="Post a job" icon="add" size="sm" onPress={() => router.push('/post-job')} /></View>
    </Card>
  );
}

/** Jobs list for a view, nearest to your area first for `near` (with filters). Used by the Jobs tab and Discover. */
export function JobsFeed({ view, header, filters = {} }: { view: JobView; header?: React.ReactElement; filters?: JobFilterParams }) {
  const { query } = useArea();
  const { me } = useAuth();
  const list = useInfiniteQuery({
    queryKey: ['jobs', view, view === 'near' ? { ...query, ...filters } : me?.id],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api<Page<JobItem>>('/jobs', { query: { view, page: pageParam, ...(view === 'near' ? { ...query, ...filters } : {}) } }),
    getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
  });
  if (list.isPending) return <View style={{ gap: space.md, paddingHorizontal: space.lg }}>{header}{[0, 1, 2].map((i) => <Skeleton key={i} h={132} r={20} />)}</View>;
  if (list.isError) return <ErrorState error={list.error} retry={list.refetch} />;
  const items = list.data.pages.flatMap((p) => p.items);
  const filtered = Object.values(filters).some(Boolean);
  return (
    <FlatList
      data={items}
      keyExtractor={(j) => j.id}
      contentContainerStyle={{ gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.xxl }}
      ListHeaderComponent={header}
      ListEmptyComponent={view === 'matched'
        ? <EmptyState icon="briefcase-outline" title="No jobs in your trade near you" body="When a customer near you posts one, you'll get an alert and it shows here." style={{ marginHorizontal: 0 }} />
        : view === 'mine'
          ? <EmptyState icon="briefcase-outline" title="You haven't posted a job" body="Describe what you need and pros nearby will send you quotes." style={{ marginHorizontal: 0 }} />
          : view === 'saved'
            ? <EmptyState icon="bookmark-outline" title="No saved jobs" body="Tap the bookmark on a job to keep it here." style={{ marginHorizontal: 0 }} />
            : filtered
              ? <EmptyState icon="search-outline" title="No jobs match" body="Try fewer filters, or save an alert and we'll tell you when one is posted." action={{ label: 'Clear filters', onPress: () => router.setParams({ q: '', trade: '', radius: '', min: '', max: '', posted: '' }) }} style={{ marginHorizontal: 0 }} />
              : <EmptyState icon="briefcase-outline" title="No open jobs yet" body="New jobs show here as customers post them." style={{ marginHorizontal: 0 }} />}
      renderItem={({ item }) => <JobCard job={item} mine={view === 'mine'} />}
      onEndReached={() => list.hasNextPage && !list.isFetchingNextPage && list.fetchNextPage()}
      onEndReachedThreshold={0.5}
      refreshing={list.isRefetching}
      onRefresh={list.refetch}
      ListFooterComponent={list.isFetchingNextPage ? <Loading /> : undefined}
    />
  );
}

/** A pro's quotes and where each one stands. */
export function MyQuotesFeed() {
  const list = useQuery({ queryKey: ['my-quotes'], queryFn: () => api<MyQuoteItem[]>('/quotes') });
  if (list.isPending) return <View style={{ gap: space.md, paddingHorizontal: space.lg }}>{[0, 1, 2].map((i) => <Skeleton key={i} h={96} r={20} />)}</View>;
  if (list.isError) return <ErrorState error={list.error} retry={list.refetch} />;
  return (
    <FlatList
      data={list.data}
      keyExtractor={(q) => q.id}
      contentContainerStyle={{ gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.xxl }}
      refreshing={list.isRefetching}
      onRefresh={list.refetch}
      ListEmptyComponent={<EmptyState icon="document-text-outline" title="You haven't sent a quote" body="Open a job in your trade and send your price. The customer compares quotes and hires one." style={{ marginHorizontal: 0 }} />}
      renderItem={({ item: q }) => (
        <Card onPress={() => router.push(q.bookingId ? `/bookings/${q.bookingId}` : `/jobs/${q.job.id}`)} label={`${q.job.title}, ${QUOTE_STATUS_LABEL[q.status]}`} style={{ gap: space.xs }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Badge label={q.job.trade} />
            <Badge label={QUOTE_STATUS_LABEL[q.status]} tone={q.status === 'ACCEPTED' ? 'success' : q.status === 'DECLINED' || q.status === 'WITHDRAWN' ? 'muted' : 'brand'} />
          </View>
          <T variant="strong" numberOfLines={2}>{q.job.title}</T>
          <T variant="small">{q.job.area.split(',')[0]} · your price <T variant="small" style={{ color: color.ink, fontWeight: '700' }}>{formatKobo(q.priceKobo)}</T> · start {q.startDate}</T>
        </Card>
      )}
    />
  );
}

/** Saved searches, each with a delete button. */
export function AlertsList() {
  const qc = useQueryClient();
  const alerts = useQuery({ queryKey: ['job-alerts'], queryFn: () => api<JobAlertItem[]>('/job-alerts') });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/job-alerts/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['job-alerts'] }),
  });
  return (
    <View style={{ gap: space.sm, marginBottom: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="notifications-outline" size={16} tint={color.brand} />
        <T variant="label">Job alerts</T>
      </View>
      {alerts.isPending ? <Skeleton h={48} r={14} /> : !alerts.data?.length ? (
        <T variant="small">No alerts yet. On Near you, filter the list and tap “Alert me”.</T>
      ) : alerts.data.map((a) => (
        <Card key={a.id} flat style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm }}>
          <T variant="small" style={{ flex: 1, color: color.ink }}>{a.label}</T>
          <Pressable onPress={() => remove.mutate(a.id)} accessibilityRole="button" accessibilityLabel={`Delete alert: ${a.label}`} hitSlop={10} style={{ padding: 6 }}>
            <Icon name="trash-outline" size={18} tint={color.muted} />
          </Pressable>
        </Card>
      ))}
      <T variant="label" style={{ marginTop: space.md }}>Saved jobs</T>
    </View>
  );
}
