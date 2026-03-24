import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tetris3d.game',
  appName: '3D Tetris',
  webDir: 'dist/3d-tetris/browser',
  server: {
    androidScheme: 'https'
  }
};

export default config;
