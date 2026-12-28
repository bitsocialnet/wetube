import { useEffect } from 'react';

/** Names the browser tab, and so the history entry and bookmark, after what the page shows. */
export const useDocumentTitle = (title: string | undefined) => {
  useEffect(() => {
    if (!title) return;
    document.title = `${title} - WeTube`;
    return () => {
      document.title = 'WeTube';
    };
  }, [title]);
};
