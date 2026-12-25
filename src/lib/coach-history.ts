/** Bound every client history before the server schema. Keep full replies in the UI. */
export function boundedCoachHistory(messages: { role: string; content: string }[], limit = 16): { role: 'user' | 'assistant'; content: string }[] {
  return messages.filter(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.length > 0)
    .slice(-limit).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content.slice(0, 8000) }));
}
