import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { AssistantChat } from './assistant-chat';
import { AssistantLogo } from './assistant-logo';
import {
  moveAssistant,
  saveAssistantPosition,
  useAssistantPosition,
} from './assistant-position';

const SIZE = 56;
const EDGE = 8;
const HEADER = 60;
// A finger moves a little during a normal tap. Anything further is a drag.
const DRAG_DISTANCE = 8;

function between(value: number, low: number, high: number) {
  'worklet';
  return Math.max(low, Math.min(value, Math.max(low, high)));
}

/**
 * Floats above whatever follows it, so place it directly before the bottom
 * navigation or a fixed footer. It takes up no room itself. The user can drag
 * it anywhere between the page header and that navigation or footer.
 */
export function AssistantButton() {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState({ width: 0, height: 0 });
  const insets = useSafeAreaInsets();
  const saved = useAssistantPosition();
  const dragged = useRef(false);

  // The saved place may not fit this screen, for example with the keyboard open.
  const maxRight = page.width ? page.width - SIZE - EDGE : Infinity;
  const maxBottom = page.width
    ? page.height - insets.top - HEADER - SIZE - EDGE
    : Infinity;
  const fitRight = between(saved.right, EDGE, maxRight);
  const fitBottom = between(saved.bottom, EDGE, maxBottom);

  const right = useSharedValue(fitRight);
  const bottom = useSharedValue(fitBottom);
  const moveX = useSharedValue(0);
  const moveY = useSharedValue(0);

  useEffect(() => {
    right.set(fitRight);
    bottom.set(fitBottom);
  }, [right, bottom, fitRight, fitBottom]);

  function dragStart() {
    dragged.current = true;
  }

  function dragEnd(place: { right: number; bottom: number }) {
    // A browser also sends a click when a drag ends, which must not open the chat.
    setTimeout(() => {
      dragged.current = false;
    }, 100);
    moveAssistant(place);
    void saveAssistantPosition();
  }

  // These callbacks run on the UI thread, so the button follows the finger
  // without waiting for React.
  const pan = usePanGesture({
    minDistance: DRAG_DISTANCE,
    onActivate: () => {
      'worklet';
      scheduleOnRN(dragStart);
    },
    onUpdate: (event) => {
      'worklet';
      const nextRight = right.get() - event.translationX;
      const nextBottom = bottom.get() - event.translationY;
      moveX.set(right.get() - between(nextRight, EDGE, maxRight));
      moveY.set(bottom.get() - between(nextBottom, EDGE, maxBottom));
    },
    onDeactivate: () => {
      'worklet';
      // The transform is only for the drag. Android looks for later touches
      // where the layout placed the button, so the layout takes over here.
      const place = {
        right: right.get() - moveX.get(),
        bottom: bottom.get() - moveY.get(),
      };
      right.set(place.right);
      bottom.set(place.bottom);
      moveX.set(0);
      moveY.set(0);
      scheduleOnRN(dragEnd, place);
    },
  });

  const place = useAnimatedStyle(() => ({
    right: right.get(),
    bottom: bottom.get(),
    transform: [{ translateX: moveX.get() }, { translateY: moveY.get() }],
  }));

  return (
    <View
      style={s.anchor}
      onLayout={({ nativeEvent: { layout } }) =>
        setPage({ width: layout.width, height: layout.y })
      }
    >
      <GestureDetector gesture={pan}>
        <Animated.View style={[s.place, place]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open AI Assistant"
            onPress={() => {
              if (!dragged.current) setOpen(true);
            }}
            style={({ pressed }) => [s.button, pressed && s.pressed]}
          >
            <View style={s.logo}>
              <AssistantLogo size={38} />
            </View>
          </Pressable>
        </Animated.View>
      </GestureDetector>
      {open && <AssistantChat onClose={() => setOpen(false)} />}
    </View>
  );
}

const s = StyleSheet.create({
  anchor: { height: 0, zIndex: 1 },
  place: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    // Stops a mobile browser from scrolling the page during a drag.
    ...(Platform.OS === 'web' && ({ touchAction: 'none' } as object)),
  },
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#b8d6ff',
    boxShadow: '0px 4px 14px rgba(7, 85, 215, 0.25)',
  },
  // Without this a browser starts dragging the picture instead of the button.
  logo: { pointerEvents: 'none' },
  pressed: { backgroundColor: '#eaf2ff' },
});
