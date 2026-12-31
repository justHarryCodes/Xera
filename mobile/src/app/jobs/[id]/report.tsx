import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import type { ReportBody, ReportReason } from '@xera/api';
import { Button, Chip, Field, Notice, Screen, T, TopBar } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { REPORT_REASON_LABEL } from '@/lib/jobs';
import { space } from '@/theme';

/** Report a job to Xera's admins. */
export default function ReportJob() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const send = useMutation({
    mutationFn: (body: ReportBody) => api(`/jobs/${id}/report`, { method: 'POST', body }),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['job', id] }); router.back(); },
  });
  return (
    <Screen keyboard header={<TopBar back title="Report this job" />} contentStyle={{ gap: space.lg, paddingHorizontal: space.lg }}
      footer={(
        <View style={{ gap: space.sm }}>
          {send.error && <Notice>{send.error instanceof ApiError ? send.error.message : 'Report not sent. Try again.'}</Notice>}
          <Button label="Send report" size="lg" disabled={!reason} loading={send.isPending} onPress={() => reason && send.mutate({ reason, note: note.trim() || undefined })} />
        </View>
      )}>
      <T muted>Our team reviews every report. The poster isn’t told who reported it.</T>
      <View style={{ gap: space.sm }}>
        <T variant="label">What’s wrong?</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {(Object.keys(REPORT_REASON_LABEL) as ReportReason[]).map((r) => <Chip key={r} label={REPORT_REASON_LABEL[r]} selected={reason === r} onPress={() => setReason(r)} />)}
        </View>
      </View>
      <Field label="Anything else? (optional)" value={note} onChangeText={setNote} maxLength={500} multiline placeholder="What made you report it" />
    </Screen>
  );
}
