import { InputField } from '@/components/input-field';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Text } from '@/components/ui/text';
import { addPlayerToGame, removeGame } from '@/db/actions/game';
import { getGameById } from '@/db/querys/game';
import { BIG_PARTY_SIZES } from '@/lib/constants';
import { buildRestoredGameState } from '@/lib/game-restore';
import { Player } from '@/lib/types';
import { useAddPlayerDialog } from '@/stores/use-add-player-dialog';
import { useGame } from '@/stores/use-game';
import { Host, Switch } from '@expo/ui';
import { zodResolver } from '@hookform/resolvers/zod';
import { impactAsync, ImpactFeedbackStyle } from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { Trash2Icon } from 'lucide-react-native';
import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';

const MAX_PLAYERS = parseInt(BIG_PARTY_SIZES[BIG_PARTY_SIZES.length - 1], 10);

export default function TournamentModal() {
  const { t } = useTranslation();
  const players = useGame((state) => state.players);
  const endGame = useGame((state) => state.endGame);
  const trioMode = useGame((state) => state.trioMode);
  const currentGameId = useGame((state) => state.currentGameId);
  const currentRoundNumber = useGame((state) => state.currentRoundNumber);
  const restoreGame = useGame((state) => state.restoreGame);
  const { gameId } = useLocalSearchParams<{ gameId?: string }>();
  const routeGameId = gameId ? Number(gameId) : currentGameId;

  useEffect(() => {
    const hydrateGame = async () => {
      if (!routeGameId || Number.isNaN(routeGameId)) {
        router.replace('/');
        return;
      }

      if (currentGameId === routeGameId && players.length > 0) {
        return;
      }

      const game = await getGameById(routeGameId);
      if (!game || game.endedAt) {
        router.replace('/');
        return;
      }

      restoreGame(routeGameId, buildRestoredGameState(game, trioMode));
    };

    hydrateGame();
  }, [currentGameId, players.length, restoreGame, routeGameId, trioMode]);

  const maxActivePlayers = trioMode ? 3 : 4;
  const minActivePlayers = trioMode ? 3 : 2;

  const activePlayersCount = players.filter((p) => p.isPlaying).length;
  const canCancelTournament =
    currentRoundNumber === 1 &&
    players.every(
      (player) =>
        player.wins === 0 && player.losses === 0 && player.score.length === 0,
    );

  function handleSubmit() {
    if (
      activePlayersCount < minActivePlayers ||
      activePlayersCount > maxActivePlayers
    ) {
      impactAsync(ImpactFeedbackStyle.Heavy);
      return;
    }
    impactAsync(ImpactFeedbackStyle.Medium);

    // Dismiss modal and navigate to game, preventing back navigation
    router.dismissAll();
    router.replace({ pathname: '/game', params: { gameId: routeGameId } });
  }

  async function handleCancel() {
    impactAsync(ImpactFeedbackStyle.Light);
    if (routeGameId && !Number.isNaN(routeGameId)) {
      await removeGame(routeGameId);
      endGame();
    }
    router.replace('/');
  }
  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-1 px-6 py-4">
        <ScrollView showsVerticalScrollIndicator={false}>
          <View className="mb-6 pt-2">
            <Text variant="h1" className="text-center">
              {t(($) => $.game.tournament)}
            </Text>
            <Text className="text-center text-muted-foreground mt-2">
              {t(($) => $.game.selectPlayersForRound)}
            </Text>

            {trioMode && (
              <View className="mt-4 mx-4 p-3 bg-warning/10 border border-warning/30 rounded-lg">
                <Text className="text-center text-foreground font-medium text-sm">
                  {t(($) => $.game.trioModeEnabled)}
                </Text>
                <Text className="text-center text-muted-foreground text-xs mt-1">
                  {t(($) => $.game.trioModeExactly3)}
                </Text>
                <Text className="text-center text-muted-foreground text-xs mt-1">
                  {t(($) => $.game.disableInSettings)}
                </Text>
              </View>
            )}
          </View>

          <PlayersList />
        </ScrollView>

        <AddPlayerDialog />

        <View className="mt-auto pt-6">
          <Button
            onPress={handleSubmit}
            variant={
              activePlayersCount < minActivePlayers ||
              activePlayersCount > maxActivePlayers
                ? 'outline'
                : 'default'
            }
            className={`shadow-sm`}
            disabled={
              activePlayersCount < minActivePlayers ||
              activePlayersCount > maxActivePlayers
            }
          >
            <Text>
              {activePlayersCount < minActivePlayers
                ? t(($) => $.game.selectAtLeast, {
                    count: minActivePlayers,
                  })
                : activePlayersCount > maxActivePlayers
                  ? t(($) => $.game.tooManyPlayers)
                  : t(($) => $.game.startGame)}
            </Text>
          </Button>

          {canCancelTournament && (
            <View className="mt-4">
              <Button variant="outline" onPress={handleCancel}>
                <Text>{t(($) => $.common.cancel)}</Text>
              </Button>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

function PlayersList() {
  const { t } = useTranslation();
  const players = useGame((state) => state.players);
  const updatePlayerActivity = useGame((state) => state.changePlayerActivity);
  const removePlayer = useGame((state) => state.removePlayer);
  const activePlayersCount = players.filter((p) => p.isPlaying).length;
  const trioMode = useGame((state) => state.trioMode);
  const maxActivePlayers = trioMode ? 3 : 4;
  const openAddPlayerDialog = useAddPlayerDialog((state) => state.open);

  const canAddMorePlayers = players.length < MAX_PLAYERS;
  const minPlayers = trioMode ? 3 : 2;
  const canRemovePlayers = players.length > minPlayers;

  const handlePlayerToggle = (player: Player, isPlaying: boolean) => {
    impactAsync(ImpactFeedbackStyle.Light);
    updatePlayerActivity(player, isPlaying);
  };

  const handleRemovePlayer = (player: Player) => {
    Alert.alert(
      t(($) => $.players.removePlayer),
      t(($) => $.players.removePlayerConfirm, {
        name: player.name,
      }),
      [
        {
          text: t(($) => $.common.cancel),
          style: 'cancel',
          onPress: () => impactAsync(ImpactFeedbackStyle.Light),
        },
        {
          text: t(($) => $.common.delete),
          style: 'destructive',
          onPress: () => {
            impactAsync(ImpactFeedbackStyle.Medium);
            removePlayer(player.id);
          },
        },
      ],
    );
  };

  const handleAddPlayerPress = () => {
    impactAsync(ImpactFeedbackStyle.Light);
    openAddPlayerDialog();
  };

  return (
    <View className="mt-6 flex-1">
      <View className="mb-4 items-center px-4 py-3 bg-muted/20 rounded-lg">
        <Text variant="muted" className="text-center text-base font-medium">
          {activePlayersCount} {t(($) => $.game.selected)}
        </Text>
        <Text variant="muted" className="text-xs mt-1">
          {trioMode
            ? t(($) => $.game.select3Players)
            : t(($) => $.game.select2to4Players)}
        </Text>
      </View>
      <View className="flex-1">
        <View className="bg-card rounded-xl border border-border/50 overflow-hidden shadow-sm">
          {players.map((player, index) => {
            const isDisabled =
              (activePlayersCount === 1 && player.isPlaying) ||
              (activePlayersCount === maxActivePlayers && !player.isPlaying);

            return (
              <Pressable
                disabled={isDisabled}
                key={player.id}
                onPress={() => {
                  if (!isDisabled) {
                    handlePlayerToggle(player, !player.isPlaying);
                  }
                }}
                className={`
                py-4 px-4 flex-row items-center justify-between
                ${index !== players.length - 1 ? 'border-b border-border/30' : ''}
                ${player.isPlaying ? 'bg-primary/5' : 'bg-transparent'}
                ${isDisabled && !player.isPlaying ? 'opacity-50' : 'active:bg-muted/30'}
              `}
              >
                <View className="flex-row items-center flex-1">
                  <View className="flex-1">
                    <Text
                      className={`
                      text-lg
                      ${player.isPlaying ? 'text-foreground font-medium' : 'text-muted-foreground'}
                    `}
                    >
                      {player.name}
                    </Text>
                    {(player.wins > 0 || player.losses > 0) && (
                      <Text
                        className={`
                        text-sm mt-1
                        ${player.isPlaying ? 'text-muted-foreground' : 'text-muted-foreground/70'}
                      `}
                      >
                        {player.wins} {t(($) => $.game.wins)} • {player.losses}{' '}
                        {t(($) => $.game.losses)}
                      </Text>
                    )}
                  </View>
                </View>
                <View className="flex-row items-center gap-3">
                  {canRemovePlayers && !player.isPlaying && (
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        handleRemovePlayer(player);
                      }}
                      className="p-2 active:opacity-50"
                    >
                      <Trash2Icon size={16} color="red" />
                    </Pressable>
                  )}
                  <Host matchContents>
                    <Switch
                      disabled={isDisabled}
                      value={player.isPlaying}
                      onValueChange={(checked) =>
                        handlePlayerToggle(player, checked)
                      }
                    />
                  </Host>
                </View>
              </Pressable>
            );
          })}
        </View>

        <View className="mt-4">
          <Button
            variant="outline"
            onPress={handleAddPlayerPress}
            disabled={!canAddMorePlayers}
            className="border-dashed"
          >
            <Text>
              {canAddMorePlayers
                ? `+ ${t(($) => $.players.addPlayer)}`
                : t(($) => $.players.maxPlayersReached, {
                    count: MAX_PLAYERS,
                  })}
            </Text>
          </Button>
        </View>
      </View>
    </View>
  );
}

function AddPlayerDialog() {
  const { t } = useTranslation();
  const isOpen = useAddPlayerDialog((state) => state.isOpen);
  const close = useAddPlayerDialog((state) => state.close);
  const players = useGame((state) => state.players);
  const currentGameId = useGame((state) => state.currentGameId);
  const { gameId } = useLocalSearchParams<{ gameId?: string }>();
  const routeGameId = gameId ? Number(gameId) : currentGameId;

  const schema = useMemo(
    () =>
      z.object({
        playerName: z
          .string()
          .min(
            1,
            t(($) => $.validation.required, {
              field: t(($) => $.players.playerName),
            }),
          )
          .max(
            10,
            t(($) => $.players.nameMaxLength),
          )
          .refine(
            (name) => {
              const normalizedName = name.trim().toLowerCase();
              return !players.some(
                (p) => p.name.trim().toLowerCase() === normalizedName,
              );
            },
            { message: t(($) => $.players.playerNameExists) },
          ),
      }),
    [players, t],
  );

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      playerName: '',
    },
  });

  const addPlayer = useGame((state) => state.addPlayer);

  const onSubmit = async (data: { playerName: string }) => {
    if (!routeGameId || Number.isNaN(routeGameId)) {
      console.error('No current game ID');
      return;
    }

    try {
      const player = await addPlayerToGame(routeGameId, data.playerName.trim());

      if (player) {
        // Update store with player (existing or new)
        // Use wins/losses from DB in case this is a re-added player
        addPlayer({
          id: player.id.toString(),
          name: player.name,
          wins: player.wins,
          losses: player.losses,
          isPlaying: false, // New/re-added players start as inactive in tournament mode
          score: [],
        });

        // Success haptic feedback
        impactAsync(ImpactFeedbackStyle.Medium);

        // Close dialog and reset form
        close();
        reset();
      }
    } catch (error) {
      console.error('Error adding player:', error);
      impactAsync(ImpactFeedbackStyle.Heavy);
    }
  };

  const handleClose = () => {
    close();
    reset();
    impactAsync(ImpactFeedbackStyle.Light);
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="min-w-full">
        <DialogTitle>
          <Text variant="large">{t(($) => $.players.addPlayerTitle)}</Text>
        </DialogTitle>

        <InputField
          autoFocus
          name="playerName"
          control={control}
          placeholder={t(($) => $.players.addPlayerPlaceholder)}
          error={errors.playerName?.message}
          autoCapitalize="words"
          className="mt-4"
        />

        <View className="mt-6 flex-row justify-end gap-3">
          <Button variant="outline" onPress={handleClose}>
            <Text>{t(($) => $.common.cancel)}</Text>
          </Button>
          <Button onPress={handleSubmit(onSubmit)}>
            <Text>{t(($) => $.game.add)}</Text>
          </Button>
        </View>
      </DialogContent>
    </Dialog>
  );
}
