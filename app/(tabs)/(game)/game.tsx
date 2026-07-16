import { GameEndingButtons } from '@/components/game-ending-buttons';
import { GameScore } from '@/components/game-score';
import { GameTotal } from '@/components/game-total';
import { PlayersButtons } from '@/components/players-buttons';
import { ScoreModal } from '@/components/score-modal';
import { Text } from '@/components/ui/text';
import { getGameById } from '@/db/querys/game';
import { useTournamentTitle } from '@/hooks/use-tournament-title';
import { adsUnitId } from '@/lib/ads';
import { buildRestoredGameState } from '@/lib/game-restore';
import { useGame } from '@/stores/use-game';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';
import {
  BannerAd,
  BannerAdSize,
  useForeground,
} from 'react-native-google-mobile-ads';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

const IOS_FLOATING_TAB_CLEARANCE = 25;
const ANDROID_TAB_CLEARANCE = 80;
const MIN_BOTTOM_PADDING = 15;

export default function Game() {
  useKeepAwake();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const players = useGame((state) => state.players);
  const activePlayersCount = players.filter((p) => p.isPlaying).length;
  const tournamentMode = useGame((state) => state.tournamentMode);
  const currentRoundNumber = useGame((state) => state.currentRoundNumber);
  const currentGameId = useGame((state) => state.currentGameId);
  const trioMode = useGame((state) => state.trioMode);
  const restoreGame = useGame((state) => state.restoreGame);
  const { gameId } = useLocalSearchParams<{ gameId?: string }>();
  const routeGameId = gameId ? Number(gameId) : currentGameId;
  const [isHydrating, setIsHydrating] = useState(Boolean(gameId));

  const navigation = useNavigation();
  const title = useTournamentTitle();
  const tabClearance = Platform.select({
    ios: IOS_FLOATING_TAB_CLEARANCE,
    android: ANDROID_TAB_CLEARANCE,
    default: 0,
  });
  const bottomPadding =
    Math.max(insets.bottom, MIN_BOTTOM_PADDING) + tabClearance;
  const bannerRef = useRef<BannerAd>(null);

  // (iOS) WKWebView can terminate if app is in a "suspended state", resulting in an empty banner when app returns to foreground.
  // Therefore it's advised to "manually" request a new ad when the app is foregrounded (https://groups.google.com/g/google-admob-ads-sdk/c/rwBpqOUr8m8).
  useForeground(() => {
    Platform.OS === 'ios' && bannerRef.current?.load();
  });

  useEffect(() => {
    const hydrateGame = async () => {
      if (!routeGameId || Number.isNaN(routeGameId)) {
        setIsHydrating(false);
        router.replace('/');
        return;
      }

      if (currentGameId === routeGameId && players.length > 0) {
        setIsHydrating(false);
        return;
      }

      const game = await getGameById(routeGameId);
      if (!game || game.endedAt) {
        setIsHydrating(false);
        router.replace('/');
        return;
      }

      restoreGame(routeGameId, buildRestoredGameState(game, trioMode));
      setIsHydrating(false);
    };

    hydrateGame();
  }, [currentGameId, players.length, restoreGame, routeGameId, trioMode]);

  // Update title dynamically
  useFocusEffect(
    useCallback(() => {
      navigation.setOptions({ title });
    }, [navigation, title]),
  );

  // Redirect to home if no active players
  useEffect(() => {
    if (!isHydrating && activePlayersCount === 0) {
      router.replace('/');
    }
  }, [activePlayersCount, isHydrating]);

  if (isHydrating || activePlayersCount === 0) {
    return null;
  }

  return (
    <>
      <SafeAreaView
        edges={['left', 'right']}
        className="flex-1 bg-background px-2"
        style={{ paddingBottom: bottomPadding }}
      >
        <View className="py-3">
          <GameEndingButtons />
          {tournamentMode && (
            <Text variant="muted" className="text-center text-xs mt-1">
              {t(($) => $.game.round)} {currentRoundNumber}
            </Text>
          )}
        </View>

        <PlayersButtons />

        <View className="mt-3 flex-1 rounded-lg border border-border bg-card/60">
          <GameScore />
        </View>

        <View className="mt-2">
          <BannerAd
            ref={bannerRef}
            unitId={adsUnitId.gameBanner}
            size={BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER}
            requestOptions={{
              requestNonPersonalizedAdsOnly: true,
              networkExtras: {
                collapsible: 'bottom',
              },
            }}
          />
        </View>

        <View className="mt-2 min-h-32 rounded-lg border border-border bg-card px-1 py-2">
          <GameTotal />
        </View>

        {Platform.OS === 'android' && <ScoreModal />}
      </SafeAreaView>
    </>
  );
}
