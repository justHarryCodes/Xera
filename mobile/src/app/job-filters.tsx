import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useLookups } from '@/components/lga-select';
import { GroupedChips } from '@/components/trade-chips';
import { Button, Chip, Field, Loading, Screen, T, TopBar } from '@/components/ui';
import { useArea } from '@/lib/area';
import type { JobFilterParams } from '@/lib/jobs';
import { space } from '@/theme';

const RADII = ['10', '25', '50', '100'];
const POSTED: [string, string][] = [['1', 'Last 24 hours'], ['7', 'Last 7 days'], ['30', 'Last 30 days']];

/** Filters for the Jobs list: trade, distance, budget, how recent. Opens as a sheet over the tab. */
export default function JobFilters() {
  const params = useLocalSearchParams<JobFilterParams>();
  const lookups = useLookups();
  const { area } = useArea();
  const [trade, setTrade] = useState<number | null>(params.trade ? Number(params.trade) : null);
  const [radius, setRadius] = useState(params.radius ?? '');
  const [posted, setPosted] = useState(params.posted ?? '');
  const [min, setMin] = useState(params.min ?? '');
  const [max, setMax] = useState(params.max ?? '');

  const apply = (clear = false) => {
    const next: JobFilterParams = clear ? { q: params.q ?? '', trade: '', radius: '', min: '', max: '', posted: '' }
      : { q: params.q ?? '', trade: trade ? String(trade) : '', radius, min, max, posted };
    router.dismissTo({ pathname: '/jobs', params: next });
  };

  return (
    <Screen header={<TopBar back title="Filter jobs" />} contentStyle={{ gap: space.xl, paddingTop: space.sm }}
      footer={(
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}><Button label="Clear all" variant="ghost" onPress={() => apply(true)} /></View>
          <View style={{ flex: 2 }}><Button label="Show jobs" size="lg" onPress={() => apply()} /></View>
        </View>
      )}>
      <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
        <T variant="label">Distance{area ? ` from ${area.label}` : ''}</T>
        {area ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            <Chip label="Any" selected={!radius} onPress={() => setRadius('')} />
            {RADII.map((r) => <Chip key={r} label={`${r} km`} selected={radius === r} onPress={() => setRadius(r)} />)}
          </View>
        ) : <T variant="small">Set your area to filter by distance.</T>}
      </View>
      <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
        <T variant="label">Posted</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          <Chip label="Any time" selected={!posted} onPress={() => setPosted('')} />
          {POSTED.map(([v, l]) => <Chip key={v} label={l} selected={posted === v} onPress={() => setPosted(v)} />)}
        </View>
      </View>
      <View style={{ paddingHorizontal: space.lg, flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1 }}><Field label="Min budget (₦)" value={min} onChangeText={(v) => setMin(v.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="50,000" /></View>
        <View style={{ flex: 1 }}><Field label="Max budget (₦)" value={max} onChangeText={(v) => setMax(v.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="1,000,000" /></View>
      </View>
      <View style={{ paddingHorizontal: space.lg, gap: space.md }}>
        <T variant="label">Trade</T>
        {lookups.data ? <GroupedChips items={lookups.data.trades} selected={trade ? [trade] : []} onToggle={(id) => setTrade(id === trade ? null : id)} /> : <Loading />}
      </View>
    </Screen>
  );
}
