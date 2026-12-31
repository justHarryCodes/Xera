import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import type { BookingAction, BookingActionBody, BookingDetail, ReviewBody } from '@xera/api';
import { Avatar, Badge, Button, Card, Divider, ErrorState, Field, Icon, Loading, Notice, Screen, T, TopBar, type IconName } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { formatKobo } from '@/lib/format';
import { color, space } from '@/theme';

const ACTION_LABEL: Record<BookingAction, string> = { accept: 'Accept', decline: 'Decline', cancel: 'Cancel booking', complete: 'Mark as done' };
const TONE: Record<string, 'brand' | 'success' | 'muted'> = { REQUESTED: 'brand', ACCEPTED: 'brand', COMPLETED: 'success' };

function Fact({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md }}>
      <Icon name={icon} size={18} tint={color.brand} />
      <T muted style={{ width: 64 }}>{label}</T><T style={{ fontWeight: '600', flex: 1, textAlign: 'right' }}>{value}</T>
    </View>
  );
}

/** Requested → Accepted → Done as one connected line (laws 9, 16). */
function Progress({ status }: { status: string }) {
  if (status === 'DECLINED' || status === 'CANCELLED') return null;
  const steps = ['Requested', 'Accepted', 'Done'];
  const at = status === 'COMPLETED' ? 2 : status === 'ACCEPTED' ? 1 : 0;
  return (
    <View accessibilityLabel={`Progress: ${steps[at]}`}>
      {/* the connecting line sits behind three equal columns, from the first dot to the last */}
      <View style={{ position: 'absolute', top: 12, left: '16.66%', right: '16.66%', height: 3, borderRadius: 2, backgroundColor: color.brandTint }} />
      <View style={{ position: 'absolute', top: 12, left: '16.66%', width: `${(at / 2) * 66.67}%`, height: 3, borderRadius: 2, backgroundColor: color.brand }} />
      <View style={{ flexDirection: 'row' }}>
        {steps.map((label, i) => (
          <View key={label} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: i <= at ? color.brand : color.brandTint }}>
              {i <= at ? <Icon name="checkmark" size={14} tint={color.white} /> : <T variant="caption" style={{ color: color.brandDark, fontWeight: '800' }}>{i + 1}</T>}
            </View>
            <T variant="caption" style={i <= at ? { color: color.ink, fontWeight: '700' } : undefined}>{label}</T>
          </View>
        ))}
      </View>
    </View>
  );
}

