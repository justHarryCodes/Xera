import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import type { Lookups, Me, OnboardingBody } from '@xera/api';
import { LgaSelect, useLookups, type LgaChoice } from '@/components/lga-select';
import { GroupedChips } from '@/components/trade-chips';
import { Button, Card, Chip, Field, Icon, Loading, Notice, Screen, Segmented, StepProgress, T, TopBar, type IconName } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { color, gradient, radius, shadow, space } from '@/theme';

/**
 * First sign-in: pick a role, tell us who you are, then (for pros and sellers) the work details.
 * One decision per step, progress always visible, and a clear finish (UX laws 2, 4, 12, 16).
 */

type Role = OnboardingBody['role'];
const ROLES: { role: Role; icon: IconName; title: string; body: string }[] = [
  { role: 'CLIENT', icon: 'home-outline', title: 'I need work done', body: 'Hire artisans and contractors, compare material prices.' },
  { role: 'ARTISAN', icon: 'hammer-outline', title: 'I’m an artisan', body: 'Tiler, plumber, electrician… get jobs near you.' },
  { role: 'CONTRACTOR', icon: 'business-outline', title: 'I run a contracting company', body: 'Win bigger projects across your states.' },
  { role: 'VENDOR', icon: 'storefront-outline', title: 'I sell building materials', body: 'List your store and prices for buyers nearby.' },
];

/** Postel's law: accept 0803…, 234803…, +234 803-…; same rule as the server. */
const phoneOk = (raw: string) => /^(?:\+?234|0)[789][01]\d{8}$/.test(raw.replace(/[\s()-]/g, ''));
const digits = (v: string) => v.replace(/[^\d]/g, '');

type Details = {
  primaryTradeId?: number; tradeIds: number[]; categoryIds: number[];
  years: string; rateType: 'DAILY' | 'PER_JOB' | 'NEGOTIABLE'; rate: string; radius: number;
  companyName: string; cac: string;
  businessName: string; businessType: 'RETAILER' | 'WHOLESALER' | 'MANUFACTURER'; storeName: string; storeAddress: string; delivery: boolean;
};

