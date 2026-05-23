import { PartySize } from '@/components/party-size';
import { PlayersForm } from '@/components/players-form';
import { WinningLimit } from '@/components/points-selection';
import { ResumeGameBanner } from '@/components/resume-game-banner';
import { TournamentSwitch } from '@/components/tournament-switch';
import { Text } from '@/components/ui/text';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

import { SafeAreaView } from 'react-native-safe-area-context';

function SetupSection({ children }: { children: ReactNode }) {
  return (
    <View className="mx-4 mb-3 rounded-lg border border-border bg-card p-4">
      {children}
    </View>
  );
}

export default function Index() {
  const { t } = useTranslation();

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-1">
        <View className="pt-4 px-4">
          <Text variant="h1" className="text-center mb-6">
            {t(($) => $.game.title)}
          </Text>
        </View>
        <KeyboardAwareScrollView
          className="w-full"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          enableOnAndroid
          extraScrollHeight={Platform.OS === 'ios' ? 0 : 20} // tweak if needed
          contentContainerStyle={{
            paddingBottom: Platform.OS === 'ios' ? 100 : 150,
          }}
        >
          <SetupSection>
            <TournamentSwitch />
          </SetupSection>
          <ResumeGameBanner />
          <SetupSection>
            <PartySize />
          </SetupSection>
          <SetupSection>
            <WinningLimit />
          </SetupSection>
          <PlayersForm />
        </KeyboardAwareScrollView>
      </View>
    </SafeAreaView>
  );
}
