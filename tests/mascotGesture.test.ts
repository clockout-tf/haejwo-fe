import { describe, expect, it } from 'vitest';
import {
  clampMascotPosition,
  decelerate,
  shouldThrow,
  velocityBetween,
} from '@/features/personalization/mascotGesture';

describe('마스코트 제스처', () => {
  it('화면 경계를 넘지 않도록 중심 좌표를 제한한다', () => {
    expect(clampMascotPosition({ x: -20, y: 900 }, 60, 390, 844)).toEqual({ x: 30, y: 814 });
  });

  it('마지막 포인터 이동 속도로 던지기 여부를 정한다', () => {
    const velocity = velocityBetween({ x: 20, y: 30, at: 100 }, { x: 80, y: 30, at: 150 });
    expect(velocity).toEqual({ x: 1200, y: 0 });
    expect(shouldThrow(velocity)).toBe(true);
    expect(shouldThrow({ x: 180, y: 180 })).toBe(false);
  });

  it('던진 뒤 시간이 지날수록 속도를 줄인다', () => {
    const start = { x: 900, y: -300 };
    const afterOneSecond = decelerate(start, 1000);
    expect(Math.hypot(afterOneSecond.x, afterOneSecond.y)).toBeLessThan(
      Math.hypot(start.x, start.y),
    );
  });
});
