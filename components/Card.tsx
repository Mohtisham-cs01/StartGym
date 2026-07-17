import { View, ViewProps } from 'react-native';
import { twMerge } from 'tailwind-merge';

interface CardProps extends ViewProps {
  className?: string;
}

export function Card({ className, ...props }: CardProps) {
  return (
    <View
      className={twMerge('bg-surface rounded-2xl shadow-sm border border-border p-4', className)}
      {...props}
    />
  );
}
