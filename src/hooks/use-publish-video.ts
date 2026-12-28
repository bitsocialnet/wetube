import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usePublishComment } from '@bitsocial/bitsocial-react-hooks';
import type { VideoPost } from '../lib/publish-video';
import { useAwaitedPublication } from './use-awaited-publication';
import { useRenderedAction } from './use-rendered-action';

/**
 * Publishes videos to a channel, one at a time. The promise resolves with the post's CID once the channel has
 * accepted it (undefined if the channel had it already), and rejects with the channel's reason, after removing
 * the refused post from the account.
 */
export const usePublishVideo = (channelAddress: string | undefined) => {
  const [post, setPost] = useState<VideoPost>();
  const { callbacks, wait } = useAwaitedPublication();
  const options = useMemo(() => ({ ...post, communityAddress: channelAddress, ...callbacks }), [post, channelAddress, callbacks]);
  const { publishComment, abandonPublish } = usePublishComment(options);
  const send = useRenderedAction(publishComment);
  const abandon = useRef(abandonPublish);
  useLayoutEffect(() => {
    abandon.current = abandonPublish;
  }, [abandonPublish]);

  return useCallback(
    async (next: VideoPost): Promise<string | undefined> => {
      try {
        return await wait(() => send(() => setPost({ ...next })));
      } catch (error) {
        await abandon.current().catch(() => {});
        throw error;
      }
    },
    [send, wait],
  );
};
