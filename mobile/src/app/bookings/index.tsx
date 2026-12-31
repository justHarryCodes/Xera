import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, View } from 'react-native';
import type { BookingItem, BookingSide } from '@xera/api';
import { Badge, Card, EmptyState, ErrorState, Icon, Screen, Segmented, SignInPrompt, Skeleton, T, TopBar, type IconName } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatKobo } from '@/lib/format';
import { color, space } from '@/theme';

const STATUS: Record<string, { tone: 'brand' | 'success' | 'muted' | 'danger'; icon: IconName }> = {
  REQUESTED: { tone: 'brand', icon: 'time-outline' },
  ACCEPTED: { tone: 'brand', icon: 'checkmark-outline' },
  COMPLETED: { tone: 'success', icon: 'checkmark-done-outline' },
  DECLINED: { tone: 'danger', icon: 'close-outline' },
  CANCELLED: { tone: 'muted', icon: 'close-outline' },
};
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });

export default function Bookings() {
  const { me } = useAuth();
  const pro = me?.role === 'ARTISAN' || me?.role === 'CONTRACTOR';
  const [side, setSide] = useState<BookingSide>(pro ? 'provider' : 'client');
  const list = useQuery({ queryKey: ['bookings', side], queryFn: () => api<BookingItem[]>('/bookings', { query: { side } }), enabled: !!me?.role });

  return (
    <Screen scroll={false}
      header={(
        // Opened from Profile now that Jobs has the tab slot.
        <View>
          <TopBar back title="Bookings" />
          {pro && <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md }}><Segmented value={side} onChange={setSide} options={[{ key: 'provider', label: 'Requests to me' }, { key: 'client', label: 'Booked by me' }]} /></View>}
        </View>
      )}>
      {!me ? <SignInPrompt icon="calendar-outline" title="Your bookings live here" body="Sign in to book pros and track every job from request to review." />
        : list.isPending ? <View style={{ gap: space.md, paddingHorizontal: space.lg }}>{[0, 1, 2].map((i) => <Skeleton key={i} h={96} r={20} />)}</View>
        : list.isError ? <ErrorState error={list.error} retry={list.refetch} /> : (
          <FlatList
            data={list.data}
            keyExtractor={(b) => b.id}
            contentContainerStyle={{ gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.xxl }}
            refreshing={list.isRefetching}
            onRefresh={list.refetch}
            ListEmptyComponent={side === 'client'
              ? <EmptyState icon="calendar-outline" title="No bookings yet" body="Find an artisan near you and send a job request." action={{ label: 'Find artisans', onPress: () => router.push({ pathname: '/discover', params: { tab: 'artisans' } }) }} style={{ marginHorizontal: 0 }} />
              : <EmptyState icon="briefcase-outline" title="No requests yet" body="When clients near you book you, their requests show up here." style={{ marginHorizontal: 0 }} />}
            renderItem={({ item: b }) => {
              const st = STATUS[b.status] ?? STATUS.CANCELLED!;
              return (
                <Card onPress={() => router.push(`/bookings/${b.id}`)} label={`${b.title}, ${b.status.toLowerCase()}, with ${b.otherName}`} style={{ gap: space.sm }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.md }}>
                    <T variant="strong" numberOfLines={2} style={{ flex: 1 }}>{b.title}</T>
                    <Badge label={b.status.charAt(0) + b.status.slice(1).toLowerCase()} tone={st.tone} icon={st.icon} />
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Icon name="person-outline" size={14} tint={color.muted} />
                    <T variant="small" numberOfLines={1} style={{ flex: 1 }}>{side === 'client' ? 'With' : 'From'} {b.otherName}{b.area ? ` · ${b.area}` : ''}</T>
                  </View>
                  {(b.preferredDate || b.budgetKobo != null) && (
                    <View style={{ flexDirection: 'row', gap: space.lg }}>
                      {b.preferredDate && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="calendar-outline" size={14} tint={color.muted} /><T variant="small">{shortDate(b.preferredDate)}</T></View>}
                      {b.budgetKobo != null && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="wallet-outline" size={14} tint={color.muted} /><T variant="small">Budget {formatKobo(b.budgetKobo)}</T></View>}
                    </View>
                  )}
                </Card>
              );
            }}
          />
        )}
    </Screen>
  );
}
