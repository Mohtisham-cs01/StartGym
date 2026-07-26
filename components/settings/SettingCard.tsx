import { View } from 'react-native';
import { useAppTheme } from '../../constants/theme';

// Plain bordered surface for custom setting content that doesn't fit the
// icon+label+chevron shape of SettingItem/SettingSwitch (e.g. a form with
// its own inputs and buttons) — keeps it visually consistent with the rest
// of a SettingSection without forcing every section's content into one
// rigid row shape.
export function SettingCard({ children, style }: { children: React.ReactNode; style?: object }) {
  const { colors, radius, spacing } = useAppTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surfaceAlt,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.border,
          padding: spacing.md,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
