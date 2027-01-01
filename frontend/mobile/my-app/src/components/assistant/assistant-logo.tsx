import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

/** The CRM logo with a chat bubble, like the web assistant. */
export function AssistantLogo({ size }: { size: number }) {
  const badge = Math.round(size * 0.52);
  return (
    <View style={{ width: size, height: size }}>
      <Image
        source={require('../../../assets/images/logo.png')}
        style={{ width: size, height: size }}
        contentFit="contain"
        accessible={false}
      />
      <View
        style={[
          s.badge,
          { width: badge, height: badge, borderRadius: badge / 2 },
        ]}
      >
        <Ionicons
          name="chatbubble-ellipses"
          size={Math.round(badge * 0.6)}
          color="white"
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: -4,
    right: -6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0755d7',
    borderWidth: 1.5,
    borderColor: 'white',
  },
});
