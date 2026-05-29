import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { NativeOnlyAnimatedView } from '@/components/ui/native-only-animated-view';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import {
  Clock,
  Gamepad2,
  Pointer,
  Settings,
  Users,
} from 'lucide-react-native';
import { Modal, Pressable, View } from 'react-native';
import { FadeIn, SlideInRight } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

const STEP_ICONS = [Gamepad2, Users, Pointer, Clock, Settings] as const;

interface WalkthroughModalProps {
  isVisible: boolean;
  currentStep: number;
  totalSteps: number;
  onNext: () => void;
  onSkip: () => void;
}

export function WalkthroughModal({
  isVisible,
  currentStep,
  totalSteps,
  onNext,
  onSkip,
}: WalkthroughModalProps) {
  const { t } = useTranslation();

  const stepTitles = [
    t($ => $.walkthrough.step1Title),
    t($ => $.walkthrough.step2Title),
    t($ => $.walkthrough.step3Title),
    t($ => $.walkthrough.step4Title),
    t($ => $.walkthrough.step5Title),
  ];

  const stepDescs = [
    t($ => $.walkthrough.step1Desc),
    t($ => $.walkthrough.step2Desc),
    t($ => $.walkthrough.step3Desc),
    t($ => $.walkthrough.step4Desc),
    t($ => $.walkthrough.step5Desc),
  ];

  const StepIcon = STEP_ICONS[currentStep];
  const isLastStep = currentStep === totalSteps - 1;

  return (
    <Modal visible={isVisible} transparent animationType="none">
      <NativeOnlyAnimatedView
        entering={FadeIn.duration(300)}
        className="flex-1 items-center justify-center bg-black/60 px-6"
      >
        <NativeOnlyAnimatedView
          key={currentStep}
          entering={SlideInRight.duration(250)}
          className="w-full gap-4 rounded-2xl bg-card p-6"
        >
          <View className="flex-row justify-end">
            <Pressable onPress={onSkip} hitSlop={12}>
              <Text className="text-muted-foreground">
                {t($ => $.walkthrough.skip)}
              </Text>
            </Pressable>
          </View>

          <View className="items-center py-2">
            <Icon as={StepIcon} size={52} className="text-primary" />
          </View>

          <Text className="text-center text-xl font-semibold">
            {stepTitles[currentStep]}
          </Text>

          <Text className="text-center text-muted-foreground">
            {stepDescs[currentStep]}
          </Text>

          <View className="flex-row justify-center gap-2 py-1">
            {Array.from({ length: totalSteps }).map((_, i) => (
              <View
                key={i}
                className={cn(
                  'h-2 w-2 rounded-full',
                  i === currentStep ? 'bg-primary' : 'bg-muted',
                )}
              />
            ))}
          </View>

          <Button onPress={onNext} className="w-full">
            <Text>
              {isLastStep
                ? t($ => $.walkthrough.done)
                : t($ => $.common.next)}
            </Text>
          </Button>
        </NativeOnlyAnimatedView>
      </NativeOnlyAnimatedView>
    </Modal>
  );
}
