import { MaterialIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../../constants/theme';

// A titled, icon-badged card grouping related settings — the top-level
// grouping unit the whole Settings screen is built from. Pulls every value
// (color, radius, spacing, shadow) from the theme itself instead of being
// prop-drilled by callers, so every section is visually identical by
// construction rather than by convention.
export function SettingSection({
  icon, title, accentColor, children,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  /** Defaults to the theme's primary accent — override only for a section that intentionally needs its own identity color. */
  accentColor?: string;
  children: React.ReactNode;
}) {
  const { colors, radius, spacing, shadow } = useAppTheme();
  const accent = accentColor ?? colors.primary;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surfaceContainerLow, borderRadius: radius.xxl, padding: spacing.lg, marginBottom: spacing.lg },
        shadow('#000', 0.06, 2),
      ]}
    >
      <View style={styles.headerRow}>
        <View style={[styles.iconBadge, { backgroundColor: `${accent}18` }]}>
          <MaterialIcons name={icon} size={16} color={accent} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      </View>
      <View style={{ gap: spacing.sm }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {},
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  iconBadge: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '800' },
});
