import { request } from './client.js'

/**
 * Send a read-only question to the "Ask Your CRM" assistant.
 * @param {string} message
 * @param {Array<{ role: 'user' | 'assistant', content: string }>} history
 */
export function askCrmAssistant(message, history = []) {
  return request('/ai/assistant', {
    method: 'POST',
    body: JSON.stringify({
      message,
      history: history.slice(-6),
    }),
  })
}