/** One booking: status, details, the actions this side can take, and the review once it's done. */
export default function BookingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['booking', id], queryFn: () => api<BookingDetail>(`/bookings/${id}`) });
  const [asking, setAsking] = useState<BookingAction | null>(null); // decline/cancel ask for a reason first
  const [reason, setReason] = useState('');
  const [stars, setStars] = useState(0);
  const [review, setReview] = useState('');

  const refresh = (b: BookingDetail) => {
    qc.setQueryData(['booking', id], b);
    void qc.invalidateQueries({ queryKey: ['bookings'] });
    void qc.invalidateQueries({ queryKey: ['me'] });
  };
  const act = useMutation({
    mutationFn: (body: BookingActionBody) => api<BookingDetail>(`/bookings/${id}`, { method: 'POST', body }),
    onSuccess: (b) => { setAsking(null); setReason(''); refresh(b); },
  });
  const rate = useMutation({
    mutationFn: (body: ReviewBody) => api<BookingDetail>(`/bookings/${id}/review`, { method: 'POST', body }),
    onSuccess: refresh,
  });

  if (q.isPending) return <Screen header={<TopBar back title="Booking" />}><Loading /></Screen>;
  if (q.isError) return <Screen header={<TopBar back title="Booking" />}><ErrorState error={q.error} retry={q.refetch} /></Screen>;
  const b = q.data;
  const other = b.side === 'client' ? b.provider : { ...b.client, subtitle: 'Client' };
  const err = act.error ?? rate.error;

  return (
    <Screen keyboard header={<TopBar back title="Booking" />} contentStyle={{ paddingHorizontal: space.lg, gap: space.lg }}>
        <View style={{ gap: space.sm }}>
          <Badge label={b.statusLabel} tone={b.status === 'DECLINED' ? 'danger' : TONE[b.status] ?? 'muted'} />
          <T variant="heading">{b.title}</T>
        </View>
        <Progress status={b.status} />
        {other && (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Avatar name={other.name} uri={other.avatarUrl} size={44} />
            <View style={{ flex: 1 }}><T variant="strong">{other.name}</T><T variant="small">{other.subtitle}</T></View>
            {b.conversationId && <Button label="Message" icon="chatbubble-outline" variant="soft" size="sm" onPress={() => router.push(`/messages/${b.conversationId}`)} />}
          </Card>
        )}
        <Card style={{ paddingVertical: space.xs }}>
          <Fact icon="calendar-outline" label="When" value={b.preferredDate ? new Date(b.preferredDate).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) : '—'} />
          <Divider />
          <Fact icon="location-outline" label="Where" value={[b.address, b.area].filter(Boolean).join(', ')} />
          <Divider />
          <Fact icon="wallet-outline" label="Budget" value={b.budgetKobo != null ? formatKobo(b.budgetKobo) : 'Not given'} />
        </Card>
        <View style={{ gap: space.xs }}>
          <T variant="title">Details</T>
          <T style={{ lineHeight: 22 }}>{b.details}</T>
        </View>
        {b.reason && <Notice tone="info">Reason: {b.reason}</Notice>}

        {err && <Notice>{err instanceof ApiError ? err.message : 'Something went wrong.'}</Notice>}

        {asking ? (
          <View style={{ gap: space.sm }}>
            <Field label={`${asking === 'decline' ? 'Why are you declining?' : 'Why are you cancelling?'} (optional)`} value={reason} onChangeText={setReason} maxLength={300} multiline />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button label={ACTION_LABEL[asking]} variant="danger" style={{ flex: 1 }} loading={act.isPending} onPress={() => act.mutate({ action: asking, reason: reason.trim() || undefined })} />
              <Button label="Back" variant="outline" style={{ flex: 1 }} onPress={() => setAsking(null)} />
            </View>
          </View>
        ) : b.actions.length > 0 && (
          <View style={{ gap: space.sm }}>
            {b.actions.map((a) => (
              <Button key={a} label={ACTION_LABEL[a]} size="lg" variant={a === 'accept' || a === 'complete' ? 'primary' : 'outline'} loading={act.isPending && act.variables?.action === a}
                onPress={() => (a === 'decline' || a === 'cancel' ? setAsking(a) : act.mutate({ action: a }))} />
            ))}
          </View>
        )}

        {b.canReview && (
          <Card style={{ gap: space.md, backgroundColor: color.brandSoft, borderColor: color.brandTint }}>
            <T variant="title">How did it go?</T>
            <T variant="small">Your review helps neighbours pick the right pro.</T>
            <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: space.sm }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} onPress={() => setStars(n)} accessibilityRole="radio" accessibilityState={{ checked: stars === n }} accessibilityLabel={`${n} star${n === 1 ? '' : 's'}`} hitSlop={6}>
                  <Icon name={n <= stars ? 'star' : 'star-outline'} size={34} tint={n <= stars ? color.star : color.faint} />
                </Pressable>
              ))}
            </View>
            <Field value={review} onChangeText={setReview} maxLength={1500} multiline placeholder="Tell others about the work (optional)" accessibilityLabel="Review" />
            <Button label="Post review" disabled={!stars} loading={rate.isPending} onPress={() => rate.mutate({ rating: stars as ReviewBody['rating'], body: review.trim() || undefined })} />
          </Card>
        )}
        {b.review && (
          <Card style={{ gap: space.xs }}>
            <T variant="eyebrow">{b.side === 'client' ? 'Your review' : 'Their review'}</T>
            <View style={{ flexDirection: 'row', gap: 2 }} accessibilityLabel={`${b.review.rating} of 5 stars`}>
              {[1, 2, 3, 4, 5].map((n) => <Icon key={n} name={n <= b.review!.rating ? 'star' : 'star-outline'} size={18} tint={n <= b.review!.rating ? color.star : color.faint} />)}
            </View>
            {b.review.body && <T>{b.review.body}</T>}
            {b.review.reply && <T variant="small">Reply: {b.review.reply}</T>}
          </Card>
        )}
    </Screen>
  );
}
