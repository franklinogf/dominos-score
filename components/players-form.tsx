import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { addNewGame } from '@/db/actions/game';
import { GameType } from '@/lib/enums';
import { Player } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useGame } from '@/stores/use-game';
import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Play } from 'lucide-react-native';
import { useCallback, useMemo, useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { z } from 'zod';
// Create dynamic schema based on game size

export function PlayersForm() {
  const { t } = useTranslation();
  const gameSize = useGame((state) => state.gameSize);
  const players = useGame((state) => state.players);
  const addPlayers = useGame((state) => state.addPlayers);
  const createPlayersSchema = useCallback(
    (gameSize: number) => {
      const playerFields = Array.from({ length: gameSize }, (_, index) => [
        `player${index}`,
        z
          .string()
          .min(
            1,
            t(($) => $.players.nameRequired, {
              number: index + 1,
            }),
          )
          .max(
            10,
            t(($) => $.players.nameMaxLength),
          ),
      ]);

      return z
        .object(Object.fromEntries(playerFields))
        .superRefine((data, ctx) => {
          const seenNames = new Map<string, string>();
          const reportedFields = new Set<string>();

          Object.entries(data as Record<string, string>).forEach(
            ([fieldName, name]) => {
              const normalizedName = name.trim().toLowerCase();
              if (!normalizedName) return;

              const firstFieldName = seenNames.get(normalizedName);
              if (firstFieldName) {
                [firstFieldName, fieldName].forEach((duplicateFieldName) => {
                  if (reportedFields.has(duplicateFieldName)) return;
                  reportedFields.add(duplicateFieldName);
                  ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: t(($) => $.players.playerNameExists),
                    path: [duplicateFieldName],
                  });
                });
                return;
              }

              seenNames.set(normalizedName, fieldName);
            },
          );
        });
    },
    [t],
  );
  const schema = useMemo(
    () => createPlayersSchema(gameSize),
    [gameSize, createPlayersSchema],
  );
  const tournamentMode = useGame((state) => state.tournamentMode);
  const inputRef = useRef<TextInput[]>([]);
  const winningLimit = useGame((state) => state.winningLimit);
  const {
    control,
    formState: { errors },
    handleSubmit,
  } = useForm({
    resolver: zodResolver(schema) as any,
    defaultValues: Object.fromEntries(
      Array.from({ length: gameSize }, (_, index) => [
        `player${index}`,
        players[index]?.name || '',
      ]),
    ) as Record<string, string>,
  });

  const playersData = Array.from({ length: gameSize }, (_, index) => ({
    index,
    fieldName: `player${index}` as const,
  }));
  const type = tournamentMode ? GameType.TOURNAMENT : GameType.NORMAL;

  const onSubmit = async (data: Record<string, string>) => {
    try {
      const playersNames = Object.entries(data).map(([_, name]) => name.trim());
      const result = await addNewGame(
        {
          gameSize,
          type,
          winningLimit,
        },
        playersNames,
      );

      if (result === undefined) {
        Alert.alert(
          t(($) => $.common.error),
          t(($) => $.errors.gameCreationFailed),
        );
        return;
      }
      const { game, players } = result;

      const newPlayers: Player[] = players.map((p) => ({
        id: String(p.id),
        name: p.name,
        score: [],
        isPlaying: tournamentMode ? false : true,
        wins: 0,
        losses: 0,
      }));

      addPlayers(newPlayers);
      if (tournamentMode) {
        router.push({ pathname: '/modal', params: { gameId: game.id } });
      } else {
        router.replace({ pathname: '/game', params: { gameId: game.id } });
      }
    } catch (error) {
      console.error('Error creating game:', error);
      Alert.alert(
        t(($) => $.common.error),
        t(($) => $.errors.gameCreationFailed) + '| ' + error,
      );
    }
  };

  return (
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
      <View className="mx-4 rounded-lg border border-border bg-card p-4">
        <Text variant="large" className="mb-4">
          {t(($) => $.game.players)}
        </Text>
        <View
          className={cn(
            'w-full flex-row flex-wrap',
            gameSize > 3 ? 'justify-between' : 'justify-center',
          )}
        >
          {playersData.map((item) => (
            <View
              key={item.index}
              className={cn('mb-4 px-1', {
                'w-1/2': gameSize > 3,
                'w-full': gameSize <= 3,
              })}
            >
              <Label
                htmlFor={`player-name-${item.index}`}
                className="font-bold text-xl mb-2"
              >
                {t(($) => $.players.playerNumber, {
                  number: item.index + 1,
                })}
              </Label>
              <Controller
                control={control}
                name={item.fieldName}
                render={({ field: { onChange, value } }) => (
                  <Input
                    ref={(el) => {
                      if (el) {
                        inputRef.current[item.index] = el;
                      }
                    }}
                    returnKeyType={
                      item.index === gameSize - 1 ? 'done' : 'next'
                    }
                    onSubmitEditing={() => {
                      if (item.index < gameSize - 1) {
                        inputRef.current[item.index + 1]?.focus();
                      } else {
                        inputRef.current[item.index]?.blur();
                      }
                    }}
                    autoCorrect={false}
                    spellCheck={false}
                    autoComplete="off"
                    id={`player-name-${item.index}`}
                    value={value}
                    onChangeText={onChange}
                    placeholder={t(($) => $.players.enterPlayerName, {
                      number: item.index + 1,
                    })}
                  />
                )}
              />
              {errors[item.fieldName] && (
                <Text className="text-destructive text-sm mt-1.5">
                  {errors[item.fieldName]?.message}
                </Text>
              )}
            </View>
          ))}
        </View>
      </View>
      <View className="px-4 pb-2 pt-4">
        <Button onPress={handleSubmit(onSubmit)} size="lg">
          <Icon as={Play} className="text-primary-foreground" size={18} />
          <Text>
            {tournamentMode
              ? t(($) => $.game.startTournament)
              : t(($) => $.game.startGame)}
          </Text>
        </Button>
      </View>
    </KeyboardAwareScrollView>
  );
}
