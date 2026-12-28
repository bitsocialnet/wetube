import { useMemo, useState } from 'react';
import { usePublishCommentEdit, type Comment } from '@bitsocial/bitsocial-react-hooks';
import { toast } from '@ui-sdk/react/toast';
import { useTranslation } from 'react-i18next';
import { AppDialog } from '../../components/ui';
import { VideoForm } from '../../components/video-form';
import { useAwaitedPublication } from '../../hooks/use-awaited-publication';
import { useRenderedAction } from '../../hooks/use-rendered-action';
import { toVideoDraft, toVideoEdit, type VideoDraft } from '../../lib/publish-video';

interface EditVideoDialogProps {
  post: Comment;
  channelAddress: string;
  onClose: () => void;
}

/** Changes a published video's mirrors, description and adult mark. */
export const EditVideoDialog = ({ post, channelAddress, onClose }: EditVideoDialogProps) => {
  const { t } = useTranslation();
  const { callbacks, wait } = useAwaitedPublication();
  // The post as it was when the form opened: a new version must not change the form under the owner's hands.
  const [original] = useState(post);
  const [draft, setDraft] = useState<VideoDraft>();
  const options = useMemo(
    () => ({
      commentCid: original.cid,
      communityAddress: channelAddress,
      ...(draft && toVideoEdit(original, draft)),
      ...callbacks,
    }),
    [original, channelAddress, draft, callbacks],
  );
  const { publishCommentEdit } = usePublishCommentEdit(options);
  const send = useRenderedAction(publishCommentEdit);

  const save = async (next: VideoDraft) => {
    await wait(() => send(() => setDraft(next)));
    toast(t('changes_saved'));
    onClose();
  };

  return (
    <AppDialog open title={t('edit_video')} closeOnOutsidePress={false} onOpenChange={(open) => !open && onClose()}>
      <VideoForm initial={toVideoDraft(original)} published submitLabel={t('save')} onCancel={onClose} onSubmit={save} />
    </AppDialog>
  );
};
