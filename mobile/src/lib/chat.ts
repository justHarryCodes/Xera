import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import type { StartConversationData } from '@xera/api';
import { api } from './api';
import { useAuth } from './auth';

/** "Message" buttons: open (or start) the chat with a member, signing in first if needed. */
export function useStartChat() {
  const { me } = useAuth();
  const m = useMutation({
    mutationFn: (userId: string) => api<StartConversationData>('/conversations', { method: 'POST', body: { userId } }),
    onSuccess: ({ id }) => router.push(`/messages/${id}`),
  });
  return {
    start: (userId: string) => (me ? m.mutate(userId) : router.push('/sign-in')),
    pending: m.isPending,
    error: m.error,
  };
}
