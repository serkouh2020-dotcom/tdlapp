import { BottomTabBarButtonProps } from '@react-navigation/bottom-tabs';
import { PlatformPressable } from '@react-navigation/elements';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

export function HapticTab(props: BottomTabBarButtonProps) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(0);
  const isActive = useSharedValue(props.accessibilityState?.selected ? 1 : 0);

  useEffect(() => {
    isActive.value = withSpring(props.accessibilityState?.selected ? 1 : 0, {
      damping: 20,
      stiffness: 200,
    });
    
    opacity.value = withTiming(props.accessibilityState?.selected ? 1 : 0, {
      duration: 300,
    });
  }, [props.accessibilityState?.selected]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      {
        scaleX: interpolate(isActive.value, [0, 1], [0.5, 1]),
      },
    ],
  }));

  const iconContainerStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: interpolate(isActive.value, [0, 1], [0, -2]),
      },
    ],
  }));

  return (
    <Animated.View style={[styles.container, animatedStyle]}>
      <PlatformPressable
        {...props}
        onPressIn={(ev) => {
          scale.value = withSpring(0.92, { damping: 15, stiffness: 400 });
          
          if (process.env.EXPO_OS === 'ios') {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }
          props.onPressIn?.(ev);
        }}
        onPressOut={(ev) => {
          scale.value = withSpring(1, { damping: 12, stiffness: 300 });
          props.onPressOut?.(ev);
        }}
        style={styles.pressable}
      >
        <View style={styles.content}>
          <Animated.View style={iconContainerStyle}>
            {props.children}
          </Animated.View>
          <Animated.View style={[styles.activeIndicator, indicatorStyle]} />
        </View>
      </PlatformPressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  pressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  activeIndicator: {
    position: 'absolute',
    bottom: -12,
    height: 3,
    width: 32,
    borderRadius: 2,
    backgroundColor: '#0a7ea4',
  },
});