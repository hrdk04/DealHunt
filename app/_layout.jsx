// app/_layout.jsx
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { useColorScheme } from '../hooks/useColorScheme';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen 
          name="product/[id]" 
          options={{ 
            headerShown: false, // Custom header in the component
          }} 
        />
        <Stack.Screen 
          name="product/compare/[id]" 
          options={{ 
            title: 'Detailed Comparison',
            headerStyle: { backgroundColor: '#FF5722' },
            headerTintColor: '#fff'
          }} 
        />
        <Stack.Screen 
          name="search" 
          options={{ 
            title: 'Search Results',
            headerStyle: { backgroundColor: '#FF5722' },
            headerTintColor: '#fff'
          }} 
        />
        <Stack.Screen 
          name="auth" 
          options={{ 
            title: 'Sign In',
            presentation: 'modal'
          }} 
        />
      </Stack>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
