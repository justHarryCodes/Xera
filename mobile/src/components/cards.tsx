import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState, type ReactElement, type ReactNode } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { ArtisanCard, ContractorCard, ProductCard } from '@xera/api';
import { API_URL } from '@/lib/api';
import { formatKobo, initials, rateLabel, UNIT_PER } from '@/lib/format';
import { color, font, gradient, radius, shadow, space } from '@/theme';
import { Badge, Icon, PagerDots, PricePill, Rating, T, type IconName } from './ui';

/**
 * Listing cards, built from the UI kit. Two shapes for each listing:
 * - Tile: vertical, for horizontal shelves on Home.
 * - Row: horizontal, for search results (photo left, details right).
 */

const km = (d: number | null) => (d == null ? null : d < 1 ? '<1 km' : `${Math.round(d)} km`);
const years = (y: number | null) => (y ? `${y} year${y === 1 ? '' : 's'} of experience` : null);

/** Photo, or a warm gradient with initials (people) or an icon (things). */
function Media({ uri, name, icon, style, children }: { uri: string | null; name: string; icon?: IconName; style: object; children?: ReactNode }) {
  return (
    <View style={[style, { overflow: 'hidden', backgroundColor: color.brandSoft }]}>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessibilityIgnoresInvertColors /> : (
        <LinearGradient colors={gradient.warm} style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          {icon ? <Icon name={icon} size={34} tint={color.brand} /> : <T style={{ fontSize: 30, fontWeight: '800', color: color.brand }}>{initials(name)}</T>}
        </LinearGradient>
      )}
      {children}
    </View>
  );
}

function Press({ onPress, label, style, children }: { onPress: () => void; label: string; style: object; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [style, pressed && { transform: [{ scale: 0.985 }], opacity: 0.95 }]}>
      {children}
    </Pressable>
  );
}

const openArtisan = (id: string) => router.push(`/artisans/${id}`);
// No contractor screen in the app yet: open the web profile in an in-app browser.
const openContractor = (id: string) => void WebBrowser.openBrowserAsync(`${API_URL}/contractors/${id}`);
const openProduct = (id: string) => router.push(`/products/${id}`);

/* ── Tiles (shelves) ── */

export function ArtisanTile({ a }: { a: ArtisanCard }) {
  return (
    <Press onPress={() => openArtisan(a.id)} label={`${a.fullName}, ${a.trade}`} style={s.squareTile}>
      <Media uri={a.coverUrl ?? a.avatarUrl} name={a.fullName} style={s.squareMedia}>
        <View style={s.tileRating}><Rating avg={a.ratingAvg} count={a.ratingCount} onPhoto /></View>
        {a.verified && <View style={s.verified}><Icon name="checkmark-circle" size={18} tint={color.success} label="Verified" /></View>}
      </Media>
      <View style={[s.tileBody, { padding: space.sm }]}>
        <T numberOfLines={1} style={[s.name, { color: color.brandDark }]}>{a.fullName}</T>
        <T variant="small" numberOfLines={1}>{a.trade}{km(a.distanceKm) ? ` · ${km(a.distanceKm)}` : ''}</T>
        <T variant="strong" style={{ marginTop: 2 }}>{rateLabel(a.rateType, a.rateKobo)}</T>
      </View>
    </Press>
  );
}

export function ContractorTile({ c }: { c: ContractorCard }) {
  return (
    <Press onPress={() => openContractor(c.id)} label={c.companyName} style={s.squareTile}>
      <Media uri={c.coverUrl ?? c.logoUrl} name={c.companyName} style={s.squareMedia}>
        <View style={s.tileRating}><Rating avg={c.ratingAvg} count={c.ratingCount} onPhoto /></View>
      </Media>
      <View style={[s.tileBody, { padding: space.sm }]}>
        <T numberOfLines={1} style={[s.name, { color: color.brandDark }]}>{c.companyName}</T>
        <T variant="small" numberOfLines={1}>{c.services.slice(0, 2).join(', ') || 'Contractor'}</T>
        <T variant="caption" numberOfLines={1}>{c.states.slice(0, 2).join(', ')}</T>
      </View>
    </Press>
  );
}

export function ProductTile({ p }: { p: ProductCard }) {
  return (
    <Press onPress={() => openProduct(p.productId)} label={`${p.name}, ${formatKobo(p.priceKobo)} per ${UNIT_PER[p.unit]}`} style={s.squareTile}>
      <Media uri={p.imageUrl} name={p.name} icon="cube-outline" style={s.squareMedia}>
        <View style={s.distance}><T variant="caption" style={{ color: color.ink, fontWeight: '700' }}>{km(p.distanceKm)}</T></View>
      </Media>
      <View style={[s.tileBody, { padding: space.sm }]}>
        <T style={s.price}>{formatKobo(p.priceKobo)}<T variant="caption"> /{UNIT_PER[p.unit]}</T></T>
        <T numberOfLines={2} variant="small" style={{ color: color.ink, fontWeight: '600', minHeight: 32 }}>{p.name}</T>
        <T variant="caption" numberOfLines={1}>{p.vendorName}</T>
      </View>
    </Press>
  );
}

