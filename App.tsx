import { StatusBar } from 'expo-status-bar';
import { useFonts, PatrickHand_400Regular } from '@expo-google-fonts/patrick-hand';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, useColorScheme } from 'react-native';

import WalkScreen from './src/walk/WalkScreen';
import { dark, light, rgba } from './src/theme/colors';

export default function App() {
  const [fontsLoaded] = useFonts({ PatrickHand_400Regular });
  const pal = useColorScheme() === 'dark' ? dark : light;

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      {fontsLoaded ? <WalkScreen /> : <View style={{ flex: 1, backgroundColor: rgba(pal.paper) }} />}
    </SafeAreaProvider>
  );
}
