import { View } from 'react-native';
import type { Lookups } from '@xera/api';
import { Chip, iconFor, T } from '@/components/ui';
import { color, space } from '@/theme';

/** Trades as chips, grouped under their parent trade. Used by role setup and Post a job. */
export function GroupedChips({ items, selected, onToggle, error }: { items: Lookups['trades']; selected: number[]; onToggle: (id: number) => void; error?: string }) {
  const parents = items.filter((x) => x.parentId == null);
  return (
    <View style={{ gap: space.md }}>
      {parents.map((p) => {
        const kids = items.filter((x) => x.parentId === p.id);
        if (!kids.length) return null;
        return (
          <View key={p.id} style={{ gap: space.sm }}>
            <T variant="eyebrow">{p.name}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {kids.map((k) => <Chip key={k.id} label={k.name} icon={iconFor(k.name)} selected={selected.includes(k.id)} onPress={() => onToggle(k.id)} />)}
            </View>
          </View>
        );
      })}
      {error && <T variant="small" style={{ color: color.danger }}>{error}</T>}
    </View>
  );
}
