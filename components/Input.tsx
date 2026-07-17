import { View, TextInput, Text, TextInputProps } from 'react-native';
import { twMerge } from 'tailwind-merge';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
}

export function Input({ label, error, className, ...props }: InputProps) {
  return (
    <View className="mb-4">
      {label && <Text className="text-sm font-medium text-textSecondary mb-1.5">{label}</Text>}
      <TextInput
        className={twMerge(
          'h-14 px-4 bg-surface rounded-xl border border-border text-text',
          error && 'border-danger',
          className
        )}
        placeholderTextColor="#9CA3AF"
        {...props}
      />
      {error && <Text className="text-xs text-danger mt-1">{error}</Text>}
    </View>
  );
}
