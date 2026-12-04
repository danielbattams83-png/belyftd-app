export interface MentorMessage {
  day: number;
  title: string;
  hook: string;
  message: string;
}

export const MESSAGE_TOPICS = [
  'Confidence & Self-Worth',
  'Calm & Overwhelm',
  'Purpose & Direction',
  'Resilience & Strength',
  'Habits & Focus',
  'Gratitude & Mindset',
] as const;

export type MessageTopic = typeof MESSAGE_TOPICS[number];
export type MessageTopicFilter = 'all' | 'saved' | MessageTopic;

const TOPIC_KEYWORDS: Record<MessageTopic, readonly string[]> = {
  'Confidence & Self-Worth': ['believe', 'confidence', 'confident', 'self-worth', 'worthy', 'courage', 'brave', 'fear', 'comfort zone', 'own your story', 'speak up', 'identity', 'unique', 'proud'],
  'Calm & Overwhelm': ['calm', 'overwhelm', 'anxious', 'anxiety', 'stress', 'peace', 'rest', 'breathe', 'worry', 'quiet', 'patience', 'patient', 'slow down', 'clutter', 'forgive', 'energy'],
  'Purpose & Direction': ['purpose', 'direction', 'calling', 'vision', 'goal', 'future', 'path', 'dream', 'journey', 'values', 'principles', 'why', 'tomorrow', 'seeds'],
  'Resilience & Strength': ['resilien', 'tough', 'setback', 'persist', 'keep going', 'strength', 'strong', 'hope', 'challenge', 'hard thing', 'showing up', 'uncertainty', 'faithful'],
  'Habits & Focus': ['habit', 'focus', 'discipline', 'routine', 'practice', 'consistent', 'learn', 'learning', 'step', 'distraction', 'finish', 'action', 'skill', 'control'],
  'Gratitude & Mindset': ['gratitude', 'grateful', 'thankful', 'thankfulness', 'mindset', 'attitude', 'kindness', 'kind', 'friend', 'appreciate', 'joy', 'blessing', 'help'],
};

/** Placeholder until `/your-key` loads the 365-message catalog. */
export const MENTOR_MESSAGE_FALLBACK: MentorMessage = {
  day: 0,
  title: '',
  hook: '',
  message: '',
};

let catalogPromise: Promise<MentorMessage[]> | null = null;

/** Day-of-year index into the 365 messages. Leap day uses the last message. */
export function mentorMessageFromCatalog(messages: readonly MentorMessage[], date = new Date()): MentorMessage {
  if (!messages.length) return MENTOR_MESSAGE_FALLBACK;
  const dayOfYear = Math.floor(
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 1)) / 86_400_000,
  ) + 1;
  const index = Math.min(dayOfYear, messages.length) - 1;
  const message = messages[index] ?? messages[0];
  return {...message, title: displayTitle(message.title)};
}

/** Loads the 365-message catalog once. Your Key and the Daily Lyft card share this chunk. */
export function loadMentorMessageCatalog(): Promise<MentorMessage[]> {
  catalogPromise ??= import('./your-key-daily-messages.json').then(module =>
    (module.default as MentorMessage[]).map(message => ({...message, title: displayTitle(message.title)})),
  );
  return catalogPromise;
}

/** Loads the 365-message catalog. Your Key and the Daily Lyft card share this lookup. */
export function loadMentorMessageForDate(date = new Date()): Promise<MentorMessage> {
  return loadMentorMessageCatalog().then(messages => mentorMessageFromCatalog(messages, date));
}

/** Maps a message to one library topic from its title, hook, and body. */
export function messageTopic(message: MentorMessage): MessageTopic {
  const title = message.title.toLowerCase();
  const hook = message.hook.toLowerCase();
  const body = message.message.toLowerCase();
  let best: MessageTopic = 'Gratitude & Mindset';
  let bestScore = 0;
  for (const topic of MESSAGE_TOPICS) {
    let score = 0;
    for (const word of TOPIC_KEYWORDS[topic]) {
      if (includesWord(title, word)) score += 4;
      if (includesWord(hook, word)) score += 2;
      if (includesWord(body, word)) score += 1;
    }
    if (score > bestScore) {
      best = topic;
      bestScore = score;
    }
  }
  return best;
}

/** Short calendar label for a catalog day. Day 1 is January 1. */
export function messageDateLabel(day: number): string {
  return new Date(Date.UTC(2023, 0, day)).toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'});
}

export function filterMentorMessages(
  messages: readonly MentorMessage[],
  options: {query: string; topic: MessageTopicFilter; savedDays: ReadonlySet<number>},
): MentorMessage[] {
  const query = options.query.trim().toLowerCase();
  return messages.filter(message => {
    if (options.topic === 'saved' && !options.savedDays.has(message.day)) return false;
    const topic = messageTopic(message);
    if (options.topic !== 'all' && options.topic !== 'saved' && topic !== options.topic) return false;
    if (!query) return true;
    const date = new Date(Date.UTC(2023, 0, message.day));
    const month = date.toLocaleDateString('en-US', {month: 'long', timeZone: 'UTC'}).toLowerCase();
    const haystack = `${message.day} day ${message.day} ${messageDateLabel(message.day)} ${month} ${message.title} ${message.hook} ${message.message} ${topic}`.toLowerCase();
    return haystack.includes(query);
  });
}

function includesWord(text: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z])${escaped}`).test(text);
}

function displayTitle(title: string): string {
  if (title !== title.toUpperCase()) return title;
  return title.toLowerCase().replace(/(^|\s)([a-z])/g, (_match, space: string, letter: string) => `${space}${letter.toUpperCase()}`);
}
