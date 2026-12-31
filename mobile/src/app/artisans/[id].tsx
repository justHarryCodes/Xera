import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import type { ArtisanDetail } from '@xera/api';
import { Avatar, Badge, Button, Card, Chip, ErrorState, Icon, Loading, Notice, Screen, T, TopBar, type IconName } from '@/components/ui';
import { api } from '@/lib/api';
import { useArea } from '@/lib/area';
import { useAuth } from '@/lib/auth';
import { useStartChat } from '@/lib/chat';
import { rateLabel } from '@/lib/format';
import { color, gradient, radius, space } from '@/theme';

function Stat({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  return (
    <View style={s.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Icon name={icon} size={18} tint={color.brand} />
      <T variant="strong">{value}</T>
      <T variant="caption">{label}</T>
    </View>
  );
}

/** Artisan profile: who, the key numbers in one row, skills, then Book (primary) and Message, pinned at the bottom. */
export default function ArtisanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { query } = useArea();
  const { me } = useAuth();
  const chat = useStartChat();
  const q = useQuery({ queryKey: ['artisan', id, query], queryFn: () => api<ArtisanDetail>(`/artisans/${id}`, { query }) });
  if (q.isPending) return <Screen header={<TopBar back />}><Loading /></Screen>;
  if (q.isError) return <Screen header={<TopBar back />}><ErrorState error={q.error} retry={q.refetch} /></Screen>;
  const a = q.data;
  const mine = me?.id === a.userId;
  const book = () => router.push(me ? `/book/${a.userId}` : '/sign-in');

  return (
    <Screen header={<TopBar back title={a.trade} />} contentStyle={{ gap: space.lg, paddingHorizontal: space.lg }}
      footer={!mine && (
        <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
          <Button label="Message" icon="chatbubble-outline" variant="outline" size="lg" onPress={() => chat.start(a.userId)} loading={chat.pending} style={{ flex: 1 }} />
          <Button label="Book now" icon="calendar-outline" size="lg" onPress={book} style={{ flex: 1.4 }} />
        </View>
      )}>
      <Card padded={false} style={{ overflow: 'hidden' }}>
        <LinearGradient colors={gradient.warm} style={{ height: 76 }} />
        <View style={{ alignItems: 'center', marginTop: -44, paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.xs }}>
          <View style={s.avatarRing}><Avatar name={a.fullName} uri={a.avatarUrl} size={84} /></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <T variant="heading" center>{a.fullName}</T>
            {a.verified && <Icon name="checkmark-circle" size={20} tint={color.success} label="Verified" />}
          </View>
          <T style={{ color: color.brandDark, fontWeight: '700' }}>{a.trade}</T>
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.xs }}>
            <Badge label={a.available ? 'Taking jobs' : 'Busy right now'} tone={a.available ? 'success' : 'muted'} icon={a.available ? 'ellipse' : 'pause'} />
            {a.area && <Badge label={a.area} tone="muted" icon="location-outline" />}
          </View>
        </View>
        <View style={s.stats}>
          <Stat icon="star" value={a.ratingCount ? `${a.ratingAvg?.toFixed(1)}` : 'New'} label={a.ratingCount ? `${a.ratingCount} review${a.ratingCount === 1 ? '' : 's'}` : 'No reviews'} />
          <Stat icon="briefcase-outline" value={String(a.completedJobs)} label="Jobs done" />
          <Stat icon="ribbon-outline" value={a.yearsExperience != null ? `${a.yearsExperience} yrs` : '—'} label="Experience" />
          <Stat icon="navigate-outline" value={a.distanceKm != null ? `${a.distanceKm} km` : `${a.serviceRadiusKm} km`} label={a.distanceKm != null ? 'From you' : 'Travels'} />
        </View>
      </Card>

      <Card style={[s.rate]}>
        <View style={{ flex: 1 }}>
          <T variant="caption">Starting rate</T>
          <T variant="display">{rateLabel(a.rateType, a.rateKobo)}</T>
        </View>
        <Icon name="cash-outline" size={30} tint={color.brand} />
      </Card>

      {a.bio && (
        <View style={{ gap: space.sm }}>
          <T variant="title">About</T>
          <T style={{ lineHeight: 22 }}>{a.bio}</T>
        </View>
      )}
      <View style={{ gap: space.sm }}>
        <T variant="title">Skills</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {[a.trade, ...a.skills.filter((x) => x !== a.trade)].map((x) => <Chip key={x} label={x} tone="warm" />)}
        </View>
      </View>
      <T variant="caption">Works within {a.serviceRadiusKm} km of {a.area ?? 'their base'}.</T>
      {chat.error && <Notice>{chat.error.message}</Notice>}
    </Screen>
  );
}

const s = StyleSheet.create({
  avatarRing: { padding: 4, borderRadius: 50, backgroundColor: color.white },
  stats: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line, paddingVertical: space.md },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  rate: { flexDirection: 'row', alignItems: 'center', backgroundColor: color.brandSoft, borderColor: color.brandTint, borderRadius: radius.xl },
});
