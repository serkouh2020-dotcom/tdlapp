import { StyleSheet, Text, type TextProps } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';

import { useThemeColor } from '@/hooks/use-theme-color';

const AnimatedText = Animated.createAnimatedComponent(Text);

export type ThemedTextProps = TextProps & {
  lightColor?: string;
  darkColor?: string;
  type?: 'default' | 'title' | 'heading' | 'subheading' | 'defaultSemiBold' | 'subtitle' | 'link' | 'caption' | 'overline';
  animated?: boolean;
  animationDelay?: number;
};

export function ThemedText({
  style,
  lightColor,
  darkColor,
  type = 'default',
  animated = false,
  animationDelay = 0,
  ...rest
}: ThemedTextProps) {
  const color = useThemeColor({ light: lightColor, dark: darkColor }, 'text');

  const textStyle = [
    { color },
    type === 'default' ? styles.default : undefined,
    type === 'title' ? styles.title : undefined,
    type === 'heading' ? styles.heading : undefined,
    type === 'subheading' ? styles.subheading : undefined,
    type === 'defaultSemiBold' ? styles.defaultSemiBold : undefined,
    type === 'subtitle' ? styles.subtitle : undefined,
    type === 'link' ? styles.link : undefined,
    type === 'caption' ? styles.caption : undefined,
    type === 'overline' ? styles.overline : undefined,
    style,
  ];

  if (animated) {
    return (
      <AnimatedText
        entering={type === 'title' || type === 'heading' 
          ? FadeInDown.delay(animationDelay).springify() 
          : FadeInUp.delay(animationDelay).springify()
        }
        style={textStyle}
        {...rest}
      />
    );
  }

  return (
    <Text
      style={textStyle}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  default: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '400',
    letterSpacing: 0.15,
  },
  defaultSemiBold: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '600',
    letterSpacing: 0.15,
  },
  title: {
    fontSize: 40,
    fontWeight: '700',
    lineHeight: 48,
    letterSpacing: -0.5,
  },
  heading: {
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 36,
    letterSpacing: -0.3,
  },
  subheading: {
    fontSize: 24,
    fontWeight: '600',
    lineHeight: 32,
    letterSpacing: 0,
  },
  subtitle: {
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 28,
    letterSpacing: 0.15,
  },
  link: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
    color: '#0a7ea4',
    textDecorationLine: 'underline',
    textDecorationColor: '#0a7ea4',
  },
  caption: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    letterSpacing: 0.4,
    opacity: 0.7,
  },
  overline: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    opacity: 0.8,
  },
});