export default function Setup() {
  const { me } = useAuth();
  const qc = useQueryClient();
  const lookups = useLookups();
  const [step, setStep] = useState(1);
  const [role, setRole] = useState<Role | null>(null);
  const [fullName, setFullName] = useState(me?.fullName ?? '');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState<LgaChoice | null>(null);
  const [d, setD] = useState<Details>({
    tradeIds: [], categoryIds: [], years: '', rateType: 'DAILY', rate: '', radius: 15,
    companyName: '', cac: '', businessName: '', businessType: 'RETAILER', storeName: '', storeAddress: '', delivery: true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const clearError = (...keys: string[]) => setErrors((e) => (keys.some((k) => e[k]) ? Object.fromEntries(Object.entries(e).filter(([k]) => !keys.includes(k))) : e));
  // Editing a field clears its message (map detail fields to the server's field names).
  const set = (patch: Partial<Details>) => {
    setD((x) => ({ ...x, ...patch }));
    const names: Record<string, string> = { rate: 'rateNaira', primaryTradeId: 'primaryTradeId', tradeIds: 'tradeIds', categoryIds: 'categoryIds', companyName: 'companyName', businessName: 'businessName', storeName: 'storeName', storeAddress: 'storeAddress', rateType: 'rateNaira' };
    clearError(...Object.keys(patch).map((k) => names[k] ?? k));
  };
  const total = role === 'CLIENT' ? 2 : 3;

  const submit = useMutation({
    mutationFn: (body: OnboardingBody) => api<Me>('/onboarding', { method: 'POST', body }),
    onSuccess: (user) => { qc.setQueryData(['me'], user); setStep(99); },
    onError: (e) => {
      if (e instanceof ApiError && e.code === 'ALREADY_ONBOARDED') { void qc.invalidateQueries({ queryKey: ['me'] }); router.replace('/'); }
      const fe = e instanceof ApiError ? (e.details.fieldErrors as Record<string, string | string[]> | undefined) : undefined;
      if (fe) setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, (Array.isArray(v) ? v[0] : v) ?? ''])));
    },
  });

  const checkAbout = () => {
    const e: Record<string, string> = {};
    if (fullName.trim().length < 2) e.fullName = 'Enter your full name';
    if (!phoneOk(phone)) e.phone = 'Enter a Nigerian number, e.g. 0803 123 4567';
    if (!area) e.area = 'Choose where you are';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const build = (): OnboardingBody | null => {
    if (!role || !area) return null;
    const common = { fullName: fullName.trim(), phone: phone.trim(), stateId: area.stateId, lgaId: area.lgaId };
    const years = d.years ? Number(digits(d.years)) : undefined;
    const e: Record<string, string> = {};
    let body: OnboardingBody | null = null;
    if (role === 'CLIENT') body = { role, ...common };
    if (role === 'ARTISAN') {
      if (!d.primaryTradeId) e.primaryTradeId = 'Pick your main trade';
      const rate = d.rate ? Number(digits(d.rate)) : undefined;
      if (d.rateType !== 'NEGOTIABLE' && (!rate || rate < 500)) e.rateNaira = 'Enter a rate of at least ₦500, or choose Negotiable';
      body = { role, ...common, primaryTradeId: d.primaryTradeId!, yearsExperience: years, rateType: d.rateType, rateNaira: d.rateType === 'NEGOTIABLE' ? undefined : rate, serviceRadiusKm: d.radius };
    }
    if (role === 'CONTRACTOR') {
      if (d.companyName.trim().length < 2) e.companyName = 'Enter your company name';
      if (!d.tradeIds.length) e.tradeIds = 'Pick at least one service';
      body = { role, ...common, companyName: d.companyName.trim(), cacNumber: d.cac.trim() || undefined, yearsExperience: years, tradeIds: d.tradeIds };
    }
    if (role === 'VENDOR') {
      if (d.businessName.trim().length < 2) e.businessName = 'Enter your business name';
      if (d.storeName.trim().length < 2) e.storeName = 'Enter a store name';
      if (d.storeAddress.trim().length < 5) e.storeAddress = 'Enter the store address';
      if (!d.categoryIds.length) e.categoryIds = 'Pick at least one category';
      body = { role, ...common, businessName: d.businessName.trim(), businessType: d.businessType, cacNumber: d.cac.trim() || undefined, categoryIds: d.categoryIds,
        storeName: d.storeName.trim(), storeAddress: d.storeAddress.trim(), offersDelivery: d.delivery };
    }
    setErrors(e);
    return Object.keys(e).length ? null : body;
  };

  const next = () => {
    if (step === 1 && role) return setStep(2);
    if (step === 2 && checkAbout()) {
      if (role === 'CLIENT') { const b = build(); if (b) submit.mutate(b); } else setStep(3);
      return;
    }
    if (step === 3) { const b = build(); if (b) submit.mutate(b); }
  };

  if (step === 99) return <Done role={role!} name={fullName.trim().split(/\s+/)[0] ?? ''} />;

  const last = step === total;
  return (
    <Screen keyboard edges={['top', 'bottom']}
      header={(
        <View style={{ paddingHorizontal: space.lg, gap: space.md, paddingBottom: space.sm }}>
          <TopBar center back={step > 1 ? () => { setErrors({}); setStep(step - 1); } : undefined} title={`Step ${step} of ${total}`} />
          <StepProgress step={step} total={total} />
        </View>
      )}
      footer={(
        <View style={{ gap: space.sm }}>
          {submit.isError && !Object.keys(errors).length && <Notice>{submit.error.message}</Notice>}
          <Button label={last ? 'Finish setup' : 'Continue'} size="lg" iconRight={last ? 'checkmark' : 'arrow-forward'} disabled={step === 1 && !role} loading={submit.isPending} onPress={next} />
        </View>
      )}
      contentStyle={{ padding: space.lg, gap: space.lg }}>
      {step === 1 && (
        <>
          <Heading title="How will you use Xera?" body="Pick one. You can't switch later, so choose the one that fits best." />
          {ROLES.map((r) => <RoleCard key={r.role} icon={r.icon} title={r.title} body={r.body} selected={role === r.role} onPress={() => setRole(r.role)} />)}
        </>
      )}
      {step === 2 && (
        <>
          <Heading title="Tell us about you" body="This is how pros, clients and sellers will see you on Xera." />
          <Field label="Full name" icon="person-outline" value={fullName} onChangeText={(v) => { setFullName(v); clearError('fullName'); }} autoComplete="name" textContentType="name" placeholder="e.g. Ada Okafor" error={errors.fullName} />
          <Field label="Phone number" icon="call-outline" value={phone} onChangeText={(v) => { setPhone(v); clearError('phone'); }} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" placeholder="0803 123 4567" error={errors.phone} hint="Spaces, dashes and +234 are fine." />
          <View style={{ gap: 6 }}>
            <T variant="label">Where are you?</T>
            <LgaSelect value={area} onChange={(a) => { setArea(a); clearError('area'); }} error={errors.area || undefined} />
          </View>
        </>
      )}
      {step === 3 && !lookups.data && <Loading />}
      {step === 3 && lookups.data && role === 'ARTISAN' && <ArtisanStep lookups={lookups.data} d={d} set={set} errors={errors} />}
      {step === 3 && lookups.data && role === 'CONTRACTOR' && <ContractorStep lookups={lookups.data} d={d} set={set} errors={errors} />}
      {step === 3 && lookups.data && role === 'VENDOR' && <VendorStep lookups={lookups.data} d={d} set={set} errors={errors} />}
    </Screen>
  );
}

