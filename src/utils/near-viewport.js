import { useEffect, useRef, useState } from 'react';

export function useNearViewport(rootMargin) {
  const ref = useRef(null);
  const [nearby, setNearby] = useState(false);
  useEffect(() => {
    if (nearby) return;
    if (!window.IntersectionObserver) {
      setNearby(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setNearby(true);
    }, { rootMargin });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [nearby, rootMargin]);
  return [ref, nearby];
}
