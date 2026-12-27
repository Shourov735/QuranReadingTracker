export type ThemeMode = 'light' | 'dark';

export type ThemePreference = ThemeMode | 'system';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  accentText: string;
  primary: string;
  primaryDark: string;
  primarySoft: string;
  onPrimarySoft: string;
  gold: string;
  goldText: string;
  goldSoft: string;
  heroBackground: string;
  heroText: string;
  heroTextSecondary: string;
  shadow: string;
  destructive: string;
  destructiveText: string;
}

export const lightColors: ThemeColors = {
  background: '#FAF7F0',
  surface: '#FFFDF8',
  surfaceElevated: '#FFFFFF',
  border: '#E7DFCE',
  textPrimary: '#1C2A23',
  textSecondary: '#55645A',
  accent: '#0B6B4F',
  accentText: '#FFFFFF',
  primary: '#0B6B4F',
  primaryDark: '#074C38',
  primarySoft: '#E3F0E9',
  onPrimarySoft: '#0B5C43',
  gold: '#C9A227',
  goldText: '#7A5E0E',
  goldSoft: '#F6ECD2',
  heroBackground: '#0B6B4F',
  heroText: '#FFFFFF',
  heroTextSecondary: '#CDE8DB',
  shadow: '#3D3423',
  destructive: '#B3261E',
  destructiveText: '#B3261E',
};

export const darkColors: ThemeColors = {
  background: '#0D1411',
  surface: '#16201B',
  surfaceElevated: '#1D2A23',
  border: '#2A3A31',
  textPrimary: '#F3EFE3',
  textSecondary: '#B9C4B8',
  accent: '#3DBB8F',
  accentText: '#04241A',
  primary: '#35B98A',
  primaryDark: '#1E7A5C',
  primarySoft: '#173A2E',
  onPrimarySoft: '#8FE0C2',
  gold: '#D9B84A',
  goldText: '#E3C766',
  goldSoft: '#332B12',
  heroBackground: '#0E4A37',
  heroText: '#FFFFFF',
  heroTextSecondary: '#BFE3D4',
  shadow: '#000000',
  destructive: '#F2B8B5',
  destructiveText: '#F2B8B5',
};
