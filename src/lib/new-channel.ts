export interface NewChannel {
  title: string;
  description: string;
}

const SPAM_BLOCKER = '@bitsocial/spam-blocker-challenge';

/**
 * A WeTube channel's settings (how-it-works.md, "The channel configuration"): only its owner posts videos, and
 * anyone can comment and vote after passing a spam check. `installed` is the challenges the node offers.
 */
export const getNewChannelOptions = ({ title, description }: NewChannel, ownerAddress: string, installed: string[]) => {
  const ownerRoles = { roles: ['owner'] };
  const housekeeping = { publicationType: { commentModeration: true, communityEdit: true } };
  const spamCheck = installed.includes(SPAM_BLOCKER)
    ? { name: SPAM_BLOCKER, options: { serverUrl: 'https://spamblocker.bitsocial.net/api/v1', autoAcceptThreshold: '0.2', autoRejectThreshold: '0.8' } }
    : // Every node has this one: a sum to solve. It stops scripts, not people.
      { name: 'text-math', options: { difficulty: '2' } };
  return {
    title: title.trim(),
    ...(description.trim() && { description: description.trim() }),
    roles: { [ownerAddress]: { role: 'owner' } },
    features: { requirePostLink: true },
    settings: {
      challenges: [
        {
          name: 'fail',
          options: { error: 'Only the channel owner can post videos here. Anyone can comment and vote.' },
          publicOptions: ['error'],
          exclude: [ownerRoles, { publicationType: { reply: true, vote: true, commentEdit: true, commentModeration: true, communityEdit: true } }],
        },
        { ...spamCheck, exclude: [ownerRoles, housekeeping] },
      ],
    },
  };
};
