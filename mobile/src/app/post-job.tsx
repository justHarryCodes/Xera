import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import type React from 'react';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import type { CreateJobBody, JobDetail, JobMaterials, JobPosted, JobStart, UploadBody, UploadTicket } from '@xera/api';
import { LgaSelect, useLookups, type LgaChoice } from '@/components/lga-select';
import { GroupedChips } from '@/components/trade-chips';
import { Button, Chip, EmptyState, ErrorState, Field, Icon, Loading, Notice, Screen, SignInPrompt, T, TopBar } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useArea } from '@/lib/area';
import { useAuth } from '@/lib/auth';
import { MATERIALS_LABEL, MAX_JOB_PHOTOS, START_LABEL } from '@/lib/jobs';
import { color, gradient, radius, shadow, space } from '@/theme';

type Photo = { key: string; uri: string };

/** Ask for an upload slot, send the file straight to storage, return the stored key. */
async function uploadPhoto(asset: ImagePicker.ImagePickerAsset): Promise<Photo> {
  const contentType = (['image/png', 'image/webp'].includes(asset.mimeType ?? '') ? asset.mimeType : 'image/jpeg') as UploadBody['contentType'];
  const blob = await (await fetch(asset.uri)).blob();
  const t = await api<UploadTicket>('/uploads', { method: 'POST', body: { kind: 'job', contentType, size: blob.size } });
  const put = await fetch(t.uploadUrl, { method: 'PUT', headers: { 'content-type': contentType }, body: blob });
  if (!put.ok) throw new Error('Photo upload failed. Try again.');
  return { key: t.key, uri: asset.uri };
}

/**
 * Post a job once; pros in that trade near the site are told and can message the poster.
 * Customers and contractors only (same rule as the web form). Ends on a clear success screen (law 12).
 */
export default function PostJob() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const existing = useQuery({ queryKey: ['job', edit, 'edit'], enabled: !!edit, queryFn: () => api<JobDetail>(`/jobs/${edit}`) });
  if (edit && existing.isPending) return <Screen header={<TopBar back title="Edit job" />}><Loading /></Screen>;
  if (edit && existing.isError) return <Screen header={<TopBar back title="Edit job" />}><ErrorState error={existing.error} retry={existing.refetch} /></Screen>;
  if (edit && !existing.data?.edit) {
    return <Screen header={<TopBar back title="Edit job" />}><EmptyState icon="lock-closed-outline" title="This job can’t be edited" body="Only open jobs you posted can be changed." /></Screen>;
  }
  return <JobForm key={edit ?? 'new'} job={edit ? existing.data! : null} />;
}

