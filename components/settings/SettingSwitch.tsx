import { MaterialIcons } from '@expo/vector-icons';
import { Switch, Text, View } from 'react-native';
import { useAppTheme } from '../../constants/theme';

// A labeled toggle row — the shared shape for every on/off setting
// (notifications, PIN lock, etc.) instead of each screen hand-rolling its
// own row + Switch with slightly different padding/colors.
export function SettingSwitch({
  icon, label, subtitle, value, onValueChange, disabled,
}: {
  icon?: keyof typeof MaterialIcons.glyphMap;
  label: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const { colors, radius } = useAppTheme();

  return (
    <View
      style={{
        flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16,
        borderRadius: radius.lg, backgroundColor: colors.surfaceAlt,
        borderWidth: 1, borderColor: colors.border,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {icon && (
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: `${colors.primary}15`, alignItems: 'center', justifyContent: 'center' }}>
          <MaterialIcons name={icon} size={20} color={colors.primary} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>{label}</Text>
        {subtitle && <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 2 }}>{subtitle}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ true: colors.primary }}
        accessibilityLabel={label}
        accessibilityRole="switch"
      />
    </View>
  );
}
