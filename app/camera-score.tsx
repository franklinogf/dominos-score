import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { scanTiles, sumTiles, TileScanError, type Tile } from '@/lib/tile-scan';
import { useGame } from '@/stores/use-game';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { impactAsync, ImpactFeedbackStyle } from 'expo-haptics';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Camera,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  XIcon,
} from 'lucide-react-native';
import { useColorScheme } from 'nativewind';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const MAX_IMAGE_WIDTH = 1280;

type Step =
  | { kind: 'capture' }
  | { kind: 'analyzing' }
  | { kind: 'review' }
  | { kind: 'error'; message: string };

export default function CameraScoreScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { playerId } = useLocalSearchParams<{ playerId: string }>();
  const player = useGame((state) =>
    state.players.find((p) => p.id === playerId),
  );
  const addScoreToPlayer = useGame((state) => state.addScoreToPlayer);
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [step, setStep] = useState<Step>({ kind: 'capture' });
  const [tiles, setTiles] = useState<Tile[]>([]);
  const { colorScheme } = useColorScheme();
  const iconColor = colorScheme === 'dark' ? '#fff' : '#000';

  useEffect(() => () => abortRef.current?.abort(), []);

  const close = () => {
    abortRef.current?.abort();
    router.back();
  };

  const takePhoto = async () => {
    if (!cameraRef.current) return;
    impactAsync(ImpactFeedbackStyle.Light);
    setStep({ kind: 'analyzing' });
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 1 });
      const context = ImageManipulator.manipulate(photo.uri);
      if (photo.width > MAX_IMAGE_WIDTH) {
        context.resize({ width: MAX_IMAGE_WIDTH });
      }
      const rendered = await context.renderAsync();
      const image = await rendered.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.7,
        base64: true,
      });
      if (!image.base64) throw new TileScanError('No image data', 'invalid');

      abortRef.current = new AbortController();
      const result = await scanTiles(image.base64, {
        signal: abortRef.current.signal,
      });
      setTiles(result.tiles);
      setStep({ kind: 'review' });
      impactAsync(ImpactFeedbackStyle.Medium);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      setStep({ kind: 'error', message: errorMessage(error) });
    }
  };

  const errorMessage = (error: unknown) => {
    if (error instanceof TileScanError) {
      switch (error.kind) {
        case 'config':
          return t(($) => $.cameraScore.errorConfig);
        case 'network':
          return t(($) => $.cameraScore.errorNetwork);
        default:
          return t(($) => $.cameraScore.errorServer);
      }
    }
    return t(($) => $.cameraScore.errorServer);
  };

  const updatePip = (tileIndex: number, side: 0 | 1, delta: 1 | -1) => {
    setTiles((current) =>
      current.map((tile, i) => {
        if (i !== tileIndex) return tile;
        const next: Tile = [...tile];
        next[side] = (tile[side] + delta + 7) % 7;
        return next;
      }),
    );
  };

  const removeTile = (tileIndex: number) => {
    setTiles((current) => current.filter((_, i) => i !== tileIndex));
  };

  const addTile = () => setTiles((current) => [...current, [0, 0]]);

  const total = sumTiles(tiles);

  const confirm = () => {
    if (!player || total <= 0) return;
    impactAsync(ImpactFeedbackStyle.Medium);
    addScoreToPlayer(player, total);
    router.back();
  };

  const header = (
    <View className="flex-row items-center justify-between border-b border-border p-4">
      <Text className="mr-2 flex-1 text-xl font-bold text-foreground">
        {player
          ? t(($) => $.cameraScore.titleFor, { name: player.name })
          : t(($) => $.cameraScore.title)}
      </Text>
      <Pressable onPress={close} className="p-2" accessibilityRole="button">
        <XIcon size={24} color={iconColor} />
      </Pressable>
    </View>
  );

  if (!player) {
    return (
      <SafeAreaView className="flex-1 bg-background">
        {header}
        <View className="flex-1 items-center justify-center p-6">
          <Text className="text-center text-muted-foreground">
            {t(($) => $.cameraScore.playerNotFound)}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!permission) {
    return (
      <SafeAreaView className="flex-1 bg-background">{header}</SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView className="flex-1 bg-background">
        {header}
        <View className="flex-1 items-center justify-center gap-4 p-6">
          <Text className="text-center text-foreground">
            {t(($) => $.cameraScore.permissionMessage)}
          </Text>
          <Button onPress={requestPermission}>
            <Text>{t(($) => $.cameraScore.grantPermission)}</Text>
          </Button>
        </View>
      </SafeAreaView>
    );
  }

  if (step.kind === 'review') {
    return (
      <SafeAreaView className="flex-1 bg-background">
        {header}
        <ScrollView className="flex-1" contentContainerClassName="gap-3 p-4">
          <Text className="text-muted-foreground">
            {tiles.length > 0
              ? t(($) => $.cameraScore.reviewHint)
              : t(($) => $.cameraScore.noTilesFound)}
          </Text>
          {tiles.map((tile, index) => (
            <View
              key={index}
              className="flex-row items-center gap-3 rounded-lg bg-card p-3"
            >
              <PipStepper
                value={tile[0]}
                onChange={(delta) => updatePip(index, 0, delta)}
                iconColor={iconColor}
              />
              <Text className="text-xl text-muted-foreground">|</Text>
              <PipStepper
                value={tile[1]}
                onChange={(delta) => updatePip(index, 1, delta)}
                iconColor={iconColor}
              />
              <Text className="ml-auto text-lg font-bold text-foreground">
                {tile[0] + tile[1]}
              </Text>
              <Pressable
                onPress={() => removeTile(index)}
                className="p-2"
                accessibilityLabel={t(($) => $.common.delete)}
              >
                <Trash2 size={20} color="#ef4444" />
              </Pressable>
            </View>
          ))}
          <Button variant="outline" onPress={addTile}>
            <Plus size={16} color={iconColor} />
            <Text>{t(($) => $.cameraScore.addTile)}</Text>
          </Button>
        </ScrollView>
        <View className="gap-3 border-t border-border p-4">
          <Text className="text-center text-2xl font-bold text-foreground">
            {t(($) => $.cameraScore.total, { total })}
          </Text>
          <View className="flex-row gap-3">
            <Button
              className="flex-1"
              variant="outline"
              onPress={() => setStep({ kind: 'capture' })}
            >
              <RotateCcw size={16} color={iconColor} />
              <Text>{t(($) => $.cameraScore.retake)}</Text>
            </Button>
            <Button className="flex-1" onPress={confirm} disabled={total <= 0}>
              <Text>{t(($) => $.cameraScore.addPoints, { total })}</Text>
            </Button>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      {header}
      <View className="flex-1">
        <CameraView ref={cameraRef} style={{ flex: 1 }} facing="back" />
        {step.kind === 'analyzing' && (
          <View className="absolute inset-0 items-center justify-center gap-3 bg-black/60">
            <ActivityIndicator size="large" color="#fff" />
            <Text className="text-white">
              {t(($) => $.cameraScore.analyzing)}
            </Text>
          </View>
        )}
      </View>
      <View className="gap-3 p-4">
        <Text className="text-center text-muted-foreground">
          {step.kind === 'error'
            ? step.message
            : t(($) => $.cameraScore.captureHint)}
        </Text>
        <Button
          size="lg"
          onPress={takePhoto}
          disabled={step.kind === 'analyzing'}
        >
          <Camera size={20} color={colorScheme === 'dark' ? '#000' : '#fff'} />
          <Text>
            {step.kind === 'error'
              ? t(($) => $.cameraScore.tryAgain)
              : t(($) => $.cameraScore.takePhoto)}
          </Text>
        </Button>
      </View>
    </SafeAreaView>
  );
}

function PipStepper({
  value,
  onChange,
  iconColor,
}: {
  value: number;
  onChange: (delta: 1 | -1) => void;
  iconColor: string;
}) {
  return (
    <View className="flex-row items-center gap-1">
      <Pressable onPress={() => onChange(-1)} className="rounded bg-muted p-1">
        <Minus size={16} color={iconColor} />
      </Pressable>
      <Text className="w-6 text-center text-lg font-semibold text-foreground">
        {value}
      </Text>
      <Pressable onPress={() => onChange(1)} className="rounded bg-muted p-1">
        <Plus size={16} color={iconColor} />
      </Pressable>
    </View>
  );
}
