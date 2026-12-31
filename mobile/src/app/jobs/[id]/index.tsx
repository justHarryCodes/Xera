import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import type React from 'react';
import { Alert, Pressable, ScrollView, Share, View } from 'react-native';
import type { JobDetail, JobPosted, QuoteActionBody, QuoteActionResult, QuoteForPoster, StartConversationData } from '@xera/api';
import { JobCard } from '@/components/jobs';
import { Avatar, Badge, Button, Card, ErrorState, Icon, IconButton, Loading, Notice, Screen, T, TopBar, type IconName } from '@/components/ui';
import { api, API_URL, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatKobo, shortTime } from '@/lib/format';
import { MATERIALS_LABEL, PENDING, QUOTE_STATUS_LABEL, quotesLabel, START_LABEL } from '@/lib/jobs';
import { color, radius, space } from '@/theme';

const monthYear = (iso: string) => new Date(iso).toLocaleDateString('en-NG', { month: 'short', year: 'numeric' });

function Fact({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: '45%' }}><Icon name={icon} size={16} tint={color.brand} /><T style={{ flexShrink: 1 }}>{children}</T></View>;
}

/** One job. Visitors see the job but not who posted it, and sign in to quote or reply. */
export default function JobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me } = useAuth();
  const qc = useQueryClient();
  const key = ['job', id, me?.id];
  const job = useQuery({ queryKey: key, queryFn: () => api<JobDetail>(`/jobs/${id}`) });
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['job', id] }), qc.invalidateQueries({ queryKey: ['jobs'] }), qc.invalidateQueries({ queryKey: ['my-quotes'] })]);

  const reply = useMutation({
    mutationFn: (userId: string) => api<StartConversationData>('/conversations', { method: 'POST', body: { userId } }),
    onSuccess: (c) => router.push(`/messages/${c.id}`),
  });
  const save = useMutation({ mutationFn: (on: boolean) => api(`/jobs/${id}/save`, { method: on ? 'PUT' : 'DELETE' }), onSuccess: refresh });
  const close = useMutation({ mutationFn: () => api(`/jobs/${id}/close`, { method: 'POST' }), onSuccess: refresh });
  const repost = useMutation({
    mutationFn: () => api<JobPosted>(`/jobs/${id}/repost`, { method: 'POST' }),
    onSuccess: (j) => { void refresh(); router.replace(`/jobs/${j.id}`); },
  });
  const act = useMutation({
    mutationFn: (v: { quoteId: string } & QuoteActionBody) => api<QuoteActionResult>(`/quotes/${v.quoteId}`, { method: 'POST', body: { action: v.action } }),
    onSuccess: (r) => { void refresh(); if (r.bookingId) router.push(`/bookings/${r.bookingId}`); },
  });
  const failed = [reply, save, close, repost, act].find((m) => m.error)?.error;

  if (job.isPending) return <Screen header={<TopBar back title="Job" />}><Loading /></Screen>;
  if (job.isError) return <Screen header={<TopBar back title="Job" />}><ErrorState error={job.error} retry={job.refetch} /></Screen>;
  const j = job.data;
  const open = j.status === 'OPEN';
  const share = () => void Share.share({ message: `${j.title} — job on Xera: ${API_URL}/jobs/${j.id}`, url: `${API_URL}/jobs/${j.id}` });
  const statusText = { OPEN: 'Open', CLOSED: 'Closed', HIRED: 'Hired', REMOVED: 'Taken down' }[j.status];

  const footer = j.mine || !open ? undefined : !me ? (
    <Button label="Sign in to quote or reply" size="lg" icon="chatbubble-outline" onPress={() => router.push('/sign-in')} />
  ) : j.canQuote && (!j.myQuote || [...PENDING, 'WITHDRAWN'].includes(j.myQuote.status)) ? (
    <Button label={j.myQuote && j.myQuote.status !== 'WITHDRAWN' ? 'Update my quote' : 'Send a quote'} size="lg" icon="document-text-outline" onPress={() => router.push(`/jobs/${j.id}/quote`)} />
  ) : j.posterId ? (
    <Button label={`Message ${j.poster?.split(' ')[0] ?? 'them'}`} size="lg" variant="outline" icon="chatbubble-outline" loading={reply.isPending} onPress={() => reply.mutate(j.posterId!)} />
  ) : undefined;

  return (
    <Screen
      header={(
        <TopBar back title="Job" right={(
          <View style={{ flexDirection: 'row', gap: space.xs }}>
            {j.status !== 'REMOVED' && <IconButton icon="share-outline" label="Share job" onPress={share} />}
            <IconButton icon={j.saved ? 'bookmark' : 'bookmark-outline'} label={j.saved ? 'Saved. Tap to remove' : 'Save job'}
              onPress={() => (me ? save.mutate(!j.saved) : router.push('/sign-in'))} />
          </View>
        )} />
      )}
      footer={footer}
      contentStyle={{ gap: space.lg }}>
      <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Badge label={j.trade} />
          <T variant="caption" style={{ color: open ? color.success : color.muted, fontWeight: '700' }}>{statusText} · posted {shortTime(j.createdAt)}</T>
        </View>
        <T variant="display">{j.title}</T>
        {open && <T variant="caption">Closes {new Date(j.expiresAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</T>}
      </View>
      {failed && <View style={{ paddingHorizontal: space.lg }}><Notice>{failed instanceof ApiError ? failed.message : 'That didn’t work. Try again.'}</Notice></View>}

      {j.photoUrls.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.xs, paddingHorizontal: space.lg }} accessibilityLabel="Photos of the site">
          {j.photoUrls.map((u, i) => (
            <Image key={u} source={u} style={{ width: 200, height: 200, borderRadius: radius.sm, backgroundColor: color.sand }} contentFit="cover"
              accessibilityLabel={`Site photo ${i + 1} of ${j.photoUrls.length}`} transition={150} />
          ))}
        </ScrollView>
      )}

      <View style={{ paddingHorizontal: space.lg, gap: space.md }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: space.sm }}>
          <Fact icon="location-outline">{j.area}</Fact>
          <Fact icon="wallet-outline">{j.budgetKobo != null ? `Budget ${formatKobo(j.budgetKobo)}` : 'No budget given'}</Fact>
          <Fact icon="time-outline">Start: {START_LABEL[j.start]}</Fact>
          <Fact icon="cube-outline">{MATERIALS_LABEL[j.materials]}</Fact>
          {j.siteVisit && <Fact icon="eye-outline">Site visit before quoting</Fact>}
          <Fact icon="document-text-outline">{quotesLabel(j.quoteCount)}</Fact>
        </View>
        <T style={{ lineHeight: 22 }}>{j.details}</T>
      </View>

      <View style={{ paddingHorizontal: space.lg }}>
        <Card style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Avatar name={j.poster ?? 'Customer'} uri={j.posterAvatarUrl} size={40} />
            <View style={{ flex: 1 }}>
              <T variant="caption">Posted by</T>
              <T variant="strong">{j.mine ? 'You' : j.poster ?? `A customer in ${j.area.split(',')[0]}`}</T>
            </View>
            {j.mine && open && <T variant="caption">{j.notified ?? 0} pros alerted</T>}
          </View>
          {j.stats && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: 4 }} accessibilityLabel="About the poster">
              {j.stats.memberSince && <T variant="small">On Xera since {monthYear(j.stats.memberSince)}</T>}
              {j.stats.emailVerified && <T variant="small" style={{ color: color.success, fontWeight: '600' }}>✓ Email verified</T>}
              <T variant="small">{j.stats.jobsPosted} job{j.stats.jobsPosted === 1 ? '' : 's'} posted</T>
              <T variant="small">{j.stats.hires} hire{j.stats.hires === 1 ? '' : 's'}</T>
            </View>
          )}
        </Card>
      </View>

      {j.mine && (
        <View style={{ paddingHorizontal: space.lg, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {open && <Button label="Edit" size="sm" variant="outline" icon="create-outline" onPress={() => router.push({ pathname: '/post-job', params: { edit: j.id } })} />}
          {open && <Button label="Close job" size="sm" variant="ghost" loading={close.isPending}
            onPress={() => Alert.alert('Close this job?', 'Pros still waiting on a quote will be told. You can repost it later.', [{ text: 'Keep open', style: 'cancel' }, { text: 'Close job', style: 'destructive', onPress: () => close.mutate() }])} />}
          {!open && j.status !== 'REMOVED' && <Button label="Repost" size="sm" icon="refresh" loading={repost.isPending} onPress={() => repost.mutate()} />}
        </View>
      )}

      {j.myQuote && <MyQuote job={j} onWithdraw={() => act.mutate({ quoteId: j.myQuote!.id, action: 'withdraw' })} />}
      {j.quotes && <Quotes quotes={j.quotes} open={open} busy={act.isPending} onAct={(quoteId, action) => act.mutate({ quoteId, action })} />}

      {me && !j.mine && j.status !== 'REMOVED' && (
        <Pressable onPress={() => router.push(`/jobs/${j.id}/report`)} disabled={j.reported} accessibilityRole="button"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.lg, minHeight: 44, alignSelf: 'flex-start' }}>
          <Icon name="flag-outline" size={14} tint={color.muted} />
          <T variant="small">{j.reported ? 'Reported. Thanks, we’ll review it.' : 'Report this job'}</T>
        </Pressable>
      )}

      {j.similar.length > 0 && (
        <View style={{ paddingHorizontal: space.lg, gap: space.md, paddingBottom: space.lg }}>
          <T variant="title">Similar jobs nearby</T>
          {j.similar.map((s) => <JobCard key={s.id} job={s} />)}
        </View>
      )}
    </Screen>
  );
}

