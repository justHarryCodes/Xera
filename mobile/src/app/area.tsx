import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useLookups } from '@/components/lga-select';
import { Button, ErrorState, Icon, Loading, Notice, Screen, SearchBar, T, TopBar } from '@/components/ui';
import { useArea } from '@/lib/area';
import { color, radius, space } from '@/theme';

/** Fastest first: use the phone's location (law 13). Or pick a state, then an area. */
export default function AreaPicker() {
  const { setArea, locateMe, permission, openSettings } = useArea();
  const lookups = useLookups();
  const [stateId, setStateId] = useState<number | null>(null);
  const [filter, setFilter] = useState('');
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<{ message: string; blocked: boolean } | null>(null);

  const state = lookups.data?.states.find((s) => s.id === stateId);
  const rows = useMemo(() => {
    const list = state ? state.lgas : lookups.data?.states ?? [];
    const f = filter.trim().toLowerCase();
    return f ? list.filter((x) => x.name.toLowerCase().includes(f)) : list;
  }, [state, lookups.data, filter]);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Screen scroll={false} edges={['top', 'bottom']}
      header={(
        <View style={{ paddingHorizontal: space.lg, gap: space.md, paddingBottom: space.md }}>
          <TopBar back={state ? () => { setStateId(null); setFilter(''); } : close} title={state ? state.name : 'Your area'} />
          {error?.blocked || permission === 'blocked' ? (
            <>
              <Notice>{error?.message ?? 'Location is turned off for Xera. Turn it on in Settings, or pick your area below.'}</Notice>
              <Button label="Open Settings" icon="settings-outline" variant="outline" onPress={openSettings} />
            </>
          ) : (
            <>
              <Button label="Use my current location" icon="navigate" size="lg" loading={locating} onPress={async () => {
                setLocating(true);
                const r = await locateMe();
                setLocating(false);
                if (r.ok) close();
                else setError({ message: r.message, blocked: r.reason === 'blocked' });
              }} />
              {error && <Notice tone="info">{error.message}</Notice>}
            </>
          )}
          <T variant="eyebrow" style={{ marginTop: space.sm }}>{state ? `Areas in ${state.name}` : 'Or choose a state'}</T>
          <SearchBar value={filter} onChangeText={setFilter} placeholder={state ? 'Search areas' : 'Search states'} />
        </View>
      )}>
      {lookups.isPending ? <Loading /> : lookups.isError ? <ErrorState error={lookups.error} retry={lookups.refetch} /> : (
        <FlatList
          data={rows}
          keyExtractor={(x) => String(x.id)}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.xs }}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" accessibilityLabel={item.name}
              style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: space.lg, borderRadius: radius.lg, backgroundColor: color.white, borderWidth: 1, borderColor: color.line }, pressed && { backgroundColor: color.brandSoft }]}
              onPress={() => {
                if (!state) { setStateId(item.id); setFilter(''); return; }
                setArea({ kind: 'lga', lga: item.id, label: `${item.name}, ${state.name}` });
                close();
              }}>
              <T style={{ flex: 1 }}>{item.name}</T>
              <Icon name="chevron-forward" size={18} tint={color.faint} />
            </Pressable>
          )}
        />
      )}
    </Screen>
  );
}
