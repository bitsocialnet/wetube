import { Field, FieldDescription, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import { useTranslation } from 'react-i18next';
import type { useVideoFilePicker } from '../../hooks/use-video-file-picker';
import { VIDEO_FILE_ACCEPT } from '../../lib/video-sources';
import styles from './video-file-picker.module.css';

interface VideoFilePickerProps {
  picker: ReturnType<typeof useVideoFilePicker>;
  hint: 'local_video_file_hint' | 'local_video_mirror_hint';
  disabled: boolean;
  invalid: boolean;
  allowCancel?: boolean;
}

export const VideoFilePicker = ({ picker, hint, disabled, invalid, allowCancel }: VideoFilePickerProps) => {
  const { t } = useTranslation();
  return (
    <Field name='localVideo' className={styles.field} invalid={invalid || undefined}>
      <FieldLabel>{t('source_type_file')}</FieldLabel>
      <Input type='file' name='localVideo' accept={VIDEO_FILE_ACCEPT} disabled={disabled} onChange={picker.select} />
      <FieldDescription className={styles.hint}>{t(hint)}</FieldDescription>
      <div className={styles.pinStatus}>
        <span role='status'>{picker.status === 'pinning' ? t('pinning_video') : picker.status === 'pinned' ? t('video_file_pinned') : ''}</span>
        {allowCancel && picker.status === 'pinning' && (
          <button type='button' onClick={picker.reset}>
            {t('cancel')}
          </button>
        )}
      </div>
    </Field>
  );
};
