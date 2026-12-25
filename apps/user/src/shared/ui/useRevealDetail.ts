import { useEffect, useRef } from 'react';

/**
 * 목록 옆 상세 칸이 좁은 화면에서 목록 아래로 내려가면, 고른 항목의 상세로 화면과 초점을 옮긴다.
 * 나란히 놓인 넓은 화면에서는 아무것도 하지 않는다.
 */
export function useRevealDetail(id: string) {
  const detail = useRef<HTMLElement>(null);
  const revealed = useRef(id);
  useEffect(() => {
    if (revealed.current === id) return;
    revealed.current = id;
    const list = detail.current?.previousElementSibling;
    if (!id || !detail.current || !list) return;
    if (detail.current.getBoundingClientRect().top < list.getBoundingClientRect().bottom) return;
    detail.current.focus({ preventScroll: true });
    detail.current.scrollIntoView({ block: 'start' });
  }, [id]);
  return detail;
}
