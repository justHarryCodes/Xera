import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Me, ProfileSummary } from '@xera/api';
import { Avatar, Icon, ListGroup, ListRow, Skeleton, T, type IconName } from '@/components/ui';
import { formatKobo } from '@/lib/format';
import { color, gradient, radius, space } from '@/theme';

/** The look to use: a pro who hasn't finished their profile still gets their role's look. */
export type ProfileKind = Exclude<ProfileSummary['kind'], 'incomplete'>;
export const kindOf = (s: ProfileSummary | undefined, role: string | null): ProfileKind =>
  s?.kind === 'incomplete' ? s.role : s?.kind ?? KIND_OF[role ?? ''] ?? 'client';
type Kind = ProfileKind;

/**
 * Each role gets its own look so the tab feels like theirs:
 * customers warm beige (home and projects), artisans mid blue (their trade and craft),
 * contractors deep blue (a company), vendors warm yellow (a shop).
 */
const LOOK: Record<Kind, { role: string; icon: IconName; colors: readonly [string, string]; dark: boolean; greeting: string }> = {
  client: { role: 'Customer', icon: 'home-outline', colors: gradient.warm, dark: false, greeting: 'Your projects, all in one place' },
  artisan: { role: 'Artisan', icon: 'hammer-outline', colors: gradient.brand, dark: true, greeting: 'Your trade, your customers' },
  contractor: { role: 'Contractor', icon: 'business-outline', colors: gradient.dark, dark: true, greeting: 'Your company on Xera' },
  vendor: { role: 'Vendor', icon: 'storefront-outline', colors: gradient.accent, dark: false, greeting: 'Your shop on Xera' },
};

export const KIND_OF: Record<string, Kind> = { CLIENT: 'client', ARTISAN: 'artisan', CONTRACTOR: 'contractor', VENDOR: 'vendor' };
const monthYear = (iso: string) => new Date(iso).toLocaleDateString('en-NG', { month: 'short', year: 'numeric' });
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* ── The coloured header card ── */

export function ProfileHero({ me, kind, summary, loading, web }: { me: Me; kind: Kind; summary?: ProfileSummary; loading: boolean; web: (p: string) => void }) {
  const look = LOOK[kind];
  const fg = look.dark ? color.onDark : color.ink;
  const soft = look.dark ? color.onDarkMuted : color.inkSoft;
  const tile = look.dark ? color.onDarkTrack : color.glass;
  const s = summary;
  const name = s?.kind === 'contractor' ? s.company : s?.kind === 'vendor' ? s.business : me.fullName ?? me.email;
  const logo = s?.kind === 'contractor' || s?.kind === 'vendor' ? s.logoUrl : null;

  return (
    <LinearGradient colors={look.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.hero}>
      <View style={st.roleRow}>
        <View style={[st.rolePill, { backgroundColor: tile }]}>
          <Icon name={look.icon} size={14} tint={fg} />
          <T variant="caption" style={{ color: fg, fontWeight: '700' }}>{look.role}</T>
        </View>
        {s && 'verified' in s && s.verified && (
          <View style={[st.rolePill, { backgroundColor: tile }]}>
            <Icon name="shield-checkmark" size={14} tint={look.dark ? color.onDark : color.success} />
            <T variant="caption" style={{ color: fg, fontWeight: '700' }}>{kind === 'contractor' ? 'Verified company' : kind === 'vendor' ? 'Verified seller' : 'Verified'}</T>
          </View>
        )}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        {/* Companies and shops show a square logo tile; people a round avatar. */}
        {kind === 'contractor' || kind === 'vendor'
          ? (logo ? <Avatar name={name} uri={logo} size={60} rounded="card" />
            : <View style={[st.logoTile, { backgroundColor: tile }]}><Icon name={look.icon} size={28} tint={fg} /></View>)
          : <View style={[st.ring, { borderColor: tile }]}><Avatar name={name} size={60} /></View>}
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="title" numberOfLines={1} style={{ color: fg }}>{name}</T>
          <T variant="small" numberOfLines={2} style={{ color: soft }}>{s ? subtitle(s) : look.greeting}</T>
        </View>
      </View>

      {s && <Facts s={s} fg={fg} soft={soft} tile={tile} />}

      {s?.kind === 'incomplete' ? (
        <Pressable onPress={() => web('/onboarding')} accessibilityRole="button"
          style={({ pressed }) => [st.finish, { backgroundColor: tile }, pressed && { opacity: 0.7 }]}>
          <Icon name="construct-outline" size={18} tint={fg} />
          <View style={{ flex: 1 }}>
            <T variant="strong" style={{ color: fg }}>{s.role === 'vendor' ? 'Finish your shop profile' : s.role === 'contractor' ? 'Finish your company profile' : 'Finish your profile'}</T>
            <T variant="caption" style={{ color: soft }}>Customers can’t find or book you until it’s done.</T>
          </View>
          <Icon name="chevron-forward" size={18} tint={fg} />
        </Pressable>
      ) : (
      <View style={st.stats}>
        {loading || !s
          ? [0, 1, 2].map((i) => <View key={i} style={[st.stat, { backgroundColor: tile }]}><Skeleton h={22} w={28} r={6} /><Skeleton h={10} w={56} r={4} /></View>)
          : stats(s, web).map((x) => (
            <Pressable key={x.label} onPress={x.go} disabled={!x.go} accessibilityRole={x.go ? 'button' : 'text'} accessibilityLabel={`${x.label}: ${x.value}`}
              style={({ pressed }) => [st.stat, { backgroundColor: tile }, pressed && { opacity: 0.7 }]}>
              <T variant="heading" style={{ color: fg }}>{String(x.value)}</T>
              <T variant="caption" center numberOfLines={2} style={{ color: soft }}>{x.label}</T>
            </Pressable>
          ))}
      </View>
      )}
    </LinearGradient>
  );
}