const Heading = ({ title, body }: { title: string; body: string }) => (
  <View style={{ gap: space.xs }}>
    <T variant="heading">{title}</T>
    <T muted>{body}</T>
  </View>
);

function RoleCard({ icon, title, body, selected, onPress }: { icon: IconName; title: string; body: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={`${title}. ${body}`}
      style={({ pressed }) => [s.role, selected && s.roleOn, !selected && shadow.card, pressed && { opacity: 0.9 }]}>
      <View style={[s.roleIcon, selected && { backgroundColor: color.brand }]}><Icon name={icon} size={22} tint={selected ? color.white : color.brandDark} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="strong">{title}</T>
        <T variant="small">{body}</T>
      </View>
      <View style={[s.radio, selected && s.radioOn]}>{selected && <Icon name="checkmark" size={14} tint={color.white} />}</View>
    </Pressable>
  );
}

type StepProps = { lookups: Lookups; d: Details; set: (p: Partial<Details>) => void; errors: Record<string, string> };

/** Leaf items grouped under their parent heading (law 7: common region; law 2: grouped choices). */
const toggle = (list: number[], id: number, max = 20) => (list.includes(id) ? list.filter((x) => x !== id) : list.length < max ? [...list, id] : list);

function ArtisanStep({ lookups, d, set, errors }: StepProps) {
  return (
    <>
      <Heading title="Your work" body="This is what clients see on your profile." />
      <Card style={{ gap: space.md }}>
        <T variant="title">Main trade</T>
        <GroupedChips items={lookups.trades} selected={d.primaryTradeId ? [d.primaryTradeId] : []} onToggle={(id) => set({ primaryTradeId: id })} error={errors.primaryTradeId} />
      </Card>
      <Card style={{ gap: space.md }}>
        <T variant="title">How you charge</T>
        <Segmented value={d.rateType} onChange={(rateType) => set({ rateType })}
          options={[{ key: 'DAILY', label: 'Per day' }, { key: 'PER_JOB', label: 'Per job' }, { key: 'NEGOTIABLE', label: 'Negotiable' }]} />
        {d.rateType !== 'NEGOTIABLE' && (
          <Field label={d.rateType === 'DAILY' ? 'Day rate (₦)' : 'Starting price per job (₦)'} icon="cash-outline" value={d.rate} onChangeText={(rate) => set({ rate })}
            keyboardType="number-pad" placeholder="15,000" error={errors.rateNaira} />
        )}
        <Field label="Years of experience (optional)" icon="ribbon-outline" value={d.years} onChangeText={(years) => set({ years })} keyboardType="number-pad" placeholder="5" />
      </Card>
      <Card style={{ gap: space.md }}>
        <T variant="title">How far will you travel?</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {[5, 10, 15, 25, 50].map((km) => <Chip key={km} label={`${km} km`} selected={d.radius === km} onPress={() => set({ radius: km })} />)}
        </View>
      </Card>
    </>
  );
}

function ContractorStep({ lookups, d, set, errors }: StepProps) {
  return (
    <>
      <Heading title="Your company" body="Clients compare contractors by services and experience." />
      <Card style={{ gap: space.md }}>
        <Field label="Company name" icon="business-outline" value={d.companyName} onChangeText={(companyName) => set({ companyName })} placeholder="e.g. Okafor Builders Ltd" error={errors.companyName} />
        <Field label="CAC number (optional)" icon="document-text-outline" value={d.cac} onChangeText={(cac) => set({ cac })} autoCapitalize="characters" placeholder="RC 1234567" />
        <Field label="Years in business (optional)" icon="ribbon-outline" value={d.years} onChangeText={(years) => set({ years })} keyboardType="number-pad" placeholder="10" />
      </Card>
      <Card style={{ gap: space.md }}>
        <T variant="title">Services you offer</T>
        <GroupedChips items={lookups.trades} selected={d.tradeIds} onToggle={(id) => set({ tradeIds: toggle(d.tradeIds, id, 15) })} error={errors.tradeIds} />
      </Card>
    </>
  );
}

