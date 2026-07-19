import 'expo-dev-client';

// Polyfill DOMException — required by some libs but Hermes has a read-only stub
try {
  if (typeof global.DOMException === 'undefined') {
    global.DOMException = class DOMException extends Error {
      constructor(message, name) {
        super(message);
        this.name = name || 'Error';
      }
    };
  }
} catch (e) {
  // Hermes may have a read-only DOMException stub; safe to ignore
}

require('expo-router/entry');
