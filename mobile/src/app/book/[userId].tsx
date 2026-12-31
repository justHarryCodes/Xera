import { useMutation, useQuery } from '@tanstack/react-query';
import type React from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { BookingDetail, BookingProvider, CreateBookingBody } from '@xera/api';
import { LgaSelect, useLookups, type LgaChoice } from '@/components/lga-select';
import { Avatar, Button, Card, Chip, ChipRow, ErrorState, Field, Loading, Notice, Screen, SignInPrompt, T, TopBar } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useArea } from '@/lib/area';
import { useAuth } from '@/lib/auth';
import { color, space } from '@/theme';


/** Next 14 days as YYYY-MM-DD in Lagos time, with short labels. */
function upcomingDays() {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' });
  const label = new Intl.DateTimeFormat('en-NG', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short' });
  return Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() + i * 86_400_000);
    return { value: fmt.format(d), label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : label.format(d) };
  });
}

/** Book an artisan or contractor: what, when, where, budget. */
export default function BookScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { me } = useAuth();
  const { area } = useArea();
  const provider = useQuery({ queryKey: ['provider', userId], queryFn: () => api<BookingProvider>(`/providers/${userId}`) });
  const lookups = useLookups();
  const days = useMemo(() => upcomingDays(), []);

  // Start from the area the user already picked, when it's an LGA.
  const initialLga = useMemo<LgaChoice | null>(() => {
    if (area?.kind !== 'lga' || !lookups.data) return null;
    const s = lookups.data.states.find((x) => x.lgas.some((l) => l.id === area.lga));
    return s ? { stateId: s.id, lgaId: area.lga, label: area.label } : null;
  }, [area, lookups.data]);

  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [date, setDate] = useState(days[1].value);
  const [lga, setLga] = useState<LgaChoice | null>(null);
  const [address, setAddress] = useState('');
  const [budget, setBudget] = useState('');
  const where = lga ?? initialLga;

  const submit = useMutation({
    mutationFn: (body: CreateBookingBody) => api<BookingDetail>('/bookings', { method: 'POST', body }),
    onSuccess: (b) => router.replace(`/bookings/${b.id}`),
  });

  const shell = (body: React.ReactNode) => <Screen header={<TopBar back title="Book" />}>{body}</Screen>;
  if (!me) return shell(<SignInPrompt icon="calendar-outline" title="Sign in to book" body="Your booking request goes straight to the pro, and you can chat with them about it." />);
  if (provider.isPending) return shell(<Loading />);
  if (provider.isError) return shell(<ErrorState error={provider.error} retry={provider.refetch} />);
  const p = provider.data;
  const ready = title.trim().length >= 4 && details.trim().length >= 10 && !!where;

  const first = p.name.split(' ')[0];
  return (
    <Screen keyboard header={<TopBar back title={`Book ${first}`} />} contentStyle={{ gap: space.lg }}
      footer={(
        <View style={{ gap: space.sm }}>
          {submit.error && <Notice>{submit.error instanceof ApiError ? submit.error.message : 'Booking not sent. Try again.'}</Notice>}
          <Button label="Send booking request" size="lg" iconRight="send" loading={submit.isPending} disabled={!ready}
            onPress={() => where && submit.mutate({
              providerId: p.id, title: title.trim(), details: details.trim(), preferredDate: date, stateId: where.stateId, lgaId: where.lgaId,
              address: address.trim() || undefined, budgetNaira: budget ? Number(budget) : undefined,
            })} />
          <T variant="caption" center>{first} will accept or decline. You&apos;ll get an alert either way.</T>
        </View>
      )}>
      <View style={{ paddingHorizontal: space.lg }}>
        <Card style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
          <Avatar name={p.name} uri={p.avatarUrl} size={48} />
          <View style={{ flex: 1 }}><T variant="title">{p.name}</T><T variant="small" style={{ color: color.brandDark, fontWeight: '600' }}>{p.subtitle}</T></View>
        </Card>
      </View>

      <View style={{ paddingHorizontal: space.lg, gap: space.lg }}>
        <Field label="What's the job?" icon="construct-outline" value={title} onChangeText={setTitle} maxLength={80} placeholder="e.g. Tile kitchen floor"
          hint={`${title.trim().length}/80 · at least 4 characters`} />
        <Field label="Details" value={details} onChangeText={setDetails} maxLength={2000} multiline placeholder="Size, materials, anything they should know"
          hint="At least 10 characters" />
      </View>

      <View style={{ gap: space.sm }}>
        <T variant="label" style={{ paddingHorizontal: space.lg }}>When?</T>
        <ChipRow>{days.map((d) => <Chip key={d.value} label={d.label} icon={d.value === date ? 'calendar' : undefined} selected={d.value === date} onPress={() => setDate(d.value)} />)}</ChipRow>
      </View>

      <View style={{ paddingHorizontal: space.lg, gap: space.lg }}>
        <View style={{ gap: 6 }}>
          <T variant="label">Where?</T>
          <LgaSelect value={where} onChange={setLga} />
        </View>
        <Field label="Street or landmark (optional)" icon="map-outline" value={address} onChangeText={setAddress} maxLength={200} placeholder="e.g. Off Adeniran Ogunsanya" />
        <Field label="Budget in naira (optional)" icon="wallet-outline" value={budget} onChangeText={(v) => setBudget(v.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="150,000"
          hint="Commas and ₦ are fine; we keep just the number." />
      </View>
    </Screen>
  );
}
