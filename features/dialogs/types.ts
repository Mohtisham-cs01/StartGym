export type DialogVariant = 'info' | 'confirm' | 'success' | 'error' | 'delete';

export interface DialogButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export interface DialogRequest {
  id: number;
  variant: DialogVariant;
  title: string;
  message?: string;
  buttons: DialogButton[];
  /** Whether tapping the backdrop dismisses this dialog (treated as cancel). */
  dismissable: boolean;
}

export interface DialogController {
  show: (request: Omit<DialogRequest, 'id'>) => void;
  hide: () => void;
  showLoading: (message?: string) => void;
  hideLoading: () => void;
}
