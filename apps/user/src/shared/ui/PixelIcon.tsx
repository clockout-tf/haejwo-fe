// 시안 10(Win98 바탕화면) 왼쪽 메뉴의 픽셀 아이콘. 32×32 격자에 1px 선으로 그린 그림이다.
// 글자 없는 장식이라 화면 읽기 프로그램에는 숨기고, 메뉴 이름은 옆 글자로 읽힌다.
import type { ReactNode } from 'react';

const pictures: Record<string, ReactNode> = {
  desk: (
    <>
      <rect
        x="3.5"
        y="3.5"
        width="25"
        height="18"
        fill="#e8e4d4"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="6.5"
        y="6.5"
        width="19"
        height="12"
        fill="#fff"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="8" y="8" width="16" height="2" fill="#000080" />
      <rect x="8" y="11" width="11" height="1" fill="#555" />
      <rect x="8" y="13" width="14" height="1" fill="#555" />
      <rect x="8" y="15" width="8" height="1" fill="#555" />
      <rect
        x="19"
        y="12"
        width="5"
        height="5"
        fill="#ffd400"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="4" y="4" width="24" height="1" fill="#fff" />
      <rect x="4" y="4" width="1" height="17" fill="#fff" />
      <rect
        x="12.5"
        y="21.5"
        width="7"
        height="3"
        fill="#c8c3b0"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="4.5"
        y="24.5"
        width="23"
        height="4"
        fill="#e8e4d4"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="6" y="26" width="2" height="1" fill="#000" />
      <rect x="9" y="26" width="2" height="1" fill="#000" />
      <rect x="12" y="26" width="8" height="1" fill="#000" />
      <rect x="21" y="26" width="2" height="1" fill="#000" />
      <rect x="24" y="26" width="2" height="1" fill="#000" />
    </>
  ),
  active: (
    <>
      <rect
        x="7.5"
        y="3.5"
        width="17"
        height="3"
        fill="#a0522d"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="7.5"
        y="25.5"
        width="17"
        height="3"
        fill="#a0522d"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <path
        d="M9.5 6.5h13v3l-5 6.5 5 6.5v3h-13v-3l5-6.5-5-6.5z"
        fill="#dff4ff"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <path d="M11 8h10v1.5l-5 5-5-5z" fill="#ffd400" />
      <path d="M12 24h8l-4-4z" fill="#ffd400" />
      <rect x="15.5" y="15" width="1" height="5" fill="#ffd400" />
      <rect x="8" y="4" width="16" height="1" fill="#d98c5f" />
    </>
  ),
  checklist: (
    <>
      <rect
        x="5.5"
        y="5.5"
        width="21"
        height="24"
        fill="#b5803a"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="8.5"
        y="8.5"
        width="15"
        height="18"
        fill="#fff"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="11.5"
        y="3.5"
        width="9"
        height="5"
        fill="#c0c0c0"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="12" y="4" width="8" height="1" fill="#fff" />
      <path d="M10 13l1.5 1.5 3-3" fill="none" stroke="#008000" strokeWidth="2" />
      <rect x="16" y="12" width="6" height="1" fill="#555" />
      <path d="M10 19l1.5 1.5 3-3" fill="none" stroke="#008000" strokeWidth="2" />
      <rect x="16" y="18" width="6" height="1" fill="#555" />
      <rect
        x="10.5"
        y="22.5"
        width="3"
        height="3"
        fill="#fff"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="16" y="24" width="5" height="1" fill="#555" />
    </>
  ),
  history: (
    <>
      <rect
        x="9.5"
        y="3.5"
        width="16"
        height="20"
        fill="#f4f0e0"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="6.5"
        y="6.5"
        width="16"
        height="20"
        fill="#fff"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="9" y="10" width="11" height="1" fill="#555" />
      <rect x="9" y="13" width="9" height="1" fill="#555" />
      <rect x="9" y="16" width="6" height="1" fill="#555" />
      <circle cx="21" cy="22" r="6.5" fill="#fff" stroke="#000" strokeWidth="1" />
      <circle cx="21" cy="22" r="5" fill="#ffffe1" />
      <path d="M21 18.5V22h3" fill="none" stroke="#000080" strokeWidth="1.5" />
    </>
  ),
  review: (
    <>
      <rect
        x="8.5"
        y="5.5"
        width="15"
        height="14"
        fill="#fff"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="10" y="8" width="11" height="1" fill="#555" />
      <rect x="10" y="11" width="9" height="1" fill="#555" />
      <rect x="10" y="14" width="10" height="1" fill="#c00000" />
      <path
        d="M3.5 17.5h7l2 3h7l2-3h7v10h-25z"
        fill="#8a8a8a"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="4" y="18" width="6" height="1" fill="#d0d0d0" />
      <rect x="22" y="18" width="6" height="1" fill="#d0d0d0" />
      <rect x="4" y="26" width="24" height="1" fill="#555" />
    </>
  ),
  library: (
    <>
      <rect
        x="6.5"
        y="2.5"
        width="19"
        height="27"
        fill="#d8d0b8"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="7" y="3" width="18" height="1" fill="#fff" />
      <rect x="7" y="3" width="1" height="26" fill="#fff" />
      <rect
        x="8.5"
        y="4.5"
        width="15"
        height="7"
        fill="#e8e2cc"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="8.5"
        y="12.5"
        width="15"
        height="7"
        fill="#e8e2cc"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="8.5"
        y="20.5"
        width="15"
        height="7"
        fill="#e8e2cc"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="13.5"
        y="7.5"
        width="5"
        height="2"
        fill="#808080"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="13.5"
        y="15.5"
        width="5"
        height="2"
        fill="#808080"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="13.5"
        y="23.5"
        width="5"
        height="2"
        fill="#808080"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="10" y="5" width="4" height="2" fill="#fff" />
      <rect x="10" y="13" width="4" height="2" fill="#ffd400" />
    </>
  ),
  evidence: (
    <>
      <path
        d="M2.5 8.5h10l2 2.5h14.5v16.5h-26.5z"
        fill="#e8c34a"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="3" y="12" width="26" height="1" fill="#fff3b0" />
      <rect
        x="8.5"
        y="5.5"
        width="13"
        height="10"
        fill="#fff"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="10" y="8" width="9" height="1" fill="#555" />
      <path d="M22.5 3.5v9a2 2 0 0 1-4 0v-7" fill="none" stroke="#606060" strokeWidth="1.2" />
      <circle cx="21" cy="21" r="5.5" fill="none" stroke="#c00000" strokeWidth="1.6" />
      <path d="M18.5 21l2 2 3.5-4" fill="none" stroke="#c00000" strokeWidth="1.6" />
    </>
  ),
  mypage: (
    <>
      <rect
        x="3.5"
        y="7.5"
        width="25"
        height="18"
        fill="#fff"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="4" y="8" width="24" height="4" fill="#000080" />
      <rect
        x="13.5"
        y="4.5"
        width="5"
        height="5"
        fill="#c0c0c0"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="6.5"
        y="14.5"
        width="8"
        height="9"
        fill="#dff4ff"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <circle cx="10.5" cy="18" r="2" fill="#f2c48d" stroke="#000" strokeWidth="1" />
      <path d="M7 23.5c0-2 1.5-3 3.5-3s3.5 1 3.5 3" fill="#1e5bd8" />
      <rect x="17" y="15" width="9" height="2" fill="#000" />
      <rect x="17" y="19" width="8" height="1" fill="#555" />
      <rect x="17" y="21" width="6" height="1" fill="#555" />
    </>
  ),
  absences: (
    <>
      <rect
        x="3.5"
        y="5.5"
        width="25"
        height="23"
        fill="#fff"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="4" y="6" width="24" height="5" fill="#c00000" />
      <rect
        x="8.5"
        y="3.5"
        width="2"
        height="5"
        fill="#c0c0c0"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="21.5"
        y="3.5"
        width="2"
        height="5"
        fill="#c0c0c0"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <g fill="#808080">
        <rect x="6" y="14" width="3" height="2" />
        <rect x="11" y="14" width="3" height="2" />
        <rect x="6" y="18" width="3" height="2" />
        <rect x="6" y="22" width="3" height="2" />
        <rect x="11" y="22" width="3" height="2" />
      </g>
      <circle cx="20.5" cy="20" r="4" fill="#ffd400" stroke="#000" strokeWidth="1" />
      <g stroke="#e08a00" strokeWidth="1.2">
        <path d="M20.5 13.5v2M20.5 24.5v2M14 20h2M25 20h2M16 15.5l1.4 1.4M23.6 23.1l1.4 1.4M25 15.5l-1.4 1.4M17.4 23.1L16 24.5" />
      </g>
    </>
  ),
  admin: (
    <>
      <circle cx="11" cy="10" r="3.5" fill="#f2c48d" stroke="#000" strokeWidth="1" />
      <path
        d="M4.5 22.5v-3c0-3 2.5-4.5 6.5-4.5s6.5 1.5 6.5 4.5v3z"
        fill="#1e5bd8"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <circle cx="21" cy="11" r="3.5" fill="#f2c48d" stroke="#000" strokeWidth="1" />
      <path
        d="M14.5 23.5v-3c0-3 2.5-4.5 6.5-4.5s6.5 1.5 6.5 4.5v3z"
        fill="#2e8b57"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="0.5"
        y="21.5"
        width="10"
        height="10"
        fill="#fff"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <path
        d="M3 29v-3.5c0-1.5 1-2.5 2.5-2.5H7v-1.5l2.5 2.5L7 26.5V25H5.5c-.6 0-.8.3-.8.8V29z"
        fill="#000"
      />
    </>
  ),
  companyAdmin: (
    <>
      <rect
        x="9.5"
        y="3.5"
        width="14"
        height="24"
        fill="#b8c4d8"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="10" y="4" width="13" height="1" fill="#fff" />
      <rect x="10" y="4" width="1" height="23" fill="#fff" />
      <g fill="#000080">
        <rect x="12" y="7" width="3" height="3" />
        <rect x="18" y="7" width="3" height="3" />
        <rect x="12" y="12" width="3" height="3" />
        <rect x="18" y="12" width="3" height="3" />
        <rect x="12" y="17" width="3" height="3" />
        <rect x="18" y="17" width="3" height="3" />
      </g>
      <rect
        x="14.5"
        y="22.5"
        width="4"
        height="5"
        fill="#6b4a2a"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="23.5"
        y="13.5"
        width="6"
        height="14"
        fill="#d8d0b8"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="0.5"
        y="21.5"
        width="10"
        height="10"
        fill="#fff"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <path
        d="M3 29v-3.5c0-1.5 1-2.5 2.5-2.5H7v-1.5l2.5 2.5L7 26.5V25H5.5c-.6 0-.8.3-.8.8V29z"
        fill="#000"
      />
    </>
  ),
};

export function PixelIcon({ name, size = 28 }: { name: string; size?: number }) {
  const picture = pictures[name];
  if (!picture) return null;
  return (
    <svg
      className="hz-pixel-icon"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      {picture}
    </svg>
  );
}
