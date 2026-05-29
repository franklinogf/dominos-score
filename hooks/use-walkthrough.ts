import {
  getHintShownSetting,
  setHintShownSetting,
} from '@/db/actions/settings';
import { useEffect, useState } from 'react';

const TOTAL_STEPS = 5;

export function useWalkthrough() {
  const [isVisible, setIsVisible] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    getHintShownSetting().then((shown) => {
      if (!shown) setIsVisible(true);
    });
  }, []);

  const dismiss = async () => {
    await setHintShownSetting(true);
    setIsVisible(false);
  };

  return {
    isVisible,
    currentStep,
    totalSteps: TOTAL_STEPS,
    next: () =>
      currentStep >= TOTAL_STEPS - 1
        ? dismiss()
        : setCurrentStep((s) => s + 1),
    skip: () => dismiss(),
  };
}
