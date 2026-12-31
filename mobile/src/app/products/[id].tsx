import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, View } from 'react-native';
import type { ProductDetail } from '@xera/api';
import { Badge, Button, Card, Divider, ErrorState, Icon, Loading, Notice, Screen, Section, T, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { useArea } from '@/lib/area';
import { useAuth } from '@/lib/auth';
import { useStartChat } from '@/lib/chat';
import { formatKobo, UNIT_PER } from '@/lib/format';
import { color, space } from '@/theme';

/** A product, every store that sells it, and how its price compares with similar items. */
export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { query } = useArea();
  const { me } = useAuth();
  const chat = useStartChat();
  const q = useQuery({ queryKey: ['product', id, query], queryFn: () => api<ProductDetail>(`/products/${id}`, { query }) });
  if (q.isPending) return <Screen header={<TopBar back />}><Loading /></Screen>;
  if (q.isError) return <Screen header={<TopBar back />}><ErrorState error={q.error} retry={q.refetch} /></Screen>;
  const p = q.data;
  const per = UNIT_PER[p.unit];
  const inStock = p.stores.filter((s) => s.inStock);
  const best = inStock.length ? Math.min(...inStock.map((s) => s.priceKobo)) : p.priceKobo;
  const cheapest = p.offers[0]?.priceKobo;

  return (
    <Screen header={<TopBar back title={p.category} />} contentStyle={{ gap: space.lg }}
      footer={me?.id !== p.vendor.userId && (
        <Button label="Message seller" icon="chatbubble-outline" size="lg" loading={chat.pending} onPress={() => chat.start(p.vendor.userId)} />
      )}>
        <View style={{ marginHorizontal: space.lg, aspectRatio: 4 / 3, overflow: 'hidden', backgroundColor: color.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
          {p.imageUrls[0] ? <Image source={{ uri: p.imageUrls[0] }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <Icon name="cube-outline" size={56} tint={color.brand} />}
        </View>
        <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
          <T variant="eyebrow">{p.category}{p.brand ? ` · ${p.brand}` : ''}</T>
          <T variant="heading">{p.name}</T>
          <T variant="display">{formatKobo(best)}<T muted> per {per}</T></T>
          <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
            <T variant="small">Sold by {p.vendor.name}</T>
            {p.vendor.verified && <Badge label="Verified" tone="success" />}
          </View>
          {chat.error && <Notice>{chat.error.message}</Notice>}
          {p.description && <T style={{ marginTop: space.sm }}>{p.description}</T>}
        </View>

        <Section title="Where to buy" style={{ gap: space.sm }}>
        <View style={{ gap: space.xs, marginHorizontal: space.sm }}>
        {p.stores.map((s) => (
          <Card key={s.storeId} flat style={{ gap: space.sm, borderRadius: 0 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '700' }}>{s.storeName}</T>
                <T variant="small" numberOfLines={2}>{s.address}</T>
              </View>
              <T variant="title">{formatKobo(s.priceKobo)}</T>
            </View>
            <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
              <Badge label={s.inStock ? 'In stock' : 'Out of stock'} tone={s.inStock ? 'success' : 'muted'} />
              {s.distanceKm != null && <Badge label={`${s.distanceKm < 1 ? '<1' : s.distanceKm.toFixed(s.distanceKm < 10 ? 1 : 0)} km`} tone="muted" />}
              {s.offersDelivery && <Badge label="Delivers" />}
            </View>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              {s.phone && <Button label="Call" icon="call-outline" variant="soft" size="sm" style={{ flex: 1 }} onPress={() => void Linking.openURL(`tel:${s.phone}`)} />}
              <Button label="Directions" icon="navigate-outline" variant="outline" size="sm" style={{ flex: 1 }} onPress={() => void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`)} />
            </View>
          </Card>
        ))}
        </View>
        </Section>

        <Section title="Compare prices">
        {p.offers.length > 1 ? (
          <Card padded={false} flat style={{ marginHorizontal: space.sm, overflow: 'hidden', borderRadius: 0 }}>
            {p.offers.map((o, i) => (
              <View key={o.id}>
                <Pressable disabled={o.id === p.id} onPress={() => router.push(`/products/${o.id}`)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, minHeight: 56, backgroundColor: o.id === p.id ? color.brandSoft : undefined }}>
                  <T style={{ width: 20, textAlign: 'center', fontWeight: '800', color: i === 0 ? color.success : color.faint }}>{i + 1}</T>
                  <View style={{ flex: 1 }}>
                    <T numberOfLines={1} style={{ fontWeight: '600' }}>{o.name}{o.id === p.id ? '  · this item' : ''}</T>
                    <T variant="caption" numberOfLines={1}>{o.vendorName}{o.distanceKm != null ? ` · ${Math.round(o.distanceKm)} km` : ''}{o.delivers ? ' · Delivers' : ''}</T>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <T style={{ fontWeight: '800' }}>{formatKobo(o.priceKobo)}</T>
                    <T variant="caption" style={i === 0 ? { color: color.success, fontWeight: '700' } : undefined}>{i === 0 ? 'Cheapest' : `+${formatKobo(o.priceKobo - (cheapest ?? o.priceKobo))}`}</T>
                  </View>
                </Pressable>
                {i < p.offers.length - 1 && <Divider />}
              </View>
            ))}
          </Card>
        ) : (
          <T muted style={{ paddingHorizontal: space.lg }}>No other seller has similar items in stock nearby yet.</T>
        )}
        </Section>
    </Screen>
  );
}
