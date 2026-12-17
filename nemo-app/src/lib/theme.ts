import { Platform } from 'react-native';

export const C = {
  bg: '#FBF8F3',
  card: '#FFFFFF',
  ink: '#12211F',
  ink2: '#1E3A36',
  sub: '#5C6B68',
  faint: '#98A4A1',
  line: '#EEE8DE',
  field: '#F5F1EA',
  mint: '#34C8AD',
  mintDark: '#0F8F7A',
  mintSoft: '#E2F6F1',
  coin: '#F4B53F',
  coinSoft: '#FFF3D6',
  coral: '#F2685A',
  coralSoft: '#FDE8E4',
  violet: '#7B6CF0',
  sky: '#4AA3F0',
  white: '#FFFFFF',
  heroA: '#0E2A26',
  heroB: '#165247',
};

export const F = {
  r: 'PlusJakartaSans_400Regular',
  m: 'PlusJakartaSans_500Medium',
  s: 'PlusJakartaSans_600SemiBold',
  b: 'PlusJakartaSans_700Bold',
  x: 'PlusJakartaSans_800ExtraBold',
};

export const R = { sm: 12, md: 16, lg: 22, xl: 28, pill: 999 };

export const shadow = Platform.select({
  android: { elevation: 3, shadowColor: '#1D3B36' },
  default: {
    shadowColor: '#1D3B36',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
});

export const softShadow = Platform.select({
  android: { elevation: 1.5, shadowColor: '#1D3B36' },
  default: {
    shadowColor: '#1D3B36',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
});
