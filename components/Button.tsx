import { TouchableOpacity, Text, TouchableOpacityProps, ActivityIndicator } from 'react-native';
import { twMerge } from 'tailwind-merge';

interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
}

export function Button({ title, variant = 'primary', loading, className, ...props }: ButtonProps) {
  const baseClasses = 'h-14 rounded-xl flex-row items-center justify-center px-6';
  const variantClasses = {
    primary: 'bg-primary',
    secondary: 'bg-gray-200 dark:bg-gray-800',
    danger: 'bg-danger',
  };
  const textClasses = {
    primary: 'text-white font-bold text-lg',
    secondary: 'text-gray-900 dark:text-white font-bold text-lg',
    danger: 'text-white font-bold text-lg',
  };

  return (
    <TouchableOpacity
      className={twMerge(baseClasses, variantClasses[variant], className)}
      disabled={loading || props.disabled}
      activeOpacity={0.8}
      {...props}>
      {loading ? (
        <ActivityIndicator color={variant === 'secondary' ? '#000' : '#fff'} />
      ) : (
        <Text className={textClasses[variant]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}
