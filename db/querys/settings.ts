import { defaultSettings } from '@/lib/constants';
import AsyncStorage from '@react-native-async-storage/async-storage';

export async function getSetting(
  key: keyof typeof defaultSettings,
): Promise<string | null> {
  try {
    const value = await AsyncStorage.getItem(key);
    return value;
  } catch (e) {
    console.log('Error fetching setting:', e);
    return null;
  }
}

export async function updateSetting(
  key: keyof typeof defaultSettings,
  value: string,
) {
  try {
    await AsyncStorage.setItem(key, value);
  } catch (error) {
    console.error('Error updating setting ' + key + ':', error);
  }
}
