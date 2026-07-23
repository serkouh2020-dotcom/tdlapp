import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View, type ViewProps } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';

import { useThemeColor } from '@/hooks/use-theme-color';

const AnimatedView = Animated.createAnimatedComponent(View);

export type ThemedViewProps = ViewProps & {
  lightColor?: string;
  darkColor?: string;
  variant?: 'default' | 'card' | 'elevated' | 'outlined' | 'gradient';
  animated?: boolean;
  animationDelay?: number;
  gradientColors?: [string, string];
};

export function ThemedView({ 
  style, 
  lightColor, 
  darkColor,
  variant = 'default',
  animated = false,
  animationDelay = 0,
  gradientColors,
  ...otherProps 
}: ThemedViewProps) {
  const backgroundColor = useThemeColor({ light: lightColor, dark: darkColor }, 'background');
  const borderColor = useThemeColor({}, 'border');

  const baseStyle = [
    { backgroundColor },
    variant === 'card' && styles.card,
    variant === 'elevated' && styles.elevated,
    variant === 'outlined' && [styles.outlined, { borderColor }],
    style,
  ];

  if (variant === 'gradient' && gradientColors) {
    const GradientWrapper = animated ? Animated.createAnimatedComponent(LinearGradient) : LinearGradient;
    
    return (
      <GradientWrapper
        colors={gradientColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.gradient, style]}
        {...(animated && {
          entering: FadeIn.delay(animationDelay).duration(600),
        })}
      >
        <View {...otherProps} />
      </GradientWrapper>
    );
  }

  if (animated) {
    return (
      <AnimatedView 
        entering={SlideInDown.delay(animationDelay).springify()}
        style={baseStyle} 
        {...otherProps} 
      />
    );
  }

  return <View style={baseStyle} {...otherProps} />;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  elevated: {
    borderRadius: 20,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  outlined: {
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 16,
  },
  gradient: {
    borderRadius: 16,
    padding: 20,
  },
});