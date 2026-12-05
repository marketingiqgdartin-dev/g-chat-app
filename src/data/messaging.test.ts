import { CHATS, PEOPLE, SEEDED_ALEX_LATEST, createDemoDatabase } from '@/src/data/demoSeed';
import { sendText, unlockGroupKey } from '@/src/data/model';
import { toMessageView } from '@/src/data/viewModels';
import { describe, expect, it } from 'vitest';

describe('demo inbox encryption', () => {
  const state = createDemoDatabase(new Date('2026-12-02T12:00:00.000Z'));

  it('decrypts seeded 1:1 history for the signed-in user', () => {
    const latest = state.messages.filter((message) => message.conversationId === CHATS.alex).at(-1);
    expect(latest).toBeTruthy();
    const view = toMessageView(latest!, state);
    expect(view.decryptFailed).toBe(false);
    expect(view.text).toBe(SEEDED_ALEX_LATEST);
    expect(view.fromMe).toBe(false);
  });

  it('encrypts a new message that the sender can still read', () => {
    const next = sendText(state, CHATS.priya, 'On my way over.').state;
    const mine = next.messages.at(-1)!;
    const view = toMessageView(mine, next);
    expect(view.text).toBe('On my way over.');
    expect(view.fromMe).toBe(true);
    expect(mine.body).not.toContain('On my way over.');
  });

  it('lets every hiker unwrap the same group key', () => {
    const hikers = state.conversations.find((conversation) => conversation.id === CHATS.hikers)!;
    const miraKey = unlockGroupKey(state, hikers, PEOPLE.mira);
    const jordanKey = unlockGroupKey(state, hikers, PEOPLE.jordan);
    const alexKey = unlockGroupKey(state, hikers, PEOPLE.alex);
    expect(miraKey).toBeTruthy();
    expect(jordanKey).toBe(miraKey);
    expect(alexKey).toBe(miraKey);

    const latest = state.messages.filter((message) => message.conversationId === CHATS.hikers).at(-1)!;
    expect(toMessageView(latest, state).text).toContain('dented blue thermos');
  });
});
