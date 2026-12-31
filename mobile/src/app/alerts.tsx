import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import type { NotificationItem } from '@xera/api';
import { EmptyState, ErrorState, Icon, Screen, SignInPrompt, Skeleton, T, TopBar, type IconName } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { shortTime } from '@/lib/format';
import { color, radius, space } from '@/theme';

const ICON: Record<NotificationItem['kind'], IconName> = {
  MESSAGE: 'chatbubble-outline', BOOKING: 'calendar-outline', REVIEW: 'star-outline', OPPORTUNITY: 'sparkles-outline', QUOTE: 'document-text-outline', PRICE_DROP: 'trending-down-outline', CHEAPER_NEARBY: 'pricetag-outline',
};

/** Web paths in notifications → app screens (anything else stays on this list). */
function screenFor(href: string): Href | null {
  const m = href.match(/^\/(messages|products|artisans|bookings)\/([\w-]+)/);
  if (m) return `/${m[1]}/${m[2]}` as Href;
  if (href.startsWith('/bookings')) return '/bookings';
  return null;
}

export default function Alerts() {
  const { me } = useAuth();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['notifications'], queryFn: () => api<NotificationItem[]>('/notifications'), enabled: !!me?.role });
  const read = useMutation({
    mutationFn: (id: string) => api(`/notifications/${id}/read`, { method: 'POST' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['notifications'] });
      void qc.invalidateQueries({ queryKey: ['me'] });
    },
  });
  return (
    <Screen scroll={false} header={<TopBar back title="Alerts" />}>
      {!me ? <SignInPrompt icon="notifications-outline" title="Never miss a job or a price drop" body="Sign in to get alerts for bookings, messages, new jobs and cheaper materials near you." />
        : list.isPending ? <View style={{ gap: space.md, paddingHorizontal: space.lg }}>{[0, 1, 2].map((i) => <Skeleton key={i} h={72} r={16} />)}</View>
        : list.isError ? <ErrorState error={list.error} retry={list.refetch} /> : (
          <FlatList
            data={list.data}
            keyExtractor={(n) => n.id}
            contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.xs }}
            refreshing={list.isRefetching}
            onRefresh={list.refetch}
            ListEmptyComponent={<EmptyState icon="checkmark-done-outline" title="You're all caught up" body="New bookings, messages and price drops will show up here." style={{ marginHorizontal: 0 }} />}
            renderItem={({ item: n }) => (
              <Pressable accessibilityRole="button" accessibilityLabel={`${n.readAt ? '' : 'New. '}${n.title}`}
                onPress={() => {
                  if (!n.readAt) read.mutate(n.id);
                  const to = screenFor(n.href);
                  if (to) router.push(to);
                }}
                style={({ pressed }) => [s.row, !n.readAt && { backgroundColor: color.brandSoft }, pressed && { opacity: 0.8 }]}>
                <View style={s.icon}><Icon name={ICON[n.kind] ?? 'notifications-outline'} size={18} tint={color.brandDark} /></View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T variant="strong" style={{ fontWeight: n.readAt ? '600' : '800' }}>{n.title}</T>
                  {n.body && <T variant="small" numberOfLines={2}>{n.body}</T>}
                  <T variant="caption">{shortTime(n.createdAt)}</T>
                </View>
                {!n.readAt && <View style={s.dot} />}
              </Pressable>
            )}
          />
        )}
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md, padding: space.md, borderRadius: radius.lg, alignItems: 'flex-start' },
  icon: { width: 38, height: 38, borderRadius: 19, backgroundColor: color.white, borderWidth: 1, borderColor: color.brandTint, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: color.brand, marginTop: 6 },
});
