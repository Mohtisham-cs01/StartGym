import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { dialogService } from '../features/dialogs';

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 0.5,
};

export const PHOTOS_DIR = `${FileSystem.documentDirectory}photos/`;

// Copies a picked image out of the OS's temporary picker cache into the app's
// own document directory so it survives cache clears and can be backed up.
async function persistPhoto(tempUri: string): Promise<string> {
  await FileSystem.makeDirectoryAsync(PHOTOS_DIR, { intermediates: true }).catch(() => {});
  const ext = tempUri.split('.').pop()?.split('?')[0] || 'jpg';
  const dest = `${PHOTOS_DIR}${Date.now()}.${ext}`;
  await FileSystem.copyAsync({ from: tempUri, to: dest });
  return dest;
}

async function launchCamera(): Promise<string | null> {
  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status !== 'granted') {
    await dialogService.alert({
      title: 'Camera Permission Needed',
      message: 'Please enable camera access for LiftDesk in your device settings to take a photo.',
    });
    return null;
  }
  const result = await ImagePicker.launchCameraAsync(PICKER_OPTIONS);
  return result.canceled ? null : persistPhoto(result.assets[0].uri);
}

async function launchGallery(): Promise<string | null> {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    await dialogService.alert({
      title: 'Photo Library Permission Needed',
      message: 'Please enable photo library access for LiftDesk in your device settings to choose a photo.',
    });
    return null;
  }
  const result = await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
  return result.canceled ? null : persistPhoto(result.assets[0].uri);
}

// Presents a Camera / Gallery choice and returns the picked photo URI, or null if cancelled/denied.
export function pickMemberPhoto(): Promise<string | null> {
  return new Promise((resolve) => {
    if (Platform.OS === 'web') {
      launchGallery().then(resolve);
      return;
    }
    dialogService.custom({
      title: 'Add Photo',
      message: 'Choose a source',
      buttons: [
        { text: 'Take Photo', onPress: () => setTimeout(() => launchCamera().then(resolve), 300) },
        { text: 'Choose from Library', onPress: () => setTimeout(() => launchGallery().then(resolve), 300) },
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
      ],
    });
  });
}
