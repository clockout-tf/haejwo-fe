import { useState } from 'react';

// Mount a section on first visit and preserve its form state on later switches.
export function useVisitedSection<T extends string>(initial: T) {
  const [active, setActive] = useState<T>(initial);
  const [visited, setVisited] = useState<T[]>([initial]);
  function select(section: T): void {
    setVisited((old) => (old.includes(section) ? old : [...old, section]));
    setActive(section);
  }
  return { active, visited, select };
}
