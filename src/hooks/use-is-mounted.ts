import { useLayoutEffect, useRef } from 'react';

/** For work that outlives a page, such as publishing: false once the page has been left. */
export const useIsMounted = () => {
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);
  return mounted;
};
