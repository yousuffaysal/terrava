import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

export const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

// Refetch stale queries when the app comes back to the foreground.
if (Platform.OS !== 'web') {
  focusManager.setEventListener((handle) => {
    const sub = AppState.addEventListener('change', (s) => handle(s === 'active'));
    return () => sub.remove();
  });
}