function MyQuote({ job, onWithdraw }: { job: JobDetail; onWithdraw: () => void }) {
  const q = job.myQuote!;
  if (q.status === 'WITHDRAWN') return null;
  return (
    <View style={{ paddingHorizontal: space.lg }}>
      <Card style={{ gap: space.sm, borderColor: q.status === 'ACCEPTED' ? color.success : color.line }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T variant="strong">Your quote</T>
          <Badge label={QUOTE_STATUS_LABEL[q.status]} tone={q.status === 'ACCEPTED' ? 'success' : q.status === 'DECLINED' ? 'muted' : 'brand'} />
        </View>
        <T variant="title">{formatKobo(q.priceKobo)}</T>
        <T variant="small">Can start {q.startDate}</T>
        <T variant="small" style={{ color: color.inkSoft }}>{q.note}</T>
        {q.status === 'ACCEPTED' && q.bookingId && <Button label="Open the booking" size="sm" onPress={() => router.push(`/bookings/${q.bookingId}`)} />}
        {PENDING.includes(q.status) && job.status === 'OPEN' && (
          <Pressable onPress={() => Alert.alert('Withdraw your quote?', 'The customer won’t see it any more. You can send a new one while the job is open.', [{ text: 'Keep it', style: 'cancel' }, { text: 'Withdraw', style: 'destructive', onPress: onWithdraw }])}
            accessibilityRole="button" style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
            <T variant="small" style={{ color: color.danger, fontWeight: '600' }}>Withdraw my quote</T>
          </Pressable>
        )}
      </Card>
    </View>
  );
}

/** The poster compares quotes: shortlisted first, then cheapest. Hiring asks once more because it books the pro. */
function Quotes({ quotes, open, busy, onAct }: { quotes: QuoteForPoster[]; open: boolean; busy: boolean; onAct: (id: string, a: QuoteActionBody['action']) => void }) {
  return (
    <View style={{ paddingHorizontal: space.lg, gap: space.md }}>
      <T variant="title">Quotes ({quotes.length})</T>
      {quotes.length === 0 && <T variant="small">No quotes yet. Pros who do this work near you have been alerted.</T>}
      {quotes.map((q) => {
        const pending = PENDING.includes(q.status);
        return (
          <Card key={q.id} style={{ gap: space.sm, opacity: q.status === 'DECLINED' ? 0.6 : 1, borderColor: q.status === 'ACCEPTED' ? color.success : q.status === 'SHORTLISTED' ? color.brand : color.line }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Pressable onPress={() => q.pro.profile?.kind === 'artisan' && router.push(`/artisans/${q.pro.profile.id}`)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, flex: 1 }}>
                <Avatar name={q.pro.name} uri={q.pro.avatarUrl} size={40} />
                <View style={{ flex: 1 }}>
                  <T variant="strong" numberOfLines={1}>{q.pro.name}{q.pro.verified ? ' ✓' : ''}</T>
                  <T variant="small" numberOfLines={1}>{[q.pro.subtitle, q.pro.years != null && `${q.pro.years} yrs`, q.pro.rating != null && q.pro.reviews > 0 && `★ ${q.pro.rating.toFixed(1)} (${q.pro.reviews})`].filter(Boolean).join(' · ')}</T>
                </View>
              </Pressable>
              <View style={{ alignItems: 'flex-end' }}>
                <T variant="title">{formatKobo(q.priceKobo)}</T>
                <T variant="caption">from {q.startDate}</T>
              </View>
            </View>
            <T variant="small" style={{ color: color.inkSoft }}>{q.note}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm }}>
              <T variant="caption" style={{ flex: 1 }}>{QUOTE_STATUS_LABEL[q.status === 'VIEWED' ? 'SENT' : q.status]}</T>
              {q.status === 'ACCEPTED' && q.bookingId && <Button label="Open booking" size="sm" onPress={() => router.push(`/bookings/${q.bookingId}`)} />}
              {pending && open && (
                <>
                  {q.status !== 'SHORTLISTED' && <Button label="Shortlist" size="sm" variant="ghost" disabled={busy} onPress={() => onAct(q.id, 'shortlist')} />}
                  <Button label="Decline" size="sm" variant="ghost" disabled={busy} onPress={() => onAct(q.id, 'decline')} />
                  <Button label="Hire" size="sm" disabled={busy}
                    onPress={() => Alert.alert(`Hire ${q.pro.name}?`, `For ${formatKobo(q.priceKobo)}. This books them, closes the job and tells the other pros.`, [{ text: 'Not yet', style: 'cancel' }, { text: 'Yes, hire', onPress: () => onAct(q.id, 'accept') }])} />
                </>
              )}
            </View>
          </Card>
        );
      })}
    </View>
  );
}
