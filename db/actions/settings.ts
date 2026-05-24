import { getSetting, updateSetting } from '../querys/settings';

import { defaultSettings, ThemeOption } from '@/lib/constants';

export async function getLongPressScoreSetting(): Promise<number> {
  const settingValue = await getSetting('longPressScore');
  return settingValue ? Number(settingValue) : defaultSettings.longPressScore;
}
export async function setLongPressScoreSetting(value: number): Promise<void> {
  await updateSetting('longPressScore', value.toString());
}

export async function getDoublePressScoreSetting(): Promise<number> {
  const value = await getSetting('doublePressScore');
  return value ? Number(value) : defaultSettings.doublePressScore;
}
export async function setDoublePressScoreSetting(value: number): Promise<void> {
  await updateSetting('doublePressScore', value.toString());
}

export async function getTrioModeSetting(): Promise<boolean> {
  const value = await getSetting('trioMode');
  return value ? value === true.toString() : defaultSettings.trioMode;
}

export async function setTrioModeSetting(value: boolean): Promise<void> {
  await updateSetting('trioMode', value.toString());
}

export async function getMultiLoseSetting(): Promise<boolean> {
  const value = await getSetting('multiLose');
  return value ? value === true.toString() : defaultSettings.multiLose;
}
export async function setMultiLoseSetting(value: boolean): Promise<void> {
  await updateSetting('multiLose', value.toString());
}

export async function getThemeSetting(): Promise<ThemeOption> {
  const value = await getSetting('theme');
  if (value && ['light', 'dark', 'system'].includes(value)) {
    return value as ThemeOption;
  }
  return defaultSettings.theme;
}

export async function setThemeSetting(value: ThemeOption): Promise<void> {
  await updateSetting('theme', value);
}

export async function getHintShownSetting(): Promise<boolean> {
  const value = await getSetting('hintShown');
  return value ? value === true.toString() : defaultSettings.hintShown;
}

export async function setHintShownSetting(value: boolean): Promise<void> {
  await updateSetting('hintShown', value.toString());
}
