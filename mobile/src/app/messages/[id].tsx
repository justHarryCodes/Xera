import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Message, Thread } from '@xera/api';
import { Avatar, ErrorState, IconButton, Loading, Notice, Screen, T, TopBar } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { shortTime } from '@/lib/format';
import { color, font, radius, space } from '@/theme';

/** One conversation: polls for new messages every 5 s while open. */
export default function ThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me } = useAuth();
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const thread = useQuery({ queryKey: ['thread', id], queryFn: () => api<Thread>(`/conversations/${id}`), refetchInterval: 5_000 });

  const send = useMutation({
    mutationFn: (body: string) => api<Message>(`/conversations/${id}`, { method: 'POST', body: { body } }),
    onSuccess: (m) => {
      setText('');
      qc.setQueryData<Thread>(['thread', id], (t) => (t ? { ...t, messages: [...t.messages, m] } : t));
      void qc.invalidateQueries({ queryKey: ['conversations'] });
    },
  });

  if (thread.isPending) return <Screen header={<TopBar back />}><Loading /></Screen>;
  if (thread.isError) return <Screen header={<TopBar back />}><ErrorState error={thread.error} retry={thread.refetch} /></Screen>;
  const messages = [...thread.data.messages].reverse(); // inverted list: newest at the bottom

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: color.bg }}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <View style={{ backgroundColor: color.white, borderBottomWidth: 1, borderColor: color.line }}>
        <TopBar back>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Avatar name={thread.data.other.name} uri={thread.data.other.avatarUrl} size={36} />
            <T variant="title" numberOfLines={1} style={{ flex: 1 }} accessibilityRole="header">{thread.data.other.name}</T>
          </View>
        </TopBar>
      </View>
      <FlatList
        inverted
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: space.lg, gap: space.sm }}
        renderItem={({ item: m }) => {
          if (m.kind !== 'TEXT') return <T variant="caption" style={{ textAlign: 'center', paddingVertical: space.xs }}>{m.body}</T>;
          const mine = m.senderId === me?.id;
          return (
            <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '80%', backgroundColor: mine ? color.brand : color.white, borderWidth: mine ? 0 : 1, borderColor: color.line,
              paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.lg, borderBottomRightRadius: mine ? 4 : radius.lg, borderBottomLeftRadius: mine ? radius.lg : 4 }}>
              <T style={{ color: mine ? color.white : color.ink }}>{m.body}</T>
              <T variant="caption" style={{ textAlign: 'right', color: mine ? 'rgba(255,255,255,0.8)' : color.muted }}>{shortTime(m.createdAt)}</T>
            </View>
          );
        }}
      />
      {send.error && <View style={{ paddingHorizontal: space.md }}><Notice>{send.error instanceof ApiError ? send.error.message : 'Message not sent.'}</Notice></View>}
      <View style={{ flexDirection: 'row', gap: space.sm, padding: space.md, backgroundColor: color.white, borderTopWidth: 1, borderColor: color.line, alignItems: 'flex-end' }}>
        <TextInput value={text} onChangeText={setText} placeholder="Write a message…" placeholderTextColor={color.faint} multiline maxLength={2000}
          accessibilityLabel={`Message ${thread.data.other.name}`}
          style={{ flex: 1, minHeight: 44, maxHeight: 120, borderRadius: radius.xl, backgroundColor: color.sand, paddingHorizontal: space.lg, paddingVertical: space.sm + 2, fontSize: font.body, color: color.ink }} />
        <IconButton icon="send" label="Send" variant="brand" onPress={() => { if (text.trim() && !send.isPending) send.mutate(text.trim()); }} style={!text.trim() || send.isPending ? { opacity: 0.5 } : undefined} />
      </View>
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
