import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { JobDetail, QuoteBody, QuoteItem } from '@xera/api';
import { Button, Card, Chip, ChipRow, ErrorState, Field, Loading, Notice, Screen, T, TopBar } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatKobo } from '@/lib/format';
import { space } from '@/theme';

/** Next 21 days as YYYY-MM-DD in Lagos time, with short labels. */
function upcomingDays() {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' });
  const label = new Intl.DateTimeFormat('en-NG', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short' });
  return Array.from({ length: 21 }, (_, i) => {
    const d = new Date(Date.now() + i * 86_400_000);
    return { value: fmt.format(d), label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : label.format(d) };
  });
}

/** Send or update a quote: price, start date, what's included. */
export default function QuoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me } = useAuth();
  const qc = useQueryClient();
  const job = useQuery({ queryKey: ['job', id, me?.id], queryFn: () => api<JobDetail>(`/jobs/${id}`) });
  const days = useMemo(() => upcomingDays(), []);
  const existing = job.data?.myQuote && job.data.myQuote.status !== 'WITHDRAWN' ? job.data.myQuote : null;
  const [price, setPrice] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  // Start from the quote already sent, until the pro changes a field.
  const p = price ?? (existing ? String(existing.priceKobo / 100) : '');
  const d = date ?? (existing && existing.startDate >= days[0].value ? existing.startDate : days[2].value);
  const n = note ?? existing?.note ?? '';

  const send = useMutation({
    mutationFn: (body: QuoteBody) => api<QuoteItem>(`/jobs/${id}/quotes`, { method: 'POST', body }),
    onSuccess: async () => { await Promise.all([qc.invalidateQueries({ queryKey: ['job', id] }), qc.invalidateQueries({ queryKey: ['my-quotes'] })]); router.back(); },
  });
  const fieldErrors = (send.error instanceof ApiError ? (send.error.details?.fieldErrors as Record<string, string> | undefined) : undefined) ?? {};

  if (job.isPending) return <Screen header={<TopBar back title="Send a quote" />}><Loading /></Screen>;
  if (job.isError) return <Screen header={<TopBar back title="Send a quote" />}><ErrorState error={job.error} retry={job.refetch} /></Screen>;
  const j = job.data;
  const ready = Number(p) >= 1000 && n.trim().length >= 10;
  return (
    <Screen keyboard header={<TopBar back title={existing ? 'Update quote' : 'Send a quote'} />} contentStyle={{ gap: space.lg }}
      footer={(
        <View style={{ gap: space.sm }}>
          {send.error && <Notice>{send.error instanceof ApiError ? send.error.message : 'Quote not sent. Try again.'}</Notice>}
          <Button label={existing ? 'Update quote' : 'Send quote'} size="lg" iconRight="send" loading={send.isPending} disabled={!ready}
            onPress={() => send.mutate({ priceNaira: Number(p), startDate: d, note: n.trim() })} />
          <T variant="caption" center>The customer compares quotes and hires one. You’ll get an alert either way.</T>
        </View>
      )}>
      <View style={{ paddingHorizontal: space.lg }}>
        <Card style={{ gap: 2 }}>
          <T variant="strong" numberOfLines={2}>{j.title}</T>
          <T variant="small">{j.area} · {j.budgetKobo != null ? `budget ${formatKobo(j.budgetKobo)}` : 'no budget given'}</T>
        </Card>
      </View>
      <View style={{ paddingHorizontal: space.lg }}>
        <Field label="Your price in naira" icon="wallet-outline" value={p} onChangeText={(v) => setPrice(v.replace(/\D/g, ''))} keyboardType="number-pad"
          placeholder="250,000" hint={p ? formatKobo(Number(p) * 100) : 'At least ₦1,000'} error={fieldErrors.priceNaira} />
      </View>
      <View style={{ gap: space.sm }}>
        <T variant="label" style={{ paddingHorizontal: space.lg }}>You can start on</T>
        <ChipRow>{days.map((x) => <Chip key={x.value} label={x.label} icon={x.value === d ? 'calendar' : undefined} selected={x.value === d} onPress={() => setDate(x.value)} />)}</ChipRow>
        {fieldErrors.startDate && <T variant="small" style={{ paddingHorizontal: space.lg }}>{fieldErrors.startDate}</T>}
      </View>
      <View style={{ paddingHorizontal: space.lg }}>
        <Field label="What’s included" value={n} onChangeText={setNote} maxLength={1000} multiline
          placeholder="Labour, materials, how many days, team size, anything the price doesn’t cover." hint="At least 10 characters" error={fieldErrors.note} />
      </View>
    </Screen>
  );
}
