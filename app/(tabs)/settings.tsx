import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  getDoublePressScoreSetting,
  getLongPressScoreSetting,
  getMultiLoseSetting,
  getThemeSetting,
  getTrioModeSetting,
  setDoublePressScoreSetting,
  setLongPressScoreSetting,
  setMultiLoseSetting,
  setThemeSetting,
  setTrioModeSetting,
} from '@/db/actions/settings';
import { THEME_OPTIONS, ThemeOption } from '@/lib/constants';
import { useGame } from '@/stores/use-game';
import { Host, Switch } from '@expo/ui';
import { zodResolver } from '@hookform/resolvers/zod';
import { impactAsync, ImpactFeedbackStyle } from 'expo-haptics';
import * as StoreReview from 'expo-store-review';
import type { LucideIcon } from 'lucide-react-native';
import {
  Download,
  Gamepad2,
  Moon,
  Palette,
  Save,
  Smartphone,
  Star,
  Sun,
  Zap,
} from 'lucide-react-native';
import { useColorScheme } from 'nativewind';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  useColorScheme as useSystemColorScheme,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { z } from 'zod';

interface FieldGroupProps {
  id: string;
  label: string;
  description?: string;
  children: ReactNode;
}

function FieldGroup({ id, label, description, children }: FieldGroupProps) {
  return (
    <View className="mb-5">
      <View className="mb-3">
        <Label htmlFor={id} className="text-base font-medium">
          {label}
        </Label>
        {description && <Text variant="muted">{description}</Text>}
      </View>
      {children}
    </View>
  );
}

function SettingsSection({
  title,
  icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <View className="mb-4 rounded-lg border border-border bg-card p-4">
      <View className="mb-4 flex-row items-center gap-2">
        <Icon as={icon} className="text-primary" size={18} />
        <Text variant="large">{title}</Text>
      </View>
      {children}
    </View>
  );
}

const numericScoreField = (
  required: string,
  invalid: string,
  positive: string,
  max: string,
) =>
  z
    .string()
    .min(1, required) // handles empty input
    .refine((val) => !isNaN(Number(val)), {
      message: invalid,
    })
    .transform(Number)
    .refine((val) => val > 0, {
      message: positive,
    })
    .refine((val) => val <= 999, {
      message: max,
    });

