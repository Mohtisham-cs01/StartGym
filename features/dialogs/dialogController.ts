import type { DialogController } from './types';

// Module-level singleton so dialogService (callable from anywhere — plain
// utility files like utils/imagePicker.ts, not just components) can trigger
// UI owned by <DialogProvider>, which registers itself here once mounted
// near the root. Mirrors how a global toast/modal manager is normally wired
// in React Native — the actual rendering still lives entirely inside the
// React tree via DialogProvider's own state; this is just the address book.
let controller: DialogController | null = null;

export function registerDialogController(impl: DialogController | null) {
  controller = impl;
}

export function getDialogController(): DialogController {
  if (!controller) {
    throw new Error('DialogProvider is not mounted yet — dialogService was called before the app root rendered.');
  }
  return controller;
}
