import { router } from 'expo-router';
import { useEffect } from 'react';
import { Loading } from '@/components/ui';

/**
 * Where Google sign-in returns to. The sign-in screen already reads the result from the
 * browser session; on platforms that also open this link in the app, just step back.
 */
export default function GoogleReturn() {
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);
  return <Loading />;
}