const ANDROID_PACKAGE_ID = 'com.franklinogf.dominosscore';
const ANDROID_MARKET_URL = `market://details?id=${ANDROID_PACKAGE_ID}`;
const ANDROID_PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE_ID}`;
const ANDROID_TAB_CLEARANCE = 112;
const IOS_TAB_CLEARANCE = 32;
const MIN_BOTTOM_PADDING = 12;

export default function Settings() {
  const insets = useSafeAreaInsets();
  const [isLoading, setIsLoading] = useState(true);
  const setTrioMode = useGame((state) => state.setTrioMode);
  const setMultiLose = useGame((state) => state.setMultiLose);
  const { t } = useTranslation();
  const { setColorScheme } = useColorScheme();
  const systemColorScheme = useSystemColorScheme();

  const settingsSchema = z.object({
    longPressScore: numericScoreField(
      t(($) => $.settings.longPressScoreRequired),
      t(($) => $.settings.longPressScoreInvalid),
      t(($) => $.settings.longPressScorePositive),
      t(($) => $.settings.longPressScoreMax),
    ),
    doublePressScore: numericScoreField(
      t(($) => $.settings.doublePressScoreRequired),
      t(($) => $.settings.longPressScoreInvalid),
      t(($) => $.settings.longPressScorePositive),
      t(($) => $.settings.longPressScoreMax),
    ),
    trioMode: z.boolean(),
    multiLose: z.boolean(),
    theme: z.enum(THEME_OPTIONS),
  });

  type FormInput = z.input<typeof settingsSchema>; // strings
  type FormOutput = z.output<typeof settingsSchema>; // numbers

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<FormInput, any, FormOutput>({
    resolver: zodResolver(settingsSchema),
  });

  const applyTheme = useCallback(
    (theme: ThemeOption) => {
      if (theme === 'system') {
        setColorScheme(
          systemColorScheme === 'unspecified' ? 'light' : systemColorScheme,
        );
      } else {
        setColorScheme(theme);
      }
    },
    [setColorScheme, systemColorScheme],
  );

  useEffect(() => {
    console.log('Loading settings...');

    const loadSettings = async () => {
      try {
        const longPressScore = await getLongPressScoreSetting();
        const doublePressScore = await getDoublePressScoreSetting();
        const trioMode = await getTrioModeSetting();
        const multiLose = await getMultiLoseSetting();
        const theme = await getThemeSetting();

        setValue('longPressScore', longPressScore.toString());
        setValue('doublePressScore', doublePressScore.toString());
        setValue('trioMode', trioMode);
        setValue('multiLose', multiLose);
        setValue('theme', theme);

        setIsLoading(false);
      } catch (error) {
        console.error('Failed to load settings:', error);
        Alert.alert(
          t(($) => $.common.error),
          t(($) => $.settings.loadError),
        );
        setIsLoading(false);
      }
    };

    loadSettings();
  }, [setValue, t]);

  const onSubmit = async (data: FormOutput) => {
    impactAsync(ImpactFeedbackStyle.Light);

    try {
      // Convert data to string format for storage
      const settingsData = {
        longPressScore: data.longPressScore,
        doublePressScore: data.doublePressScore,
        trioMode: data.trioMode,
        multiLose: data.multiLose,
        theme: data.theme,
      };
      await setLongPressScoreSetting(settingsData.longPressScore);
      await setDoublePressScoreSetting(settingsData.doublePressScore);
      await setTrioModeSetting(settingsData.trioMode);
      await setMultiLoseSetting(settingsData.multiLose);
      await setThemeSetting(settingsData.theme);

      // Update game store with new trio mode setting
      setTrioMode(data.trioMode);
      setMultiLose(data.multiLose);
      // Apply theme
      applyTheme(data.theme);

      impactAsync(ImpactFeedbackStyle.Medium);
      Alert.alert(
        t(($) => $.settings.success),
        t(($) => $.settings.settingsSaved),
      );
      Keyboard.dismiss();
    } catch (error) {
      console.error('Failed to save settings:', error);
      impactAsync(ImpactFeedbackStyle.Heavy);
      Alert.alert(
        t(($) => $.common.error),
        t(($) => $.settings.settingsError),
      );
      Keyboard.dismiss();
    }
  };

  const handleRateApp = async () => {
    impactAsync(ImpactFeedbackStyle.Light);

    try {
      if (await StoreReview.isAvailableAsync()) {
        await StoreReview.requestReview();
        return;
      }
      await Linking.openURL(ANDROID_PLAY_STORE_URL);
    } catch (error) {
      console.error('Failed to open store for rating:', error);
      impactAsync(ImpactFeedbackStyle.Heavy);
      Alert.alert(
        t(($) => $.common.error),
        t(($) => $.settings.rateAppError),
      );
    }
  };

  const handleCheckForUpdates = async () => {
    impactAsync(ImpactFeedbackStyle.Light);

    try {
      const canOpenMarket = await Linking.canOpenURL(ANDROID_MARKET_URL);
      if (canOpenMarket) {
        await Linking.openURL(ANDROID_MARKET_URL);
        return;
      }

      await Linking.openURL(ANDROID_PLAY_STORE_URL);
    } catch (error) {
      console.error('Failed to open app store:', error);
      impactAsync(ImpactFeedbackStyle.Heavy);
      Alert.alert(
        t(($) => $.common.error),
        t(($) => $.settings.openStoreError),
      );
    }
  };

  const tabClearance = Platform.select({
    android: ANDROID_TAB_CLEARANCE,
    ios: IOS_TAB_CLEARANCE,
    default: 0,
  });
  const bottomPadding =
    Math.max(insets.bottom, MIN_BOTTOM_PADDING) + tabClearance;

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      className="flex-1 bg-background px-6 py-4"
    >
      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomPadding }}
      >
        <Text variant="h1" className="text-center mb-6">
          {t(($) => $.settings.title)}
        </Text>

        {isLoading ? (
          <Text className="text-center text-muted-foreground">
            {t(($) => $.common.loading)}
          </Text>
        ) : (
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            className="flex-1"
          >
            <SettingsSection
              title={t(($) => $.settings.scoringShortcuts)}
              icon={Zap}
            >
              <FieldGroup
                id="longPressScore"
                label={t(($) => $.settings.longPressScore)}
                description={t(($) => $.settings.longPressScoreDescription)}
              >
                <Controller
                  control={control}
                  name="longPressScore"
                  render={({ field: { onChange, value } }) => (
                    <Input
                      id="longPressScore"
                      value={value.toString()}
                      onChangeText={onChange}
                      placeholder={t(
                        ($) => $.settings.longPressScorePlaceholder,
                      )}
                      keyboardType="number-pad"
                      maxLength={3}
                    />
                  )}
                />

                {errors.longPressScore && (
                  <Text className="text-destructive text-sm mt-2">
                    {errors.longPressScore.message}
                  </Text>
                )}
              </FieldGroup>

              <FieldGroup
                id="doublePressScore"
                label={t(($) => $.settings.doublePressScore)}
                description={t(($) => $.settings.doublePressScoreDescription)}
              >
                <Controller
                  control={control}
                  name="doublePressScore"
                  render={({ field: { onChange, value } }) => (
                    <Input
                      id="doublePressScore"
                      value={value.toString()}
                      onChangeText={onChange}
                      placeholder={t(
                        ($) => $.settings.longPressScorePlaceholder,
                      )}
                      keyboardType="number-pad"
                      maxLength={3}
                    />
                  )}
                />
                {errors.doublePressScore && (
                  <Text className="text-destructive text-sm mt-2">
                    {errors.doublePressScore.message}
                  </Text>
                )}
              </FieldGroup>
            </SettingsSection>

            <SettingsSection
              title={t(($) => $.settings.gameRules)}
              icon={Gamepad2}
            >
              <FieldGroup
                id="trioMode"
                label={t(($) => $.settings.trioMode)}
                description={t(($) => $.settings.trioModeDescription)}
              >
                <Controller
                  control={control}
                  name="trioMode"
                  render={({ field: { onChange, value } }) => (
                    <View className="flex-row items-center justify-between gap-4">
                      <Text variant="default">
                        {value
                          ? t(($) => $.settings.enabled)
                          : t(($) => $.settings.disabled)}
                      </Text>
                      <Host matchContents>
                        <Switch value={value} onValueChange={onChange} />
                      </Host>
                    </View>
                  )}
                />
              </FieldGroup>
              <FieldGroup
                id="multiLose"
                label={t(($) => $.settings.multiLose)}
                description={t(($) => $.settings.multiLoseDescription)}
              >
                <Controller
                  control={control}
                  name="multiLose"
                  render={({ field: { onChange, value } }) => (
                    <View className="flex-row items-center justify-between gap-4">
                      <Text variant="default">
                        {value
                          ? t(($) => $.settings.enabled)
                          : t(($) => $.settings.disabled)}
                      </Text>
                      <Host matchContents>
                        <Switch value={value} onValueChange={onChange} />
                      </Host>
                    </View>
                  )}
                />
              </FieldGroup>
            </SettingsSection>

            <SettingsSection
              title={t(($) => $.settings.appearance)}
              icon={Palette}
            >
              <FieldGroup
                id="theme"
                label={t(($) => $.settings.theme)}
                description={t(($) => $.settings.themeDescription)}
              >
                <Controller
                  control={control}
                  name="theme"
                  render={({ field: { onChange, value } }) => (
                    <ScrollView
                      horizontal
                      bounces={false}
                      showsHorizontalScrollIndicator={false}
                    >
                    <ToggleGroup
                      type="single"
                      value={value}
                      onValueChange={(val) => {
                        if (val) {
                          impactAsync(ImpactFeedbackStyle.Light);
                          onChange(val as ThemeOption);
                        }
                      }}
                      className="justify-start"
                    >
                      <ToggleGroupItem
                        value="light"
                        aria-label={t(($) => $.settings.themeLight)}
                        className="flex-row items-center gap-2 px-4"
                      >
                        <Icon as={Sun} className="text-foreground" size={18} />
                        <Text>{t(($) => $.settings.themeLight)}</Text>
                      </ToggleGroupItem>
                      <ToggleGroupItem
                        value="dark"
                        aria-label={t(($) => $.settings.themeDark)}
                        className="flex-row items-center gap-2 px-4"
                      >
                        <Icon as={Moon} className="text-foreground" size={18} />
                        <Text>{t(($) => $.settings.themeDark)}</Text>
                      </ToggleGroupItem>
                      <ToggleGroupItem
                        value="system"
                        aria-label={t(($) => $.settings.themeSystem)}
                        className="flex-row items-center gap-2 px-4"
                      >
                        <Icon
                          as={Smartphone}
                          className="text-foreground"
                          size={18}
                        />
                        <Text>{t(($) => $.settings.themeSystem)}</Text>
                      </ToggleGroupItem>
                    </ToggleGroup>
                    </ScrollView>
                  )}
                />
              </FieldGroup>
            </SettingsSection>

            <Button
              onPress={handleSubmit(onSubmit)}
              disabled={!isDirty || isSubmitting}
              className="my-8"
            >
              <Icon as={Save} className="text-primary-foreground" size={17} />
              <Text>
                {isSubmitting
                  ? t(($) => $.settings.saving)
                  : t(($) => $.common.save)}
              </Text>
            </Button>

            {Platform.OS === 'android' && (
              <SettingsSection
                title={t(($) => $.settings.appUpdates)}
                icon={Download}
              >
                <FieldGroup
                  id="updates"
                  label={t(($) => $.settings.checkForUpdates)}
                  description={t(($) => $.settings.checkForUpdatesDescription)}
                >
                  <Button variant="outline" onPress={handleCheckForUpdates}>
                    <Icon as={Download} className="text-foreground" size={17} />
                    <Text>{t(($) => $.settings.checkForUpdates)}</Text>
                  </Button>
                </FieldGroup>
              </SettingsSection>
            )}

            <SettingsSection title={t(($) => $.settings.rateApp)} icon={Star}>
              <FieldGroup
                id="rateApp"
                label={t(($) => $.settings.rateApp)}
                description={t(($) => $.settings.rateAppDescription)}
              >
                <Button variant="outline" onPress={handleRateApp}>
                  <Icon as={Star} className="text-foreground" size={17} />
                  <Text>{t(($) => $.settings.openStoreToRate)}</Text>
                </Button>
              </FieldGroup>
            </SettingsSection>
          </KeyboardAvoidingView>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