function subtitle(s: ProfileSummary) {
  const since = `on Xera since ${monthYear(s.since)}`;
  switch (s.kind) {
    case 'client': return `Customer ${since}`;
    case 'artisan': return [s.trade, s.years != null && `${plural(s.years, 'year')} experience`].filter(Boolean).join(' · ');
    case 'contractor': return [s.teamSize != null && `Team of ${s.teamSize}`, s.years != null && `${plural(s.years, 'year')} in business`, `works in ${plural(s.states, 'state')}`].filter(Boolean).join(' · ');
    case 'vendor': return `${s.type} · ${since}`;
    case 'incomplete': return `Joined ${monthYear(s.since)} · profile not finished`;
  }
}

/** The line of facts under the name: what each role is judged on. */
function Facts({ s, fg, soft, tile }: { s: ProfileSummary; fg: string; soft: string; tile: string }) {
  const chips: { icon: IconName; label: string; strong?: boolean }[] = [];
  if (s.kind === 'artisan') {
    chips.push(s.available ? { icon: 'radio-button-on', label: 'Taking work', strong: true } : { icon: 'pause-circle-outline', label: 'Not taking work' });
    chips.push(s.rating ? { icon: 'star', label: `${s.rating.avg.toFixed(1)} (${s.rating.count})` } : { icon: 'star-outline', label: 'No reviews yet' });
    if (s.rate) chips.push({ icon: 'wallet-outline', label: `From ${formatKobo(s.rate.kobo)} ${s.rate.per}`.trim() });
    chips.push({ icon: 'navigate-outline', label: `Travels ${s.radiusKm} km` });
  } else if (s.kind === 'contractor') {
    chips.push(s.rating ? { icon: 'star', label: `${s.rating.avg.toFixed(1)} (${s.rating.count})` } : { icon: 'star-outline', label: 'No reviews yet' });
    for (const t of s.trades) chips.push({ icon: 'construct-outline', label: t });
    chips.push({ icon: 'images-outline', label: plural(s.portfolio, 'project') + ' shown' });
  } else if (s.kind === 'vendor') {
    chips.push(s.delivers ? { icon: 'bicycle-outline', label: 'Delivers', strong: true } : { icon: 'walk-outline', label: 'Pick-up only' });
  } else {
    return null;
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
      {chips.map((c) => (
        <View key={c.label} style={[st.fact, { backgroundColor: tile }]}>
          <Icon name={c.icon} size={13} tint={c.icon === 'star' ? color.star : fg} />
          <T variant="caption" style={{ color: c.strong ? fg : soft, fontWeight: c.strong ? '700' : '500' }}>{c.label}</T>
        </View>
      ))}
    </View>
  );
}

