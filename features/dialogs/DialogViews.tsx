import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { useAppTheme } from '../../constants/theme';
import type { DialogButton, DialogVariant } from './types';

const VARIANT_ICON: Record<DialogVariant, keyof typeof MaterialIcons.glyphMap> = {
  info: 'info-outline',
  confirm: 'help-outline',
  success: 'check-circle',
  error: 'error',
  delete: 'delete-forever',
};

function useVariantColor(variant: DialogVariant): string {
  const { colors } = useAppTheme();
  switch (variant) {
    case 'success': return colors.success;
    case 'error': return colors.danger;
    case 'delete': return colors.danger;
    case 'confirm': return colors.primary;
    default: return colors.primary;
  }
}

function buttonVariant(style: DialogButton['style']): 'primary' | 'secondary' | 'danger' {
  if (style === 'destructive') return 'danger';
  if (style === 'cancel') return 'secondary';
  return 'primary';
}

// Shared visual shell every named dialog below renders through, so icon
// color, spacing, typography, and the entrance animation only live in one
// place. Fade+scale in on mount (no exit animation — the Modal unmounts
// immediately on close, matching how <Modal> itself works).
export function DialogShell({
  visible, variant, title, message, buttons, dismissable, onDismiss,
}: {
  visible: boolean;
  variant: DialogVariant;
  title: string;
  message?: string;
  buttons: DialogButton[];
  dismissable: boolean;
  onDismiss: () => void;
}) {
  const { colors, radius, spacing, shadow } = useAppTheme();
  const iconColor = useVariantColor(variant);
  const scale = useRef(new Animated.Value(0.9)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    scale.setValue(0.9);
    opacity.setValue(0);
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 6 }),
      Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }),
    ]).start();
  }, [visible, scale, opacity]);

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={() => dismissable && onDismiss()}>
      <Pressable
        style={styles.backdrop}
        onPress={dismissable ? onDismiss : undefined}
        accessibilityRole="none"
      >
        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: colors.card,
              borderRadius: radius.xxl,
              borderWidth: 1,
              borderColor: colors.border,
              padding: spacing.xl,
              opacity,
              transform: [{ scale }],
            },
            shadow('#000', 0.25, 10),
          ]}
        >
          {/* Stops a tap on the card itself from bubbling to the backdrop's dismiss handler. */}
          <Pressable onPress={() => {}} style={{ alignItems: 'center', width: '100%' }}>
            <View style={[styles.iconBadge, { backgroundColor: `${iconColor}18` }]}>
              <MaterialIcons name={VARIANT_ICON[variant]} size={30} color={iconColor} />
            </View>
            <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">{title}</Text>
            {message ? <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text> : null}

            <View style={[styles.buttonRow, buttons.length === 2 ? { flexDirection: 'row' } : { flexDirection: 'column' }]}>
              {buttons.map((b, i) => (
                <Button
                  key={`${b.text}-${i}`}
                  title={b.text}
                  variant={buttonVariant(b.style)}
                  onPress={b.onPress}
                  style={buttons.length === 2 ? { flex: 1 } : { width: '100%' }}
                  accessibilityLabel={b.text}
                />
              ))}
            </View>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

// Named per-variant components — thin, documented entry points over
// DialogShell for direct JSX use (most call sites go through dialogService
// instead, which is what actually drives DialogProvider).
export function AlertDialog(props: Omit<Parameters<typeof DialogShell>[0], 'variant'>) {
  return <DialogShell {...props} variant="info" />;
}
export function SuccessDialog(props: Omit<Parameters<typeof DialogShell>[0], 'variant'>) {
  return <DialogShell {...props} variant="success" />;
}
export function ErrorDialog(props: Omit<Parameters<typeof DialogShell>[0], 'variant'>) {
  return <DialogShell {...props} variant="error" />;
}
export function ConfirmationDialog(props: Omit<Parameters<typeof DialogShell>[0], 'variant'>) {
  return <DialogShell {...props} variant="confirm" />;
}
export function DeleteConfirmationDialog(props: Omit<Parameters<typeof DialogShell>[0], 'variant'>) {
  return <DialogShell {...props} variant="delete" />;
}

export function LoadingDialog({ visible, message }: { visible: boolean; message?: string }) {
  const { colors, radius, spacing, shadow } = useAppTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={[styles.loadingCard, { backgroundColor: colors.card, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, padding: spacing.xl }, shadow('#000', 0.25, 10)]}>
          <ActivityIndicator size="large" color={colors.primary} />
          {message ? <Text style={[styles.loadingText, { color: colors.textSecondary }]}>{message}</Text> : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  card: { width: '100%', maxWidth: 400, alignItems: 'center' },
  iconBadge: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  title: { fontSize: 18, fontWeight: '800', textAlign: 'center', marginBottom: 6 },
  message: { fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 20 },
  buttonRow: { width: '100%', gap: 10, marginTop: 4 },
  loadingCard: { alignItems: 'center', gap: 12, minWidth: 160 },
  loadingText: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
});
