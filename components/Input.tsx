import { View, TextInput, Text, TextInputProps } from 'react-native';
import { useState } from 'react';
import { useAppTheme } from '../constants/theme';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
}

export function Input({ label, error, style, ...props }: InputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const { colors } = useAppTheme();

  return (
    <View style={{ marginBottom: 16 }}>
      {label && <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6, marginLeft: 2 }}>{label}</Text>}
      <TextInput
        style={[{
          height: 52,
          paddingHorizontal: 16,
          backgroundColor: colors.surface,
          borderRadius: 12,
          borderWidth: 1.5,
          borderColor: error ? colors.danger : (isFocused ? colors.primary : colors.border),
          color: colors.text,
          shadowColor: isFocused ? colors.primary : '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: isFocused ? 0.15 : 0.02,
          shadowRadius: isFocused ? 4 : 2,
          elevation: isFocused ? 3 : 1,
        }, style]}
        placeholderTextColor={colors.textMuted}
        onFocus={(e) => { setIsFocused(true); props.onFocus?.(e); }}
        onBlur={(e) => { setIsFocused(false); props.onBlur?.(e); }}
        {...props}
      />
      {error && <Text style={{ fontSize: 11, color: colors.danger, marginTop: 4, marginLeft: 2, fontWeight: '500' }}>{error}</Text>}
    </View>
  );
}
