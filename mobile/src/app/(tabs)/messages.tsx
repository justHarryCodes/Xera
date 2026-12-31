import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import type { Conversation } from '@xera/api';
import { Avatar, EmptyState, ErrorState, Screen, SignInPrompt, Skeleton, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { shortTime } from '@/lib/format';
import { color, radius, space } from '@/theme';

export default function Messages() {
  const { me } = useAuth();
  const list = useQuery({ queryKey: ['conversations'], queryFn: () => api<Conversation[]>('/conversations'), enabled: !!me?.role, refetchInterval: 30_000 });
  return (
    <Screen scroll={false} header={<T variant="heading" style={{ paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.md }}>Messages</T>}>
      {!me ? <SignInPrompt icon="chatbubbles-outline" title="Chat with pros and stores" body="Sign in to agree the details of a job or an order in one place." />
        : list.isPending ? <View style={{ gap: space.md, paddingHorizontal: space.lg }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={64} r={16} />)}</View>
        : list.isError ? <ErrorState error={list.error} retry={list.refetch} /> : (
          <FlatList
            data={list.data}
            keyExtractor={(c) => c.id}
            contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.xs }}
            refreshing={list.isRefetching}
            onRefresh={list.refetch}
            ListEmptyComponent={<EmptyState icon="chatbubbles-outline" title="No messages yet" body="Tap Message on any profile or product to start a chat." style={{ marginHorizontal: 0 }} />}
            renderItem={({ item: c }) => (
              <Pressable onPress={() => router.push(`/messages/${c.id}`)} accessibilityRole="button" accessibilityLabel={`${c.otherName ?? 'Member'}${c.unread ? `, ${c.unread} unread` : ''}: ${c.lastBody}`}
                style={({ pressed }) => [s.row, c.unread > 0 && { backgroundColor: color.brandSoft }, pressed && { backgroundColor: color.sand }]}>
                <Avatar name={c.otherName ?? 'Member'} uri={c.otherAvatarUrl} size={50} />
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
                    <T variant="strong" numberOfLines={1} style={{ flex: 1, fontWeight: c.unread ? '800' : '700' }}>{c.otherName ?? 'Member'}</T>
                    <T variant="caption" style={c.unread ? { color: color.brandDark, fontWeight: '700' } : undefined}>{shortTime(c.lastMessageAt)}</T>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    <T numberOfLines={1} variant="small" style={[{ flex: 1 }, c.unread ? { color: color.ink, fontWeight: '600' } : null]}>
                      {c.lastSenderId === me.id ? 'You: ' : ''}{c.lastBody || 'Say hello 👋'}
                    </T>
                    {c.unread > 0 && <View style={s.count}><T variant="caption" style={{ color: color.white, fontWeight: '800' }}>{c.unread}</T></View>}
                  </View>
                </View>
              </Pressable>
            )}
          />
        )}
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md, padding: space.md, alignItems: 'center', borderRadius: radius.lg },
  count: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: color.brand, alignItems: 'center', justifyContent: 'center' },
});
