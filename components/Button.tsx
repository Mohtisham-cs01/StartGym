import { TouchableOpacity, Text, TouchableOpacityProps, ActivityIndicator, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
}

export function Button({ title, variant = 'primary', loading, style, ...props }: ButtonProps) {
  
  const content = (
    <View style={{ height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, ...(variant === 'secondary' ? { backgroundColor: '#E5E7EB' } : variant === 'danger' ? { backgroundColor: '#EF4444' } : {}) }}>
      {loading ? (
        <ActivityIndicator color={variant === 'secondary' ? '#374151' : '#FFFFFF'} />
      ) : (
        <Text style={{ color: variant === 'secondary' ? '#374151' : '#FFFFFF', fontWeight: '800', fontSize: 16 }}>{title}</Text>
      )}
    </View>
  );

  return (
    <TouchableOpacity disabled={loading || props.disabled} activeOpacity={0.8} style={[style, { opacity: props.disabled ? 0.6 : 1 }]} {...props}>
      {variant === 'primary' ? (
        <LinearGradient colors={['#818CF8', '#4F46E5']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 12 }}>
          {content}
        </LinearGradient>
      ) : (
        content
      )}
    </TouchableOpacity>
  );
}
