import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ru.yadro.rtlroadmap',
  appName: 'YADRO RTL',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#070D11',
    allowMixedContent: false,
  },
};

export default config;
