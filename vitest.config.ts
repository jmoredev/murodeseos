import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['__tests__/**/*.{test,spec}.{ts,tsx}'],
    alias: {
      '@': path.resolve(__dirname, './'),
      'react-native': 'react-native-web',
      'expo-linear-gradient': path.resolve(__dirname, './test/mocks/expo-linear-gradient.tsx'),
      '@expo/vector-icons/Feather': path.resolve(__dirname, './test/mocks/expo-vector-icons.tsx'),
      // La segunda familia de iconos de la app (T9b2 · S25): el icono de **categoría**. Igual que
      // Feather, el paquete real no se puede cargar en node —`createIconSet.js` es JSX sin
      // transformar y revienta el parseo—, así que se resuelve al mock que pinta el nombre del glifo.
      '@expo/vector-icons/MaterialCommunityIcons': path.resolve(__dirname, './__tests__/helpers/material-community-icons.tsx'),
    },
    server: {
      deps: {
        inline: [
          /react-native/,
          /expo/,
          /nativewind/,
        ],
      },
    },
  },
});
