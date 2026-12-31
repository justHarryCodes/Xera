import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { Lookups } from '@xera/api';
import { api } from '@/lib/api';
import { color, radius, space } from '@/theme';
import { Chip, Icon, Loading, T } from './ui';

export type LgaChoice = { stateId: number; lgaId: number; label: string };

export const useLookups = () => useQuery({ queryKey: ['lookups'], queryFn: () => api<Lookups>('/lookups'), staleTime: 60 * 60_000 });

/** State → LGA chooser in two short steps (law 2: one choice at a time). */
export function LgaSelect({ value, onChange, error }: { value: LgaChoice | null; onChange: (v: LgaChoice) => void; error?: string }) {
  const lookups = useLookups();
  const [editing, setEditing] = useState(false);
  const [stateId, setStateId] = useState<number | null>(null);
  const state = lookups.data?.states.find((s) => s.id === stateId);
  const chips = state ? state.lgas : (lookups.data?.states ?? []).filter((s) => s.lgas.length);

  if (!editing && value) {
    return (
      <Pressable onPress={() => { setStateId(value.stateId); setEditing(true); }} accessibilityRole="button" accessibilityLabel={`Area: ${value.label}. Change`} style={s.box}>
        <Icon name="location" size={18} tint={color.brand} />
        <T style={{ flex: 1 }} numberOfLines={1}>{value.label}</T>
        <T variant="small" style={{ color: color.brandDark, fontWeight: '700' }}>Change</T>
      </Pressable>
    );
  }
  return (
    <View style={[s.panel, !!error && { borderColor: color.danger }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T variant="label">{state ? `Area in ${state.name}` : 'Choose your state'}</T>
        {state && (
          <Pressable onPress={() => setStateId(null)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back to states">
            <T variant="small" style={{ color: color.brandDark, fontWeight: '700' }}>All states</T>
          </Pressable>
        )}
      </View>
      {lookups.isPending ? <Loading /> : (
        <ScrollView style={{ maxHeight: 200 }} nestedScrollEnabled>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {chips.map((c) => (
              <Chip key={c.id} label={c.name} selected={state ? value?.lgaId === c.id : stateId === c.id}
                onPress={() => {
                  if (!state) return setStateId(c.id);
                  onChange({ stateId: state.id, lgaId: c.id, label: `${c.name}, ${state.name}` });
                  setEditing(false);
                }} />
            ))}
          </View>
        </ScrollView>
      )}
      {error && <T variant="small" style={{ color: color.danger }}>{error}</T>}
    </View>
  );
}

const s = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52, borderWidth: 1, borderColor: color.lineStrong, borderRadius: radius.lg, paddingHorizontal: space.lg, backgroundColor: color.white },
  panel: { gap: space.md, padding: space.md, borderWidth: 1, borderColor: color.lineStrong, borderRadius: radius.lg, backgroundColor: color.white },
});
