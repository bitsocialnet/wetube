import { useEffect } from 'react';
import { recordReportError } from '../lib/bug-report-log';

// Hook failures are returned as data and do not reach window.onerror.
export function useReportError(error: unknown) {
  useEffect(() => {
    if (error) recordReportError('app', error);
  }, [error]);
}
