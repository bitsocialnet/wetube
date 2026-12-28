import { useCallback, useLayoutEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { useIsMounted } from './use-is-mounted';

/**
 * The Bitsocial action hooks send the options of the render they came from. The returned function first
 * renders with new options, through the state change it is given, and then runs the hook's function of that render.
 */
export const useRenderedAction = <Result>(action: () => Promise<Result>) => {
  const mountedRef = useIsMounted();
  const latest = useRef(action);
  useLayoutEffect(() => {
    latest.current = action;
  }, [action]);
  return useCallback(
    async (render: () => void) => {
      // Nothing renders after the page is left, so this would publish the previous options again.
      if (!mountedRef.current) throw new Error('The page that was publishing is gone');
      flushSync(render);
      return latest.current();
    },
    [mountedRef],
  );
};
