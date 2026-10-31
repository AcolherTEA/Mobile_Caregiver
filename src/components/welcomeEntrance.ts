import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { Easing } from "react-native-reanimated";

/**
 * Cadência da welcome — espelha `Acolher TEA – fundo animado (4).html` (classe `.go`).
 * Tempos em ms.
 */
export const WELCOME_ENTRANCE = {
  acolherDelay: 0,
  acolherDuration: 700,
  teaBaseDelay: 600,
  teaStagger: 140,
  teaDuration: 450,
  smileDrawDelay: 1300,
  smileDrawDuration: 1000,
  smileJumpDelay: 2300,
  smileJumpDuration: 1500,
  copyDelay: 1600,
  copyDuration: 800,
  actionsDelay: 1900,
  actionsDuration: 800,
} as const;

export const welcomeEaseOut = Easing.out(Easing.ease);
export const welcomeDrawEase = Easing.bezier(0.6, 0, 0.3, 1);
export const welcomeInOut = Easing.inOut(Easing.ease);

export type WelcomeMotion = {
  /** Preferência de acessibilidade já lida. */
  ready: boolean;
  reduceMotion: boolean;
  /** Pode disparar a sequência de entrada. */
  play: boolean;
};

/**
 * Espera AccessibilityInfo antes de liberar animações — evita TEA “tudo junto”
 * quando reduceMotion ainda é false no primeiro paint.
 */
export function useWelcomeMotion(entrance: boolean): WelcomeMotion {
  const [ready, setReady] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      if (!mounted) return;
      setReduceMotion(v);
      setReady(true);
    });
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (v) => {
      setReduceMotion(v);
      setReady(true);
    });
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  return {
    ready,
    reduceMotion,
    play: entrance && ready && !reduceMotion,
  };
}