/* ── Rows (search results) ── */

function Row({ onPress, label, media, children, action, square }: { onPress: () => void; label: string; media: ReactNode; children: ReactNode; action?: ReactNode; square?: boolean }) {
  return (
    <Press onPress={onPress} label={label} style={square ? [s.row, s.squareRow] : [s.row, shadow.card]}>
      {media}
      <View style={{ flex: 1, gap: 3, paddingVertical: 2 }}>{children}</View>
      {action}
    </Press>
  );
}

const Kind = ({ icon, label }: { icon: IconName; label: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
    <Icon name={icon} size={13} tint={color.muted} />
    <T variant="caption" numberOfLines={1} style={{ flexShrink: 1 }}>{label}</T>
  </View>
);

export function ArtisanRow({ a, onCompare }: { a: ArtisanCard; onCompare?: () => void }) {
  return (
    <Row square onPress={() => openArtisan(a.id)} label={`${a.fullName}, ${a.trade}, ${rateLabel(a.rateType, a.rateKobo)}`}
      media={<Media uri={a.avatarUrl ?? a.coverUrl} name={a.fullName} style={[s.rowMedia, { borderRadius: 0 }]}><View style={s.rowRating}><Rating avg={a.ratingAvg} count={a.ratingCount} onPhoto /></View></Media>}
      action={onCompare && <Pressable onPress={onCompare} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Compare ${a.fullName}`} style={s.plus}><Icon name="add" size={18} tint={color.ink} /></Pressable>}>
      <Kind icon="construct-outline" label={a.trade} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <T variant="title" numberOfLines={1} style={{ flexShrink: 1 }}>{a.fullName}</T>
        {a.verified && <Icon name="checkmark-circle" size={16} tint={color.success} label="Verified" />}
      </View>
      <T variant="caption" numberOfLines={1}>{[years(a.yearsExperience), km(a.distanceKm)].filter(Boolean).join(' · ') || a.area}</T>
      <View style={{ marginTop: 4 }}><PricePill>{rateLabel(a.rateType, a.rateKobo)}</PricePill></View>
    </Row>
  );
}

export function ContractorRow({ c }: { c: ContractorCard }) {
  return (
    <Row square onPress={() => openContractor(c.id)} label={c.companyName}
      media={<Media uri={c.logoUrl ?? c.coverUrl} name={c.companyName} style={[s.rowMedia, { borderRadius: 0 }]}><View style={s.rowRating}><Rating avg={c.ratingAvg} count={c.ratingCount} onPhoto /></View></Media>}>
      <Kind icon="business-outline" label={c.services.slice(0, 2).join(', ') || 'Contractor'} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <T variant="title" numberOfLines={1} style={{ flexShrink: 1 }}>{c.companyName}</T>
        {c.verified && <Icon name="checkmark-circle" size={16} tint={color.success} label="Verified" />}
      </View>
      <T variant="caption" numberOfLines={1}>{[years(c.yearsExperience), c.states.slice(0, 2).join(', ')].filter(Boolean).join(' · ')}</T>
    </Row>
  );
}

export function ProductRow({ p }: { p: ProductCard }) {
  return (
    <Row square onPress={() => openProduct(p.productId)} label={`${p.name}, ${formatKobo(p.priceKobo)} per ${UNIT_PER[p.unit]}`}
      media={<Media uri={p.imageUrl} name={p.name} icon="cube-outline" style={[s.rowMedia, { borderRadius: 0 }]} />}>
      <Kind icon="pricetag-outline" label={p.category} />
      <T variant="strong" numberOfLines={2}>{p.name}</T>
      <T variant="caption" numberOfLines={1}>{p.vendorName} · {km(p.distanceKm)}{p.otherStores ? ` · +${p.otherStores} stores` : ''}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 4 }}>
        <PricePill>{`${formatKobo(p.priceKobo)} /${UNIT_PER[p.unit]}`}</PricePill>
        {p.offersDelivery && <Badge label="Delivers" tone="success" icon="car-outline" />}
      </View>
    </Row>
  );
}

/* ── Layout helpers ── */

/** Horizontal, swipeable row of tiles. */
export function Shelf<I>({ data, render, keyOf, gap = space.xs }: { data: I[]; render: (item: I) => ReactElement; keyOf: (item: I) => string; gap?: number }) {
  return (
    <FlatList horizontal data={data} keyExtractor={keyOf} renderItem={({ item }) => render(item)} showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: space.lg, paddingVertical: space.sm, gap }} />
  );
}

export type Promo = { key: string; tag: string; title: string; body: string; cta: string; icon: IconName; onPress: () => void };

/** Paging banner carousel on Home: warm gradient, short pitch, one action. */
export function PromoCarousel({ items }: { items: Promo[] }) {
  const { width } = useWindowDimensions();
  const w = Math.min(width, 520) - space.lg * 2;
  const [index, setIndex] = useState(0);
  return (
    <View style={{ gap: space.md }}>
      <ScrollView horizontal pagingEnabled={false} snapToInterval={w + space.md} decelerationRate="fast" showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: space.lg, gap: space.md }}
        onScroll={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / (w + space.md)))} scrollEventThrottle={32}>
        {items.map((p) => (
          <Pressable key={p.key} onPress={p.onPress} accessibilityRole="button" accessibilityLabel={`${p.title}. ${p.cta}`} style={{ width: w }}>
            <LinearGradient colors={gradient.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.promo, shadow.raised]}>
              <View style={s.promoRing} />
              <View style={[s.promoRing, { width: 120, height: 120, right: 40, top: -50 }]} />
              <View style={{ flex: 1, gap: 6, zIndex: 1 }}>
                <View style={s.promoTag}><T variant="caption" style={{ color: color.brandDark, fontWeight: '800' }}>{p.tag}</T></View>
                <T style={s.promoTitle} numberOfLines={2}>{p.title}</T>
                <T variant="small" style={{ color: 'rgba(255,255,255,0.92)' }} numberOfLines={2}>{p.body}</T>
                <View style={s.promoCta}><T variant="strong" style={{ color: color.brandDark, fontSize: font.small + 1 }}>{p.cta}</T></View>
              </View>
              <View style={s.promoArt}><Icon name={p.icon} size={56} tint={color.white} /></View>
            </LinearGradient>
          </Pressable>
        ))}
      </ScrollView>
      {items.length > 1 && <PagerDots count={items.length} index={Math.min(index, items.length - 1)} />}
    </View>
  );
}

const TILE_W = 168;
const s = StyleSheet.create({
  // Listing cards (people, products, stores): square edges, flat, packed tight (see DESIGN.md).
  squareTile: { width: TILE_W, backgroundColor: color.white, borderWidth: 1, borderColor: color.line },
  squareMedia: { height: TILE_W * 0.78 },
  squareRow: { borderRadius: 0, marginHorizontal: space.sm },
  tileBody: { paddingHorizontal: 4, paddingTop: space.sm, paddingBottom: 2, gap: 2 },
  tileRating: { position: 'absolute', top: 6, left: 6 },
  name: { fontSize: font.body, fontWeight: '700' },
  price: { fontSize: font.title, fontWeight: '800', color: color.ink },
  verified: { position: 'absolute', top: 6, right: 6, backgroundColor: color.white, borderRadius: 12, padding: 1 },
  distance: { position: 'absolute', bottom: 6, left: 6, backgroundColor: 'rgba(255,255,255,0.92)', paddingHorizontal: 6, paddingVertical: 2 },
  row: { flexDirection: 'row', gap: space.md, padding: space.sm + 2, borderRadius: radius.xl, backgroundColor: color.white, borderWidth: 1, borderColor: color.line, marginHorizontal: space.lg, alignItems: 'center' },
  rowMedia: { width: 96, height: 104, borderRadius: radius.lg },
  rowRating: { position: 'absolute', left: 6, bottom: 6 },
  plus: { alignSelf: 'flex-end', width: 34, height: 34, borderRadius: 17, backgroundColor: color.sand, alignItems: 'center', justifyContent: 'center' },
  promo: { minHeight: 168, borderRadius: radius.xxl, padding: space.lg + 2, flexDirection: 'row', overflow: 'hidden' },
  promoRing: { position: 'absolute', width: 200, height: 200, borderRadius: 100, borderWidth: 18, borderColor: 'rgba(255,255,255,0.12)', right: -60, bottom: -70 },
  promoTag: { alignSelf: 'flex-start', backgroundColor: color.white, paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.pill },
  promoTitle: { color: color.white, fontSize: font.heading, lineHeight: 26, fontWeight: '800', letterSpacing: -0.3 },
  promoCta: { alignSelf: 'flex-start', marginTop: 6, backgroundColor: color.white, paddingHorizontal: space.lg, paddingVertical: 9, borderRadius: radius.pill },
  promoArt: { width: 92, height: 92, borderRadius: 46, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', alignSelf: 'center', zIndex: 1 },
});
