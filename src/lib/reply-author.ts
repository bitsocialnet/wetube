import { shortAddress } from './channels';

interface ReplyAuthor {
  address?: string;
  displayName?: string;
  publicKey?: string;
  nameResolved?: boolean;
}

export const getReplyAuthor = (author: ReplyAuthor | undefined, fallback: string) => {
  // pkc-js retains the claimed name in address even after resolution rejects it.
  if (author?.nameResolved === false) {
    const address = author.publicKey || '';
    return { address, name: shortAddress(address) || fallback };
  }
  const address = author?.address || author?.publicKey || '';
  return { address, name: author?.displayName || shortAddress(address) || fallback };
};
