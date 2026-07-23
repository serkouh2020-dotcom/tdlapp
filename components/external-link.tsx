import { Ionicons } from '@expo/vector-icons';
import { Href, Link } from 'expo-router';
import { openBrowserAsync, WebBrowserPresentationStyle } from 'expo-web-browser';
import { type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';

type Props = Omit<ComponentProps<typeof Link>, 'href'> & { 
  href: Href & string;
  icon?: boolean;
  variant?: 'primary' | 'secondary' | 'minimal';
};

export function ExternalLink({ href, icon = true, variant = 'primary', children, ...rest }: Props) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.96, { damping: 15, stiffness: 400 });
  };

  const handlePressOut = () => {
    scale.value = withSequence(
      withSpring(1.02, { damping: 10, stiffness: 300 }),
      withSpring(1, { damping: 12, stiffness: 300 })
    );
  };

  return (
    <Animated.View style={[animatedStyle]}>
      <Link
        target="_blank"
        {...rest}
        href={href}
        style={[
          styles.link,
          variant === 'primary' && styles.primaryLink,
          variant === 'secondary' && styles.secondaryLink,
          variant === 'minimal' && styles.minimalLink,
        ]}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={async (event) => {
          if (process.env.EXPO_OS !== 'web') {
            event.preventDefault();
            await openBrowserAsync(href, {
              presentationStyle: WebBrowserPresentationStyle.AUTOMATIC,
            });
          }
        }}
      >
        <View style={styles.linkContent}>
          {children}
          {icon && (
            <Ionicons 
              name="open-outline" 
              size={16} 
              color={variant === 'primary' ? '#fff' : '#0a7ea4'} 
              style={styles.icon}
            />
          )}
        </View>
      </Link>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  link: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  primaryLink: {
    backgroundColor: '#0a7ea4',
    paddingVertical: 14,
    paddingHorizontal: 20,
    shadowColor: '#0a7ea4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  secondaryLink: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#0a7ea4',
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  minimalLink: {
    backgroundColor: 'transparent',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  linkContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  icon: {
    marginLeft: 4,
  },
});