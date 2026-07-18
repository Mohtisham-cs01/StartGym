import { Alert, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 0.5,
};

async function launchCamera(): Promise<string | null> {
  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert(
      'Camera Permission Needed',
      'Please enable camera access for LiftDesk in your device settings to take a photo.'
    );
    return null;
  }
  const result = await ImagePicker.launchCameraAsync(PICKER_OPTIONS);
  return result.canceled ? null : result.assets[0].uri;
}

async function launchGallery(): Promise<string | null> {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert(
      'Photo Library Permission Needed',
      'Please enable photo library access for LiftDesk in your device settings to choose a photo.'
    );
    return null;
  }
  const result = await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
  return result.canceled ? null : result.assets[0].uri;
}

// Presents a Camera / Gallery choice and returns the picked photo URI, or null if cancelled/denied.
export function pickMemberPhoto(): Promise<string | null> {
  return new Promise((resolve) => {
    if (Platform.OS === 'web') {
      launchGallery().then(resolve);
      return;
    }
    Alert.alert('Add Photo', 'Choose a source', [
      { text: 'Take Photo', onPress: () => launchCamera().then(resolve) },
      { text: 'Choose from Library', onPress: () => launchGallery().then(resolve) },
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
    ]);
  });
}
