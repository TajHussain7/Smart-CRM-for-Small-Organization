import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, TextInput } from '../responsive-text';
import { mobileScreen } from './assistant-links';
import { AssistantLogo } from './assistant-logo';
import {
  askAssistant,
  clearAssistantChat,
  useAssistantChat,
  type AssistantMessage,
} from './assistant-store';
import { FormattedAnswer } from './formatted-answer';

const MAX_LENGTH = 800;
// The same starting questions as the web assistant.
const prompts = [
  {
    icon: 'wallet-outline',
    title: 'Pending fees',
    question: 'Which invoices are pending or overdue?',
  },
  {
    icon: 'people-outline',
    title: 'Student statistics',
    question: 'Give me a workspace overview',
  },
  {
    icon: 'calendar-outline',
    title: 'Today’s sessions',
    question: 'Show today’s class schedule and gym sessions',
  },
  {
    icon: 'trending-up-outline',
    title: 'Revenue reports',
    question:
      'How much fee revenue did we collect this month and what is still pending?',
  },
] as const;

function Message({
  message,
  openScreen,
}: {
  message: AssistantMessage;
  openScreen: (screen: Href) => void;
}) {
  if (message.role === 'user')
    return (
      <View style={[s.bubble, s.question]}>
        <Text style={s.questionText}>{message.content}</Text>
      </View>
    );
  return (
    <View style={s.reply}>
      <View style={[s.bubble, s.answer]}>
        <FormattedAnswer content={message.content} />
      </View>
      <View style={s.links}>
        {message.links?.map(({ label, href }) => {
          const screen = mobileScreen(href);
          return (
            screen && (
              <Pressable
                key={href}
                accessibilityRole="link"
                accessibilityLabel={`Open ${label}`}
                onPress={() => openScreen(screen)}
                style={s.link}
              >
                <Text style={s.linkText}>{label}</Text>
                <Ionicons name="arrow-forward" size={14} color="#0755d7" />
              </Pressable>
            )
          );
        })}
      </View>
    </View>
  );
}

export function AssistantChat({ onClose }: { onClose: () => void }) {
  const { messages, loading, error } = useAssistantChat();
  const [input, setInput] = useState('');
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const canSend = !loading && !!input.trim();

  function send() {
    if (!canSend) return;
    setInput('');
    void askAssistant(input);
  }

  function openScreen(screen: Href) {
    onClose();
    router.push(screen);
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={s.page} accessibilityViewIsModal>
        <KeyboardAvoidingView
          style={s.fill}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={s.header}>
            <AssistantLogo size={32} />
            <Text accessibilityRole="header" style={s.title}>
              AI Assistant
            </Text>
            {messages.length > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="New chat"
                onPress={clearAssistantChat}
                style={s.iconButton}
              >
                <Ionicons name="trash-outline" size={21} color="#576c86" />
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close assistant"
              onPress={onClose}
              style={s.iconButton}
            >
              <Ionicons name="close" size={25} color="#576c86" />
            </Pressable>
          </View>

          <ScrollView
            ref={list}
            style={s.fill}
            contentContainerStyle={s.content}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => {
              if (messages.length)
                list.current?.scrollToEnd({ animated: true });
            }}
          >
            {messages.length === 0 && (
              <View style={s.welcome}>
                <AssistantLogo size={68} />
                <Text style={s.welcomeTitle}>What would you like to know?</Text>
                <Text style={s.welcomeNote}>
                  Ask me anything about your workspace data.
                </Text>
                <View style={s.prompts}>
                  {prompts.map(({ icon, title, question }) => (
                    <Pressable
                      key={title}
                      accessibilityRole="button"
                      accessibilityLabel={title}
                      onPress={() => void askAssistant(question)}
                      style={s.prompt}
                    >
                      <Ionicons name={icon} size={21} color="#0755d7" />
                      <Text style={s.promptText}>{title}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
            {messages.map((message) => (
              <Message
                key={message.id}
                message={message}
                openScreen={openScreen}
              />
            ))}
            {loading && (
              <View style={[s.bubble, s.answer, s.thinking]}>
                <ActivityIndicator color="#0755d7" />
                <Text style={s.thinkingText}>Thinking…</Text>
              </View>
            )}
            {!!error && (
              <Text accessibilityRole="alert" style={s.error}>
                {error}
              </Text>
            )}
          </ScrollView>

          <View style={s.composer}>
            <TextInput
              accessibilityLabel="Ask anything about your data"
              placeholder="Ask about your data..."
              placeholderTextColor="#708198"
              value={input}
              onChangeText={setInput}
              maxLength={MAX_LENGTH}
              multiline
              style={s.input}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send message"
              accessibilityState={{ disabled: !canSend }}
              disabled={!canSend}
              onPress={send}
              style={[s.send, !canSend && s.sendDisabled]}
            >
              <Ionicons name="arrow-up" size={22} color="white" />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f7f9fd' },
  fill: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingLeft: 16,
    paddingRight: 8,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderColor: '#dce3ee',
  },
  title: { flex: 1, fontSize: 19, fontWeight: '700', color: '#132c50' },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexGrow: 1,
    gap: 14,
    padding: 16,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  welcome: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  welcomeTitle: {
    marginTop: 14,
    fontSize: 20,
    fontWeight: '700',
    color: '#132c50',
    textAlign: 'center',
  },
  welcomeNote: { fontSize: 15, color: '#576c86', textAlign: 'center' },
  prompts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 16,
    width: '100%',
  },
  prompt: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 84,
    gap: 10,
    padding: 14,
    justifyContent: 'space-between',
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#dce3ee',
    borderRadius: 14,
  },
  promptText: { fontSize: 14, fontWeight: '600', color: '#132c50' },
  bubble: { maxWidth: '88%', padding: 12, borderRadius: 14 },
  question: { alignSelf: 'flex-end', backgroundColor: '#0755d7' },
  questionText: { fontSize: 15, lineHeight: 22, color: 'white' },
  reply: { gap: 8 },
  answer: {
    alignSelf: 'flex-start',
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#dce3ee',
  },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: '#eaf2ff',
  },
  linkText: { fontSize: 14, fontWeight: '600', color: '#0755d7' },
  thinking: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thinkingText: { fontSize: 15, color: '#576c86' },
  error: {
    fontSize: 14,
    color: '#a72932',
    backgroundColor: '#fff0f0',
    padding: 12,
    borderRadius: 12,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    padding: 12,
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderColor: '#dce3ee',
  },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 120,
    paddingVertical: 12,
    paddingRight: 8,
    borderWidth: 1,
    borderColor: '#cbd6e6',
    borderRadius: 12,
    fontSize: 16,
    color: '#132c50',
    backgroundColor: 'white',
  },
  send: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0755d7',
  },
  sendDisabled: { backgroundColor: '#a9bfdf' },
});
