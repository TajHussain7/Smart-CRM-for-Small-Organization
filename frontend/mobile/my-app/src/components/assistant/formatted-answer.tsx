import { StyleSheet, View } from 'react-native';
import { Text } from '../responsive-text';

/** Shows **bold**, *italic* and `code` inside one line of an answer. */
function Line({ text }: { text: string }) {
  return (
    <Text style={s.text}>
      {text
        .split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g)
        .filter(Boolean)
        .map((part, index) => {
          if (/^\*\*[^*]+\*\*$/.test(part))
            return (
              <Text key={index} style={[s.text, s.bold]}>
                {part.slice(2, -2)}
              </Text>
            );
          if (/^\*[^*]+\*$/.test(part))
            return (
              <Text key={index} style={[s.text, s.italic]}>
                {part.slice(1, -1)}
              </Text>
            );
          return /^`[^`]+`$/.test(part) ? part.slice(1, -1) : part;
        })}
    </Text>
  );
}

/** Shows the headings, paragraphs and lists the assistant writes. */
export function FormattedAnswer({ content }: { content: string }) {
  return (
    <View style={s.answer}>
      {content
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line, index) => {
          const item = /^([-*•]|\d+\.)\s+(.*)$/.exec(line);
          if (!item)
            return <Line key={index} text={line.replace(/^#{1,3}\s+/, '')} />;
          return (
            <View key={index} style={s.item}>
              <Text style={s.text}>{/\d/.test(item[1]) ? item[1] : '•'}</Text>
              <View style={s.itemText}>
                <Line text={item[2]} />
              </View>
            </View>
          );
        })}
    </View>
  );
}

const s = StyleSheet.create({
  answer: { gap: 8 },
  text: { fontSize: 15, lineHeight: 22, color: '#1f3556' },
  bold: { fontWeight: '700' },
  italic: { fontStyle: 'italic' },
  item: { flexDirection: 'row', gap: 8 },
  itemText: { flex: 1, minWidth: 0 },
});
