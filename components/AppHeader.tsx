import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../constants/theme';
import { useRouter } from 'expo-router';

type AppHeaderProps = {
  title: string;
  subtitle?: string;
  icon?: keyof typeof MaterialIcons.glyphMap;
  accentColor?: string;
  showAddButton?: boolean;
  addRoute?: string;
  addButtonLabel?: string;
  /** Detail/modal screens: shows a back/close button instead of the icon badge. */
  showBack?: boolean;
  /** 'arrow-back' for pushed screens, 'close' for modals. Defaults to 'arrow-back'. */
  backIcon?: keyof typeof MaterialIcons.glyphMap;
  onBackPress?: () => void;
  /** Extra actions rendered on the right, e.g. edit/delete icon buttons. */
  rightElement?: React.ReactNode;
};

export function AppHeader({
  title,
  subtitle,
  icon = 'dashboard',
  accentColor,
  showAddButton = false,
  addRoute,
  addButtonLabel = 'Add',
  showBack = false,
  backIcon = 'arrow-back',
  onBackPress,
  rightElement,
}: AppHeaderProps) {
  const { colors, radius } = useAppTheme();
  const router = useRouter();
  const accent = accentColor ?? colors.primary;

  return (
    <View style={[styles.header, { backgroundColor: colors.surfaceContainerLow, borderBottomColor: colors.border }]}>
      <SafeAreaView edges={['top']} style={styles.headerInner}>
        <View style={styles.headerLeft}>
          {showBack && (
            <TouchableOpacity
              onPress={onBackPress ?? (() => router.back())}
              style={[styles.backButton, { backgroundColor: colors.surfaceContainerHigh, borderColor: colors.border }]}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={backIcon === 'close' ? 'Close' : 'Go back'}
            >
              <MaterialIcons name={backIcon} size={20} color={colors.primary} />
            </TouchableOpacity>
          )}
          <View style={{ flex: 1 }}>
            <Text
              style={[styles.headerTitle, showBack && styles.headerTitleCompact, { color: colors.text }]}
              numberOfLines={1}
            >
              {title}
            </Text>
            {subtitle ? (
              <Text style={[styles.headerSubtitle, { color: colors.textMuted }]} numberOfLines={2}>{subtitle}</Text>
            ) : null}
          </View>
        </View>
        <View style={styles.headerRight}>
          {rightElement}
          {showAddButton && addRoute && (
            <TouchableOpacity
              onPress={() => router.push(addRoute as any)}
              style={[styles.addButton, { backgroundColor: accent, borderRadius: radius.xl }]}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={addButtonLabel}
            >
              <MaterialIcons name="add" size={18} color="#000" />
              <Text style={[styles.addButtonText, { color: '#000' }]}>{addButtonLabel}</Text>
            </TouchableOpacity>
          )}
          {!showBack && (
            <View style={[styles.iconBadge, { backgroundColor: `${accent}20` }]}>
              <MaterialIcons name={icon} size={24} color={accent} />
            </View>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingBottom: 16,
    paddingTop: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerInner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  headerLeft: {
    flex: 1,
    paddingRight: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  headerTitleCompact: {
    fontSize: 18,
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 3,
    lineHeight: 18,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  addButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
