import { Component, ReactNode } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

// Without this, any uncaught render-time error (a null-shape DB row, a bad
// prop, etc.) crashes the whole app to the native red/white error screen
// with no recovery path. This catches it and offers a way back in instead.
// Error boundaries must be class components — there is no hook equivalent.
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    console.error('Unhandled render error:', error, info.componentStack);
  }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      return (
        <View style={styles.container}>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.message}>
            LiftDesk hit an unexpected error. Your data is safe — it lives in the local database, not this screen.
          </Text>
          <Text style={styles.detail} numberOfLines={4}>{this.state.error.message}</Text>
          <TouchableOpacity style={styles.button} onPress={this.reset}>
            <Text style={styles.buttonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#101415' },
  title: { color: '#F5F5F5', fontSize: 20, fontWeight: '800', marginBottom: 8 },
  message: { color: '#A0A6A0', fontSize: 14, textAlign: 'center', marginBottom: 16 },
  detail: { color: '#6B7280', fontSize: 11, textAlign: 'center', marginBottom: 24 },
  button: { backgroundColor: '#D5F85C', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  buttonText: { color: '#000', fontWeight: '800', fontSize: 14 },
});