/** Three numbers per role, each opening the list it counts. */
function stats(s: ProfileSummary, web: (p: string) => void): { label: string; value: number; go?: () => void }[] {
  const jobs = (view: string) => () => router.push({ pathname: '/jobs', params: { view } });
  const bookings = () => router.push('/bookings');
  switch (s.kind) {
    case 'client': return [
      { label: 'Open job posts', value: s.stats.jobs, go: jobs('mine') },
      { label: 'Active bookings', value: s.stats.active, go: bookings },
      { label: 'Jobs completed', value: s.stats.done, go: bookings },
    ];
    case 'artisan': return [
      { label: 'New requests', value: s.stats.requests, go: bookings },
      { label: 'Quotes waiting', value: s.stats.quotes, go: jobs('quotes') },
      { label: 'Jobs done', value: s.stats.done, go: bookings },
    ];
    case 'contractor': return [
      { label: 'Quotes waiting', value: s.stats.quotes, go: jobs('quotes') },
      { label: 'Active projects', value: s.stats.active, go: bookings },
      { label: 'Open job posts', value: s.stats.jobs, go: jobs('mine') },
    ];
    case 'incomplete': return [];
    case 'vendor': return [
      { label: 'Products listed', value: s.stats.products, go: () => web('/vendor/products') },
      { label: 'Stores', value: s.stats.stores },
      { label: 'Watching your prices', value: s.stats.watchers },
    ];
  }
}

/* ── Role shortcuts ── */

export function ProfileShortcuts({ me, kind, summary, web }: { me: Me; kind: Kind; summary?: ProfileSummary; web: (p: string) => void }) {
  const jobs = (view: string) => () => router.push({ pathname: '/jobs', params: { view } });
  const messages = <ListRow icon="chatbubbles-outline" label="Messages" badge={me.counts.messages} onPress={() => router.push('/messages')} />;
  const alerts = <ListRow icon="notifications-outline" label="Alerts" badge={me.counts.notifications} onPress={() => router.push('/alerts')} />;
  const id = summary && 'profileId' in summary ? summary.profileId : null;

  const groups: Record<Kind, [string, React.ReactNode]> = {
    client: ['Your projects', (
      <>
        <ListRow icon="add-circle-outline" label="Post a job" onPress={() => router.push('/post-job')} />
        <ListRow icon="briefcase-outline" label="My job posts" onPress={jobs('mine')} />
        <ListRow icon="calendar-outline" label="Bookings" onPress={() => router.push('/bookings')} />
        <ListRow icon="bookmark-outline" label="Saved jobs and alerts" onPress={jobs('saved')} />
        {messages}{alerts}
      </>
    )],
    artisan: ['Your work', (
      <>
        <ListRow icon="flash-outline" label="Jobs for you" onPress={jobs('matched')} />
        <ListRow icon="document-text-outline" label="My quotes" onPress={jobs('quotes')} />
        <ListRow icon="calendar-outline" label="Bookings" badge={me.counts.bookings} onPress={() => router.push('/bookings')} />
        {id && <ListRow icon="person-circle-outline" label="See my public profile" onPress={() => router.push(`/artisans/${id}`)} />}
        {messages}{alerts}
      </>
    )],
    contractor: ['Your company', (
      <>
        <ListRow icon="flash-outline" label="Jobs for you" onPress={jobs('matched')} />
        <ListRow icon="document-text-outline" label="My quotes" onPress={jobs('quotes')} />
        <ListRow icon="calendar-outline" label="Projects" badge={me.counts.bookings} onPress={() => router.push('/bookings')} />
        <ListRow icon="add-circle-outline" label="Post a job for a sub-contractor" onPress={() => router.push('/post-job')} />
        {id && <ListRow icon="business-outline" label="See my company page" value="On the web" onPress={() => web(`/contractors/${id}`)} />}
        {messages}{alerts}
      </>
    )],
    vendor: ['Your shop', (
      <>
        <ListRow icon="cube-outline" label="My products" value="On the web" onPress={() => web('/vendor/products')} />
        {id && <ListRow icon="storefront-outline" label="See my storefront" value="On the web" onPress={() => web(`/vendors/${id}`)} />}
        <ListRow icon="chatbubbles-outline" label="Customer messages" badge={me.counts.messages} onPress={() => router.push('/messages')} />
        {alerts}
      </>
    )],
  };
  const [title, rows] = groups[kind];
  return <ListGroup title={title}>{rows}</ListGroup>;
}

const st = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: space.lg, gap: space.md, overflow: 'hidden' },
  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  rolePill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space.sm, paddingVertical: 4, borderRadius: radius.pill },
  ring: { borderWidth: 3, borderRadius: radius.pill },
  logoTile: { width: 60, height: 60, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space.sm, paddingVertical: 4, borderRadius: radius.pill },
  stats: { flexDirection: 'row', gap: space.xs },
  finish: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 56, padding: space.md, borderRadius: radius.md },
  stat: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 64, paddingVertical: space.sm, paddingHorizontal: space.xs, borderRadius: radius.md },
});
