import { getDialogController } from './dialogController';
import type { DialogButton } from './types';

export interface DialogOptions {
  title: string;
  message?: string;
  /** Defaults per variant: alert/success/error -> "OK", confirm -> "Confirm"/"Cancel", delete -> "Delete"/"Cancel". */
  confirmText?: string;
  cancelText?: string;
}

// The single, app-wide replacement for Alert.alert(). Every call renders
// through <DialogProvider> (mounted once near the root) instead of the OS's
// native alert, so every confirmation/success/error in the app shares one
// consistent look, animation, and behavior (backdrop, hardware back, etc).
export const dialogService = {
  /** Plain informational dialog with a single "OK" button. Resolves once dismissed. */
  alert(options: DialogOptions): Promise<void> {
    return new Promise((resolve) => {
      getDialogController().show({
        variant: 'info',
        title: options.title,
        message: options.message,
        dismissable: true,
        buttons: [{ text: options.confirmText ?? 'OK', onPress: resolve }],
      });
    });
  },

  /** Success dialog — same shape as alert() but with a distinct green check icon. */
  success(options: DialogOptions): Promise<void> {
    return new Promise((resolve) => {
      getDialogController().show({
        variant: 'success',
        title: options.title,
        message: options.message,
        dismissable: true,
        buttons: [{ text: options.confirmText ?? 'OK', onPress: resolve }],
      });
    });
  },

  /**
   * Error dialog — message should already be a friendly, user-facing string
   * (see friendlyError() helpers at call sites); never pass a raw
   * error.message/stack through here.
   */
  error(options: DialogOptions): Promise<void> {
    return new Promise((resolve) => {
      getDialogController().show({
        variant: 'error',
        title: options.title || 'Something Went Wrong',
        message: options.message,
        dismissable: true,
        buttons: [{ text: options.confirmText ?? 'OK', onPress: resolve }],
      });
    });
  },

  /** Two-button confirmation. Resolves true if confirmed, false if cancelled or dismissed. */
  confirm(options: DialogOptions & { destructive?: boolean }): Promise<boolean> {
    return new Promise((resolve) => {
      getDialogController().show({
        variant: options.destructive ? 'delete' : 'confirm',
        title: options.title,
        message: options.message,
        dismissable: false,
        buttons: [
          { text: options.cancelText ?? 'Cancel', style: 'cancel', onPress: () => resolve(false) },
          { text: options.confirmText ?? 'Confirm', style: options.destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
        ],
      });
    });
  },

  /** Preset destructive confirmation for delete actions — red confirm button, delete icon. */
  confirmDelete(options: DialogOptions & { itemName?: string }): Promise<boolean> {
    const message = options.message ?? (options.itemName ? `This will permanently delete ${options.itemName}. This cannot be undone.` : 'This cannot be undone.');
    return new Promise((resolve) => {
      getDialogController().show({
        variant: 'delete',
        title: options.title,
        message,
        dismissable: false,
        buttons: [
          { text: options.cancelText ?? 'Cancel', style: 'cancel', onPress: () => resolve(false) },
          { text: options.confirmText ?? 'Delete', style: 'destructive', onPress: () => resolve(true) },
        ],
      });
    });
  },

  /**
   * Fully custom button set, for the rare case that isn't a plain
   * alert/confirm (e.g. "Take Photo / Choose from Library / Cancel").
   * Resolves once any button is pressed; the buttons' own onPress callbacks
   * carry the actual branching, same as the old Alert.alert usage.
   */
  custom(options: { title: string; message?: string; variant?: 'info' | 'confirm'; buttons: DialogButton[]; dismissable?: boolean }): Promise<void> {
    return new Promise((resolve) => {
      getDialogController().show({
        variant: options.variant ?? 'confirm',
        title: options.title,
        message: options.message,
        dismissable: options.dismissable ?? true,
        buttons: options.buttons.map((b) => ({ ...b, onPress: () => { b.onPress?.(); resolve(); } })),
      });
    });
  },

  hide(): void {
    getDialogController().hide();
  },

  loading: {
    show(message?: string): void {
      getDialogController().showLoading(message);
    },
    hide(): void {
      getDialogController().hideLoading();
    },
  },
};
