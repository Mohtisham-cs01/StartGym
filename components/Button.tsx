import { TouchableOpacity, Text, TouchableOpacityProps, ActivityIndicator, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '../constants/theme';

interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
}

export function Button({ title, variant = 'primary', loading, style, ...props }: ButtonProps) {
  const { colors, gradients, radius } = useAppTheme();

  const content = (
    <View style={{ width: '100%', height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, ...(variant === 'secondary' ? { backgroundColor: colors.border } : variant === 'danger' ? { backgroundColor: colors.danger } : {}) }}>
      {loading ? (
        <ActivityIndicator color={variant === 'secondary' ? colors.text : variant === 'danger' ? '#FFFFFF' : colors.onPrimary} />
      ) : (
        <Text style={{ color: variant === 'secondary' ? colors.text : variant === 'danger' ? '#FFFFFF' : colors.onPrimary, fontWeight: '800', fontSize: 16, textAlign: 'center' }} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
      )}
    </View>
  );

  return (
    <TouchableOpacity disabled={loading || props.disabled} activeOpacity={0.8} style={[style, { opacity: props.disabled ? 0.6 : 1 }]} {...props}>
      {variant === 'primary' ? (
        <LinearGradient colors={gradients.primaryButton} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: '100%', borderRadius: radius.md }}>
          {content}
        </LinearGradient>
      ) : (
        content
      )}
    </TouchableOpacity>
  );
}
