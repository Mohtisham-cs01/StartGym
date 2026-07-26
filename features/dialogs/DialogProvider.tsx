import { useEffect, useRef, useState } from 'react';
import { registerDialogController } from './dialogController';
import type { DialogRequest } from './types';
import {
  AlertDialog, ConfirmationDialog, DeleteConfirmationDialog, ErrorDialog, LoadingDialog, SuccessDialog,
} from './DialogViews';

// Mount once near the app root (see app/_layout.tsx). Owns the actual dialog
// state; dialogService (features/dialogs/dialogService.ts) is how the rest
// of the app — including plain non-component files — reaches it, via the
// module-level controller registered below.
//
// Only one confirm/alert-style dialog is shown at a time, matching
// Alert.alert's own behavior — a second call while one is open replaces it
// rather than queuing, since nothing in this app fires two at once in
// practice. The loading dialog is tracked separately so it can be shown
// underneath/alongside a later success/error dialog (e.g. "Restoring…" then
// immediately "Restore Complete").
export function DialogProvider({ children }: { children: React.ReactNode }) {
  const [dialog, setDialog] = useState<DialogRequest | null>(null);
  const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
  const nextId = useRef(0);

  useEffect(() => {
    registerDialogController({
      show(request) {
        nextId.current += 1;
        setDialog({ ...request, id: nextId.current });
      },
      hide() {
        setDialog(null);
      },
      showLoading(message) {
        setLoadingMessage(message ?? '');
      },
      hideLoading() {
        setLoadingMessage(null);
      },
    });
    return () => registerDialogController(null);
  }, []);

  const dismiss = () => {
    if (!dialog) return;
    // Backdrop/back-button dismissal only reaches here when the dialog was
    // opened as `dismissable` — treat it as pressing the first ("cancel" or
    // sole "OK") button so callers always get a resolved promise.
    dialog.buttons[0]?.onPress?.();
    setDialog(null);
  };

  const runButton = (index: number) => {
    if (!dialog) return;
    dialog.buttons[index]?.onPress?.();
    setDialog(null);
  };

  const props = dialog
    ? {
        visible: true,
        title: dialog.title,
        message: dialog.message,
        dismissable: dialog.dismissable,
        onDismiss: dismiss,
        buttons: dialog.buttons.map((b, i) => ({ ...b, onPress: () => runButton(i) })),
      }
    : { visible: false, title: '', buttons: [], dismissable: false, onDismiss: () => {} };

  const Variant = !dialog ? null
    : dialog.variant === 'success' ? SuccessDialog
    : dialog.variant === 'error' ? ErrorDialog
    : dialog.variant === 'delete' ? DeleteConfirmationDialog
    : dialog.variant === 'confirm' ? ConfirmationDialog
    : AlertDialog;

  return (
    <>
      {children}
      {Variant && <Variant {...props} />}
      <LoadingDialog visible={loadingMessage !== null} message={loadingMessage || undefined} />
    </>
  );
}