function VendorStep({ lookups, d, set, errors }: StepProps) {
  return (
    <>
      <Heading title="Your store" body="Buyers nearby will find your store and prices." />
      <Card style={{ gap: space.md }}>
        <Field label="Business name" icon="briefcase-outline" value={d.businessName} onChangeText={(businessName) => set({ businessName, storeName: d.storeName || businessName })} placeholder="e.g. Obi Tiles & Sanitary" error={errors.businessName} />
        <Segmented value={d.businessType} onChange={(businessType) => set({ businessType })}
          options={[{ key: 'RETAILER', label: 'Retailer' }, { key: 'WHOLESALER', label: 'Wholesaler' }, { key: 'MANUFACTURER', label: 'Maker' }]} />
        <Field label="CAC number (optional)" icon="document-text-outline" value={d.cac} onChangeText={(cac) => set({ cac })} autoCapitalize="characters" placeholder="BN 1234567" />
      </Card>
      <Card style={{ gap: space.md }}>
        <Field label="Store name" icon="storefront-outline" value={d.storeName} onChangeText={(storeName) => set({ storeName })} error={errors.storeName} />
        <Field label="Store address" icon="location-outline" value={d.storeAddress} onChangeText={(storeAddress) => set({ storeAddress })} placeholder="12 Market Road, Ojo" error={errors.storeAddress} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={{ flex: 1 }}><T variant="strong">We deliver</T><T variant="small">Buyers can filter for stores that deliver.</T></View>
          <Switch value={d.delivery} onValueChange={(delivery) => set({ delivery })} trackColor={{ true: color.brand, false: color.lineStrong }} thumbColor={color.white} accessibilityLabel="We deliver" />
        </View>
      </Card>
      <Card style={{ gap: space.md }}>
        <T variant="title">What do you sell?</T>
        <GroupedChips items={lookups.categories} selected={d.categoryIds} onToggle={(id) => set({ categoryIds: toggle(d.categoryIds, id) })} error={errors.categoryIds} />
      </Card>
    </>
  );
}

/** Peak–end rule: finish on a warm, clear success with the obvious next step. */
function Done({ role, name }: { role: Role; name: string }) {
  const next: Record<Role, { body: string; cta: string; go: () => void }> = {
    CLIENT: { body: 'Find artisans near you, compare material prices and book in a few taps.', cta: 'Start exploring', go: () => router.replace('/') },
    ARTISAN: { body: 'Your profile is live. Clients near you can now find and book you.', cta: 'See my profile', go: () => router.replace('/profile') },
    CONTRACTOR: { body: 'Your company profile is live for clients in your states.', cta: 'See my profile', go: () => router.replace('/profile') },
    VENDOR: { body: 'Your store is set up. Add products on the web dashboard so buyers can see your prices.', cta: 'See my profile', go: () => router.replace('/profile') },
  };
  const n = next[role];
  return (
    <Screen scroll={false} edges={['top', 'bottom']} contentStyle={{ padding: space.xl, justifyContent: 'center', alignItems: 'center', gap: space.lg }}
      footer={<Button label={n.cta} size="lg" iconRight="arrow-forward" onPress={n.go} />}>
      <LinearGradient colors={gradient.brand} style={[s.done, shadow.raised]}><Icon name="checkmark" size={56} tint={color.white} /></LinearGradient>
      <T variant="display" center>{name ? `You're all set, ${name}!` : "You're all set!"}</T>
      <T muted center style={{ maxWidth: 320, fontSize: 15, lineHeight: 22 }}>{n.body}</T>
    </Screen>
  );
}

const s = StyleSheet.create({
  role: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.xl, backgroundColor: color.white, borderWidth: 1.5, borderColor: color.line },
  roleOn: { borderColor: color.brand, backgroundColor: color.brandSoft },
  roleIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: color.brandSoft, alignItems: 'center', justifyContent: 'center' },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: color.lineStrong, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: color.brand, borderColor: color.brand },
  done: { width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center' },
});
