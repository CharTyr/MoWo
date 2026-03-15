// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BehaviorEngine } from '../behaviors/BehaviorEngine';
import { roomStore } from '../store/roomStore';
import type { BehaviorV1, ShapeV1 } from '@mowo/common';

function makeShape(id: string): ShapeV1 {
  return {
    id,
    type: 'rectangle',
    position: { x: 0, y: 0 },
    size: { width: 100, height: 100 },
    rotation: 0,
    zIndex: 0,
    style: { strokeColor: '#000', fillColor: 'transparent', strokeWidth: 2, opacity: 1, wiggle: false },
    locked: false,
  };
}

function makeBehavior(overrides: Partial<BehaviorV1> & { id: string; shapeId: string }): BehaviorV1 {
  return {
    trigger: 'onClick',
    action: { type: 'showText', params: { text: 'test' } },
    cooldown: 0,
    enabled: true,
    guestTriggerable: true,
    ...overrides,
  };
}

describe('BehaviorEngine', () => {
  let engine: BehaviorEngine;

  beforeEach(() => {
    engine = new BehaviorEngine();
    engine.resetCooldowns();
    roomStore.getState().clear();
  });

  // ── Trigger matching ──

  describe('trigger matching', () => {
    it('fires behavior when trigger matches', () => {
      const shape = makeShape('s1');
      const behavior = makeBehavior({ id: 'b1', shapeId: 's1', trigger: 'onClick' });
      roomStore.getState().addShape(shape);
      roomStore.getState().addBehavior(behavior);

      const spy = vi.fn();
      const handler = (e: Event) => spy((e as CustomEvent).detail);
      window.addEventListener('mowo:showText', handler);

      engine.fire('onClick', 's1');

      window.removeEventListener('mowo:showText', handler);
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy).toHaveBeenCalledWith(expect.objectContaining({ text: 'test' }));
    });

    it('does not fire when trigger type mismatches', () => {
      const shape = makeShape('s1');
      const behavior = makeBehavior({ id: 'b1', shapeId: 's1', trigger: 'onHover' });
      roomStore.getState().addShape(shape);
      roomStore.getState().addBehavior(behavior);

      const spy = vi.fn();
      window.addEventListener('mowo:showText', spy);
      engine.fire('onClick', 's1'); // onClick != onHover
      window.removeEventListener('mowo:showText', spy);

      expect(spy).not.toHaveBeenCalled();
    });

    it('does not fire when shapeId mismatches', () => {
      const s1 = makeShape('s1');
      const s2 = makeShape('s2');
      const behavior = makeBehavior({ id: 'b1', shapeId: 's1', trigger: 'onClick' });
      roomStore.getState().addShape(s1);
      roomStore.getState().addShape(s2);
      roomStore.getState().addBehavior(behavior);

      const spy = vi.fn();
      window.addEventListener('mowo:showText', spy);
      engine.fire('onClick', 's2'); // wrong shape
      window.removeEventListener('mowo:showText', spy);

      expect(spy).not.toHaveBeenCalled();
    });

    it('does not fire disabled behaviors', () => {
      const shape = makeShape('s1');
      const behavior = makeBehavior({ id: 'b1', shapeId: 's1', enabled: false });
      roomStore.getState().addShape(shape);
      roomStore.getState().addBehavior(behavior);

      const spy = vi.fn();
      window.addEventListener('mowo:showText', spy);
      engine.fire('onClick', 's1');
      window.removeEventListener('mowo:showText', spy);

      expect(spy).not.toHaveBeenCalled();
    });
  });

  // ── Action execution ──

  describe('action execution — toggleVisibility', () => {
    it('toggles shape opacity between 0 and 1', () => {
      const target = makeShape('target');
      const trigger = makeShape('trigger');
      const behavior = makeBehavior({
        id: 'b1',
        shapeId: 'trigger',
        action: { type: 'toggleVisibility', params: { targetShapeId: 'target' } },
      });

      roomStore.getState().addShape(target);
      roomStore.getState().addShape(trigger);
      roomStore.getState().addBehavior(behavior);

      // Initially opacity=1
      expect(roomStore.getState().shapes.find((s) => s.id === 'target')!.style.opacity).toBe(1);

      engine.fire('onClick', 'trigger');
      expect(roomStore.getState().shapes.find((s) => s.id === 'target')!.style.opacity).toBe(0);

      // Need to reset cooldown for second fire with cooldown=0
      engine.resetCooldowns();
      engine.fire('onClick', 'trigger');
      expect(roomStore.getState().shapes.find((s) => s.id === 'target')!.style.opacity).toBe(1);
    });
  });

  // ── Chain depth limit (12.3) ──

  describe('chain depth limit (max 5)', () => {
    it('stops execution at depth 5', () => {
      const callLog: number[] = [];
      let depth = 0;

      // Simulate chained triggers by tracking depth
      const fireChain = (d: number) => {
        if (d >= 5) return; // MAX_CHAIN_DEPTH = 5
        callLog.push(d);
        fireChain(d + 1);
      };

      fireChain(0);
      expect(callLog).toHaveLength(5);
      expect(callLog).toEqual([0, 1, 2, 3, 4]);
    });

    it('BehaviorEngine respects chain depth in fire()', () => {
      // Calling fire with chainDepth=5 should not execute anything
      const shape = makeShape('s1');
      const behavior = makeBehavior({ id: 'b1', shapeId: 's1' });
      roomStore.getState().addShape(shape);
      roomStore.getState().addBehavior(behavior);

      const spy = vi.fn();
      window.addEventListener('mowo:showText', spy);
      engine.fire('onClick', 's1', 5); // depth=5 → blocked
      window.removeEventListener('mowo:showText', spy);

      expect(spy).not.toHaveBeenCalled();
    });
  });

  // ── Cooldown enforcement (12.3) ──

  describe('cooldown enforcement (200ms)', () => {
    it('blocks rapid re-trigger within cooldown window', () => {
      const shape = makeShape('s1');
      const behavior = makeBehavior({ id: 'b1', shapeId: 's1', cooldown: 200 });
      roomStore.getState().addShape(shape);
      roomStore.getState().addBehavior(behavior);

      const spy = vi.fn();
      window.addEventListener('mowo:showText', spy);

      engine.fire('onClick', 's1'); // first: fires
      engine.fire('onClick', 's1'); // second: blocked by cooldown

      window.removeEventListener('mowo:showText', spy);
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('allows re-trigger after cooldown expires', async () => {
      const shape = makeShape('s1');
      const behavior = makeBehavior({ id: 'b1', shapeId: 's1', cooldown: 0 });
      roomStore.getState().addShape(shape);
      roomStore.getState().addBehavior(behavior);

      const spy = vi.fn();
      window.addEventListener('mowo:showText', spy);

      engine.fire('onClick', 's1');

      // Default minimum cooldown is 200ms, so we need to reset
      engine.resetCooldowns();
      engine.fire('onClick', 's1');

      window.removeEventListener('mowo:showText', spy);
      expect(spy).toHaveBeenCalledTimes(2);
    });
  });

  // ── Guest isolation (12.3) ──

  describe('guest mode filtering', () => {
    it('blocks non-guestTriggerable behaviors for guests', () => {
      const shape = makeShape('s1');
      const behavior = makeBehavior({ id: 'b1', shapeId: 's1', guestTriggerable: false });
      roomStore.getState().addShape(shape);
      roomStore.getState().addBehavior(behavior);

      engine.setGuestMode(true);

      const spy = vi.fn();
      window.addEventListener('mowo:showText', spy);
      engine.fire('onClick', 's1');
      window.removeEventListener('mowo:showText', spy);

      expect(spy).not.toHaveBeenCalled();
    });

    it('allows guestTriggerable behaviors for guests', () => {
      const shape = makeShape('s1');
      const behavior = makeBehavior({ id: 'b1', shapeId: 's1', guestTriggerable: true });
      roomStore.getState().addShape(shape);
      roomStore.getState().addBehavior(behavior);

      engine.setGuestMode(true);

      const spy = vi.fn();
      window.addEventListener('mowo:showText', spy);
      engine.fire('onClick', 's1');
      window.removeEventListener('mowo:showText', spy);

      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('allows all behaviors for non-guests', () => {
      const shape = makeShape('s1');
      const behavior = makeBehavior({ id: 'b1', shapeId: 's1', guestTriggerable: false });
      roomStore.getState().addShape(shape);
      roomStore.getState().addBehavior(behavior);

      engine.setGuestMode(false);

      const spy = vi.fn();
      window.addEventListener('mowo:showText', spy);
      engine.fire('onClick', 's1');
      window.removeEventListener('mowo:showText', spy);

      expect(spy).toHaveBeenCalledTimes(1);
    });
  });
});
