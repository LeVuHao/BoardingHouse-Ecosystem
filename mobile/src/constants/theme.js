// Thiết kế Design System thống nhất cho cả module chữ thường (Forum) và chữ hoa (Core/Rooms/Billing/Auth)

export const colors = {
  primary: '#4F46E5',
  primaryDark: '#3730A3',
  primarySoft: '#E0E7FF',
  accent: '#F97316',
  bg: '#F8FAFC',
  card: '#FFFFFF',
  text: '#1E293B',
  muted: '#64748B',
  border: '#E2E8F0',
  success: '#16A34A',
  successSoft: '#DCFCE7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  bubbleMine: '#4F46E5',
  bubbleOther: '#FFFFFF',
};

export const radius = { sm: 8, md: 14, lg: 20, pill: 999 };

export const shadow = {
  shadowColor: '#000',
  shadowOpacity: 0.06,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 2,
};

export const COLORS = {
  primary: colors.primary,
  primaryDark: colors.primaryDark,
  primaryLight: colors.primarySoft,
  secondary: '#0EA5E9',
  accent: colors.accent,
  background: colors.bg,
  cardBg: colors.card,
  white: '#FFFFFF',
  text: colors.text,
  textMuted: colors.muted,
  textLight: '#94A3B8',
  border: colors.border,
  success: colors.success,
  successLight: colors.successSoft,
  danger: colors.danger,
  dangerLight: colors.dangerSoft,
  warning: colors.warning,
  warningLight: colors.warningSoft,
};

export const SIZES = {
  xs: 11,
  sm: 13,
  md: 14,
  base: 15,
  lg: 17,
  xl: 20,
  xxl: 24,
  radiusSm: radius.sm,
  radiusMd: radius.md,
  radiusLg: radius.lg,
  radiusFull: radius.pill,
};

export const SHADOWS = {
  sm: shadow,
  md: {
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
};
