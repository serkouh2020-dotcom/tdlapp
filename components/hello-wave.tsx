import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

export function HelloWave() {
  const rotation = useSharedValue(0);
  const scale = useSharedValue(1);

  useEffect(() => {
    // Wave animation
    rotation.value = withDelay(
      200,
      withRepeat(
        withSequence(
          withTiming(25, { duration: 150, easing: Easing.bezier(0.34, 1.56, 0.64, 1) }),
          withTiming(-15, { duration: 150, easing: Easing.bezier(0.34, 1.56, 0.64, 1) }),
          withTiming(20, { duration: 150, easing: Easing.bezier(0.34, 1.56, 0.64, 1) }),
          withTiming(0, { duration: 150, easing: Easing.bezier(0.34, 1.56, 0.64, 1) })
        ),
        4,
        false
      )
    );

    // Pulse animation
    scale.value = withDelay(
      200,
      withRepeat(
        withSequence(
          withTiming(1.1, { duration: 150, easing: Easing.ease }),
          withTiming(1, { duration: 150, easing: Easing.ease }),
          withTiming(1.05, { duration: 150, easing: Easing.ease }),
          withTiming(1, { duration: 150, easing: Easing.ease })
        ),
        4,
        false
      )
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${rotation.value}deg` },
      { scale: scale.value },
    ],
  }));

  return (
    <Animated.View style={[styles.container, animatedStyle]}>
      <Animated.Text style={styles.emoji}>
        👋
      </Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: -6,
  },
  emoji: {
    fontSize: 32,
    lineHeight: 36,
    textShadowColor: 'rgba(0, 0, 0, 0.1)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
});