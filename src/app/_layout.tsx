import { useFonts, PatrickHand_400Regular } from '@expo-google-fonts/patrick-hand';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { SettingsProvider } from '../settings/settings';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ PatrickHand_400Regular });
  if (!fontsLoaded) return null;

  return (
    <SettingsProvider>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
      </Stack>
    </SettingsProvider>
  );
}
