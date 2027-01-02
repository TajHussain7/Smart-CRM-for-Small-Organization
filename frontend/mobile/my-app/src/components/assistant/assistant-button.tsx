import { useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type PointerEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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

const between = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(value, Math.max(low, high)));

/** Lets a fast mouse leave the button without ending the drag. Touch does this itself. */
function followPointer({ target, nativeEvent }: PointerEvent) {
  (target as unknown as Element).setPointerCapture(nativeEvent.pointerId);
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
  const start = useRef({ x: 0, y: 0, right: 0, bottom: 0 });
  const dragged = useRef(false);

  // The saved place may not fit this screen, for example with the keyboard open.
  const fit = (right: number, bottom: number) =>
    page.width
      ? {
          right: between(right, EDGE, page.width - SIZE - EDGE),
          bottom: between(
            bottom,
            EDGE,
            page.height - insets.top - HEADER - SIZE - EDGE,
          ),
        }
      : { right, bottom };
  const position = fit(saved.right, saved.bottom);

  function touchStart({ nativeEvent }: GestureResponderEvent) {
    dragged.current = false;
    start.current = {
      x: nativeEvent.pageX,
      y: nativeEvent.pageY,
      ...position,
    };
    // Leave the touch to the button, so that a tap still opens the chat.
    return false;
  }

  function isDrag({ nativeEvent }: GestureResponderEvent) {
    return (
      Math.hypot(
        nativeEvent.pageX - start.current.x,
        nativeEvent.pageY - start.current.y,
      ) > DRAG_DISTANCE
    );
  }

  function drag({ nativeEvent }: GestureResponderEvent) {
    const { x, y, right, bottom } = start.current;
    moveAssistant(
      fit(right + x - nativeEvent.pageX, bottom + y - nativeEvent.pageY),
    );
  }

  function dragEnd() {
    // A browser also sends a click when a drag ends, which must not open the chat.
    setTimeout(() => {
      dragged.current = false;
    }, 100);
    void saveAssistantPosition();
  }

  return (
    <View
      style={s.anchor}
      onLayout={({ nativeEvent: { layout } }) =>
        setPage({ width: layout.width, height: layout.y })
      }
    >
      <View
        // Moved by layout, not by a transform: Android looks for touches
        // outside the parent only where the layout placed the button.
        style={[s.place, position]}
        onPointerDown={Platform.OS === 'web' ? followPointer : undefined}
        onStartShouldSetResponderCapture={touchStart}
        onMoveShouldSetResponderCapture={isDrag}
        onResponderGrant={() => {
          dragged.current = true;
        }}
        onResponderMove={drag}
        onResponderRelease={dragEnd}
        onResponderTerminate={dragEnd}
        onResponderTerminationRequest={() => false}
      >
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
      </View>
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
