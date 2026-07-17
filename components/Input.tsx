import { View, TextInput, Text, TextInputProps, useColorScheme } from 'react-native';
import { useState } from 'react';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
}

export function Input({ label, error, style, ...props }: InputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  return (
    <View style={{ marginBottom: 16 }}>
      {label && <Text style={{ fontSize: 13, fontWeight: '600', color: isDark ? '#9CA3AF' : '#6B7280', marginBottom: 6, marginLeft: 2 }}>{label}</Text>}
      <TextInput
        style={[{
          height: 52,
          paddingHorizontal: 16,
          backgroundColor: isDark ? '#1A1A2E' : '#FFFFFF',
          borderRadius: 12,
          borderWidth: 1.5,
          borderColor: error ? '#EF4444' : (isFocused ? '#818CF8' : (isDark ? '#374151' : '#E5E7EB')),
          color: isDark ? '#F9FAFB' : '#111827',
          shadowColor: isFocused ? '#818CF8' : '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: isFocused ? 0.15 : 0.02,
          shadowRadius: isFocused ? 4 : 2,
          elevation: isFocused ? 3 : 1,
        }, style]}
        placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
        onFocus={(e) => { setIsFocused(true); props.onFocus?.(e); }}
        onBlur={(e) => { setIsFocused(false); props.onBlur?.(e); }}
        {...props}
      />
      {error && <Text style={{ fontSize: 11, color: '#EF4444', marginTop: 4, marginLeft: 2, fontWeight: '500' }}>{error}</Text>}
    </View>
  );
}
