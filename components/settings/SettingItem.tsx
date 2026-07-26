import { MaterialIcons } from '@expo/vector-icons';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../../constants/theme';

// A single tappable settings row: icon badge, label, optional subtitle, and
// a trailing chevron (or a busy spinner while `busy` is true) — the
// general-purpose replacement for every ad-hoc "NavRow"/"ExportButton"-style
// row that used to be redefined per-screen with its own copy of the same
// padding/border/icon-badge styling.
export function SettingItem({
  icon, label, subtitle, onPress, busy, disabled, destructive, trailing, showChevron = true,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  subtitle?: string;
  onPress?: () => void;
  busy?: boolean;
  disabled?: boolean;
  /** Tints the icon badge and label in the danger color, for a destructive/warning row. */
  destructive?: boolean;
  /** Custom trailing content (e.g. a value label), replaces the default chevron entirely. */
  trailing?: React.ReactNode;
  /** Set false to omit the trailing chevron (e.g. an action button that doesn't navigate). Ignored when `trailing` is given. */
  showChevron?: boolean;
}) {
  const { colors, radius, spacing } = useAppTheme();
  const tint = destructive ? colors.danger : colors.primary;
  const isDisabled = disabled || busy;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled || !onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      style={{
        flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16,
        borderRadius: radius.lg, backgroundColor: colors.surfaceAlt,
        borderWidth: 1, borderColor: colors.border,
        opacity: isDisabled && !busy ? 0.5 : 1,
      }}
    >
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: `${tint}15`, alignItems: 'center', justifyContent: 'center' }}>
        {busy ? <ActivityIndicator size="small" color={tint} /> : <MaterialIcons name={icon} size={20} color={tint} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: destructive ? colors.danger : colors.text, fontWeight: '700', fontSize: 15 }}>{label}</Text>
        {subtitle && <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>{subtitle}</Text>}
      </View>
      {trailing ?? (showChevron && onPress && !busy && <MaterialIcons name="chevron-right" size={20} color={colors.primary} style={{ marginLeft: spacing.xs }} />)}
    </TouchableOpacity>
  );
}
