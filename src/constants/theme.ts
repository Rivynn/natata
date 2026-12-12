import { MD3LightTheme, type MD3Theme } from 'react-native-paper';

/**
 * Palet warna resmi Natata (Participant App).
 * Nuansa Emerald Green yang tenang, bersih, dan mudah dibaca.
 */
export const NatataColors = {
  primary: '#0F9D8A',
  primaryDark: '#0D9488',
  primaryDeep: '#0B7B6F',
  primarySoft: '#E6F6F3',
  primarySoftBorder: '#BBE7DF',

  background: '#F6F8F7',
  surface: '#FFFFFF',
  surfaceMuted: '#F0F4F2',
  border: '#E2E8E5',
  divider: '#EAEFEC',

  textPrimary: '#13201C',
  textSecondary: '#4E615B',
  textMuted: '#7B8E88',
  textOnPrimary: '#FFFFFF',

  success: '#16A34A',
  successSoft: '#DCFCE7',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  error: '#DC2626',
  errorSoft: '#FEE2E2',
  info: '#0284C7',
  infoSoft: '#E0F2FE',
} as const;

export const NatataSpacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const NatataRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  full: 9999,
} as const;

export const natataPaperTheme: MD3Theme = {
  ...MD3LightTheme,
  roundness: NatataRadius.md,
  colors: {
    ...MD3LightTheme.colors,
    primary: NatataColors.primary,
    onPrimary: NatataColors.textOnPrimary,
    primaryContainer: NatataColors.primarySoft,
    onPrimaryContainer: NatataColors.primaryDeep,

    secondary: NatataColors.primaryDark,
    onSecondary: NatataColors.textOnPrimary,
    secondaryContainer: NatataColors.primarySoft,
    onSecondaryContainer: NatataColors.primaryDeep,

    background: NatataColors.background,
    onBackground: NatataColors.textPrimary,

    surface: NatataColors.surface,
    onSurface: NatataColors.textPrimary,
    surfaceVariant: NatataColors.surfaceMuted,
    onSurfaceVariant: NatataColors.textSecondary,

    outline: NatataColors.border,
    outlineVariant: NatataColors.divider,

    error: NatataColors.error,
    onError: '#FFFFFF',
    errorContainer: NatataColors.errorSoft,
    onErrorContainer: '#991B1B',
  },
};
