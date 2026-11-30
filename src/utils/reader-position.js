import { useLayoutEffect, useRef } from 'react';

export function readReaderState(page) {
  try {
    return JSON.parse(sessionStorage.getItem(`chronica:${page}`)) || {};
  } catch {
    return {};
  }
}

export function writeReaderState(page, state) {
  try {
    sessionStorage.setItem(`chronica:${page}`, JSON.stringify(state));
  } catch {
    // The reader still works with browser storage disabled.
  }
}

export function resumeReaderUrl(path) {
  return path + (readReaderState(path).search || '');
}

export function useReaderPosition(path, search, scroller) {
  const saved = useRef(null);
  const currentSearch = useRef(search);
  const persist = useRef(null);

  useLayoutEffect(() => {
    const state = saved.current ?? readReaderState(path);
    saved.current = state;
    const element = scroller?.current;
    const restore = state.search === currentSearch.current;
    window.scrollTo({ top: restore ? state.top : 0, behavior: 'instant' });
    element?.scrollTo({
      top: restore ? state.chartTop : 0,
      left: restore ? state.chartLeft : 0,
      behavior: 'instant',
    });

    let position;
    const capture = () => {
      position = { top: window.scrollY, chartTop: element?.scrollTop, chartLeft: element?.scrollLeft };
    };
    const save = () => writeReaderState(path, { ...position, search: currentSearch.current });
    persist.current = save;
    capture();
    window.addEventListener('scroll', capture, { passive: true });
    window.addEventListener('pagehide', save);
    element?.addEventListener('scroll', capture, { passive: true });
    return () => {
      save();
      persist.current = null;
      window.removeEventListener('scroll', capture);
      window.removeEventListener('pagehide', save);
      element?.removeEventListener('scroll', capture);
    };
  }, [path, scroller]);

  useLayoutEffect(() => {
    currentSearch.current = search;
    persist.current?.();
  }, [search]);
}
