import { useSyncExternalStore } from 'react';
import { onSessionChange, request } from '@/api/client';

export type AssistantLink = { label: string; href: string };
export type AssistantMessage = {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  links?: AssistantLink[];
};
type Chat = { messages: AssistantMessage[]; loading: boolean; error: string };

// The backend accepts at most six earlier messages of 1200 characters each.
const HISTORY_MESSAGES = 6;
const HISTORY_CHARACTERS = 1200;
// An answer can take several provider calls, so it needs longer than other requests.
const ANSWER_TIMEOUT = 60000;

const empty: Chat = { messages: [], loading: false, error: '' };
let chat = empty;
let conversation = 0;
let nextId = 1;
const listeners = new Set<() => void>();

function update(changes: Partial<Chat>) {
  chat = { ...chat, ...changes };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getChat = () => chat;

/** The conversation is shared, so it stays when the user moves between screens. */
export function useAssistantChat() {
  return useSyncExternalStore(subscribe, getChat, getChat);
}

export function clearAssistantChat() {
  conversation++;
  update(empty);
}

// Answers hold workspace records, so they must not outlive the signed-in session.
onSessionChange(clearAssistantChat);

export async function askAssistant(question: string) {
  const message = question.trim();
  if (!message || chat.loading) return;
  const current = conversation;
  const history = chat.messages
    .slice(-HISTORY_MESSAGES)
    .map(({ role, content }) => ({
      role,
      content: content.slice(0, HISTORY_CHARACTERS),
    }));
  update({
    messages: [
      ...chat.messages,
      { id: nextId++, role: 'user', content: message },
    ],
    loading: true,
    error: '',
  });
  try {
    const answer = await request<{ reply?: string; links?: AssistantLink[] }>(
      '/ai/assistant',
      {
        method: 'POST',
        body: JSON.stringify({ message, history }),
        timeoutMs: ANSWER_TIMEOUT,
      },
    );
    if (current !== conversation) return;
    update({
      messages: [
        ...chat.messages,
        {
          id: nextId++,
          role: 'assistant',
          content: answer?.reply || 'No response received.',
          links: Array.isArray(answer?.links) ? answer.links : [],
        },
      ],
      loading: false,
    });
  } catch (error) {
    if (current !== conversation) return;
    update({
      loading: false,
      error:
        error instanceof Error
          ? error.message
          : 'Unable to reach the assistant right now.',
    });
  }
}
