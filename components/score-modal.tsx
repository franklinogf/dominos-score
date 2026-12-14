import { InputField } from '@/components/input-field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Text } from '@/components/ui/text';
import { useGame } from '@/stores/use-game';
import { useScoreModal } from '@/stores/use-score-modal';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { Camera } from 'lucide-react-native';
import { useColorScheme } from 'nativewind';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { z } from 'zod';

export function ScoreModal() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const { isOpen, close, playerId } = useScoreModal();
  const addScoreToPlayer = useGame((state) => state.addScoreToPlayer);
  const schema = z.object({
    score: z.coerce.number().min(
      1,
      t(($) => $.validation.min, {
        field: t(($) => $.game.score),
        value: 1,
      }),
    ),
  });
  const {
    control,
    formState: { errors, isSubmitting },
    reset,
    handleSubmit,
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      score: '',
    },
  });

  const players = useGame((state) => state.players);
  const player = players.find((p) => p.id === playerId);
  if (!player) return null;

  const onSubmit = (data: z.infer<typeof schema>) => {
    addScoreToPlayer(player, data.score);
    close();
    reset({ score: '' });
  };

  const onClose = () => {
    close();
    reset({ score: '' });
  };

  const onOpenCamera = () => {
    onClose();
    router.push({ pathname: '/camera-score', params: { playerId: player.id } });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="min-w-full">
        <DialogHeader>
          <DialogTitle>
            <Text variant="large">{t(($) => $.game.addScore)}</Text>
          </DialogTitle>
        </DialogHeader>
        <InputField
          autoFocus
          name="score"
          control={control}
          label={t(($) => $.game.enterScoreFor, {
            name: player.name,
          })}
          error={errors.score?.message}
          keyboardType="number-pad"
          labelClassName="font-bold text-xl mb-2"
        />
        <View className="mt-4 flex-row justify-end">
          <Button className="mr-auto" variant="outline" onPress={onOpenCamera}>
            <Camera
              size={16}
              color={colorScheme === 'dark' ? '#fff' : '#000'}
            />
            <Text>{t(($) => $.cameraScore.openCamera)}</Text>
          </Button>
          <Button className="mr-2" variant="outline" onPress={onClose}>
            <Text>{t(($) => $.common.cancel)}</Text>
          </Button>
          <Button onPress={handleSubmit(onSubmit)} disabled={isSubmitting}>
            <Text>{t(($) => $.game.add)}</Text>
          </Button>
        </View>
      </DialogContent>
    </Dialog>
  );
}
