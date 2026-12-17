'use client';

import { useEffect, useState } from 'react';

export function useStableItemKeys(count: number) {
  const [keys, setKeys] = useState(() => Array.from({ length: count }, () => crypto.randomUUID()));

  useEffect(() => {
    setKeys((current) => {
      if (current.length === count) return current;
      if (current.length > count) return current.slice(0, count);
      return [
        ...current,
        ...Array.from({ length: count - current.length }, () => crypto.randomUUID()),
      ];
    });
  }, [count]);

  return {
    keys,
    add: () => setKeys((current) => [...current, crypto.randomUUID()]),
    remove: (index: number) =>
      setKeys((current) => current.filter((_, position) => position !== index)),
  };
}