function JobForm({ job }: { job: JobDetail | null }) {
  const init = job?.edit;
  const { me } = useAuth();
  const { area } = useArea();
  const lookups = useLookups();

  // Start from the area the user already picked, when it's an LGA.
  const initialLga = useMemo<LgaChoice | null>(() => {
    if (area?.kind !== 'lga' || !lookups.data) return null;
    const s = lookups.data.states.find((x) => x.lgas.some((l) => l.id === area.lga));
    return s ? { stateId: s.id, lgaId: area.lga, label: area.label } : null;
  }, [area, lookups.data]);

  const [trade, setTrade] = useState<number | null>(init?.tradeId ?? null);
  const [title, setTitle] = useState(init?.title ?? '');
  const [details, setDetails] = useState(init?.details ?? '');
  const [lga, setLga] = useState<LgaChoice | null>(init && job ? { stateId: init.stateId, lgaId: init.lgaId, label: job.area } : null);
  const [budget, setBudget] = useState(init?.budgetNaira ? String(init.budgetNaira) : '');
  const [start, setStart] = useState<JobStart>(init?.start ?? 'FLEXIBLE');
  const [materials, setMaterials] = useState<JobMaterials>(init?.materials ?? 'DISCUSS');
  const [siteVisit, setSiteVisit] = useState(init?.siteVisit ?? false);
  const [photos, setPhotos] = useState<Photo[]>(init ? init.photoKeys.map((key, i) => ({ key, uri: job!.photoUrls[i] ?? key })) : []);
  const where = lga ?? initialLga;

  const upload = useMutation({
    mutationFn: async () => {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', allowsMultipleSelection: true, selectionLimit: MAX_JOB_PHOTOS - photos.length, quality: 0.8 });
      if (picked.canceled) return [];
      return Promise.all(picked.assets.slice(0, MAX_JOB_PHOTOS - photos.length).map(uploadPhoto));
    },
    onSuccess: (added) => setPhotos((p) => [...p, ...added].slice(0, MAX_JOB_PHOTOS)),
  });

  const qc = useQueryClient();
  const submit = useMutation({
    mutationFn: (body: CreateJobBody) => (job ? api<JobPosted>(`/jobs/${job.id}`, { method: 'PATCH', body }) : api<JobPosted>('/jobs', { method: 'POST', body })),
    onSuccess: async () => {
      await Promise.all([qc.invalidateQueries({ queryKey: ['jobs'] }), qc.invalidateQueries({ queryKey: ['job'] })]);
      if (job) router.back();
    },
  });
  const fieldErrors = (submit.error instanceof ApiError ? (submit.error.details?.fieldErrors as Record<string, string> | undefined) : undefined) ?? {};

  const heading = job ? 'Edit job' : 'Post a job';
  const shell = (body: React.ReactNode) => <Screen header={<TopBar back title={heading} />}>{body}</Screen>;
  if (!me) return shell(<SignInPrompt icon="briefcase-outline" title="Sign in to post a job" body="Describe the job once and pros near your site will message you." />);
  if (me.role !== 'CLIENT' && me.role !== 'CONTRACTOR') {
    return shell(<EmptyState icon="briefcase-outline" title="Job posts are for customers and contractors"
      body="Pros get told about new jobs in their trade near them, and can reply in Messages." />);
  }
  if (lookups.isPending) return shell(<Loading />);
  if (lookups.isError) return shell(<ErrorState error={lookups.error} retry={lookups.refetch} />);
  if (submit.data && !job) return <Posted job={submit.data} />;

  const ready = !!trade && title.trim().length >= 4 && details.trim().length >= 10 && !!where;
  return (
    <Screen keyboard header={<TopBar back title={heading} />} contentStyle={{ gap: space.xl, paddingTop: space.sm }}
      footer={(
        <View style={{ gap: space.sm }}>
          {submit.error && <Notice>{submit.error instanceof ApiError ? submit.error.message : job ? 'Changes not saved. Try again.' : 'Job not posted. Try again.'}</Notice>}
          <Button label={job ? 'Save changes' : 'Post job'} size="lg" iconRight={job ? undefined : 'send'} loading={submit.isPending} disabled={!ready || upload.isPending}
            onPress={() => trade && where && submit.mutate({
              tradeId: trade, title: title.trim(), details: details.trim(), stateId: where.stateId, lgaId: where.lgaId,
              budgetNaira: budget ? Number(budget) : undefined, start, materials, siteVisit, photoKeys: photos.map((p) => p.key),
            })} />
          {!job && <T variant="caption" center>Pros near your site who do this work get an alert and send you quotes.</T>}
        </View>
      )}>
      <View style={{ paddingHorizontal: space.lg, gap: space.md }}>
        <T variant="heading">What kind of work?</T>
        <GroupedChips items={lookups.data.trades} selected={trade ? [trade] : []} onToggle={(id) => setTrade(id === trade ? null : id)} error={fieldErrors.tradeId} />
      </View>

      <View style={{ paddingHorizontal: space.lg, gap: space.lg }}>
        <Field label="Job title" icon="construct-outline" value={title} onChangeText={setTitle} maxLength={80} placeholder="e.g. Tile a 3-bedroom flat"
          hint={`${title.trim().length}/80 · at least 4 characters`} error={fieldErrors.title} />
        <Field label="Details" value={details} onChangeText={setDetails} maxLength={2000} multiline placeholder="Size, materials, when you want it done"
          hint="At least 10 characters" error={fieldErrors.details} />
        <View style={{ gap: 6 }}>
          <T variant="label">Where is the site?</T>
          <LgaSelect value={where} onChange={setLga} error={fieldErrors.lgaId} />
        </View>
        <Field label="Budget in naira (optional)" icon="wallet-outline" value={budget} onChangeText={(v) => setBudget(v.replace(/\D/g, ''))}
          keyboardType="number-pad" placeholder="250,000" hint="Commas and ₦ are fine; we keep just the number." error={fieldErrors.budgetNaira} />
      </View>

      <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
        <T variant="label">When should it start?</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {(Object.keys(START_LABEL) as JobStart[]).map((k) => <Chip key={k} label={START_LABEL[k]} selected={start === k} onPress={() => setStart(k)} />)}
        </View>
      </View>
      <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
        <T variant="label">Materials</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {(Object.keys(MATERIALS_LABEL) as JobMaterials[]).map((k) => <Chip key={k} label={MATERIALS_LABEL[k]} selected={materials === k} onPress={() => setMaterials(k)} />)}
        </View>
      </View>
      <View style={{ paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <T variant="strong">Pros can visit the site first</T>
          <T variant="small">Turn on if you’d like them to see it before quoting.</T>
        </View>
        <Switch value={siteVisit} onValueChange={setSiteVisit} accessibilityLabel="Pros can visit the site first" trackColor={{ true: color.brand }} />
      </View>

      <View style={{ paddingHorizontal: space.lg, gap: space.sm, paddingBottom: space.lg }}>
        <T variant="label">Photos of the site (optional, up to {MAX_JOB_PHOTOS})</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {photos.map((p, i) => (
            <View key={p.key}>
              <Image source={p.uri} style={s.thumb} contentFit="cover" accessibilityLabel={`Photo ${i + 1}`} />
              <Pressable onPress={() => setPhotos((all) => all.filter((x) => x.key !== p.key))} accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`} hitSlop={10} style={s.remove}>
                <Icon name="close" size={14} tint={color.white} />
              </Pressable>
            </View>
          ))}
          {photos.length < MAX_JOB_PHOTOS && (
            <Pressable onPress={() => upload.mutate()} disabled={upload.isPending} accessibilityRole="button" accessibilityLabel="Add photos" style={[s.thumb, s.add]}>
              {upload.isPending ? <Loading /> : <><Icon name="camera-outline" size={22} tint={color.brandDark} /><T variant="caption">Add</T></>}
            </Pressable>
          )}
        </View>
        {upload.error && <Notice>{upload.error instanceof ApiError ? upload.error.message : upload.error.message}</Notice>}
      </View>
    </Screen>
  );
}

function Posted({ job }: { job: JobPosted }) {
  return (
    <Screen scroll={false} edges={['top', 'bottom']} contentStyle={{ padding: space.xl, justifyContent: 'center', alignItems: 'center', gap: space.lg }}
      footer={(
        <View style={{ gap: space.sm }}>
          <Button label="See my job" size="lg" iconRight="arrow-forward" onPress={() => router.replace(`/jobs/${job.id}`)} />
          <Button label="Go to Messages" variant="ghost" onPress={() => router.replace('/messages')} />
        </View>
      )}>
      <LinearGradient colors={gradient.brand} style={[s.done, shadow.raised]}><Icon name="checkmark" size={56} tint={color.white} /></LinearGradient>
      <T variant="display" center>Job posted</T>
      <T muted center style={{ maxWidth: 320, fontSize: 15, lineHeight: 22 }}>
        {`We're telling ${job.tradeName.toLowerCase()} pros near ${job.lgaName} about "${job.title}". Their replies will arrive in Messages.`}
      </T>
    </Screen>
  );
}

const s = StyleSheet.create({
  thumb: { width: 88, height: 88, borderRadius: radius.sm, backgroundColor: color.sand },
  add: { borderWidth: 1, borderStyle: 'dashed', borderColor: color.line, alignItems: 'center', justifyContent: 'center', gap: 2 },
  remove: { position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: color.overlay, alignItems: 'center', justifyContent: 'center' },
  done: { width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center' },
});
