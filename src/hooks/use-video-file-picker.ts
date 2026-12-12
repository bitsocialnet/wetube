import { useEffect, useRef, useState, type ChangeEvent, type RefObject } from 'react';

type PinError = 'invalid_video_file' | 'video_pin_failed';

interface VideoFilePickerOptions<T> {
  pin: (file: File, signal: AbortSignal) => Promise<T>;
  submitting: RefObject<boolean>;
  onStart: () => void;
  onPinned: (result: T, file: File) => void;
  onError: (error: PinError) => void;
  clearAfterPin?: boolean;
}

export const useVideoFilePicker = <T>({ pin, submitting, onStart, onPinned, onError, clearAfterPin }: VideoFilePickerOptions<T>) => {
  const [status, setStatus] = useState<'idle' | 'pinning' | 'pinned'>('idle');
  const pending = useRef<AbortController | undefined>(undefined);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => () => pending.current?.abort(), []);

  const reset = () => {
    pending.current?.abort();
    pending.current = undefined;
    if (input.current) input.current.value = '';
    input.current = null;
    setStatus('idle');
  };

  const select = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    if (!file || submitting.current) return;
    input.current = event.currentTarget;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setStatus('pinning');
    onStart();
    try {
      const result = await pin(file, controller.signal);
      if (controller.signal.aborted) return;
      onPinned(result, file);
      if (clearAfterPin && input.current) input.current.value = '';
      setStatus('pinned');
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (input.current) input.current.value = '';
      onError(cause instanceof Error && cause.message === 'invalid_video_file' ? 'invalid_video_file' : 'video_pin_failed');
      setStatus('idle');
    } finally {
      if (pending.current === controller) pending.current = undefined;
    }
  };

  return { select, reset, status, isPending: () => Boolean(pending.current) };
};
