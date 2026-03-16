import type { BehaviorV1 } from '@mowo/common';
import { roomStore } from '../store/roomStore';

const MAX_CHAIN_DEPTH = 5;
const DEFAULT_COOLDOWN_MS = 200;

type ActionType = BehaviorV1['action']['type'];
type TriggerType = BehaviorV1['trigger'];

// ── Action executor registry ──

export type ActionExecutor = (
  params: Record<string, unknown>,
  context: ActionContext,
) => void;

export interface ActionContext {
  shapeId: string;
  behaviorId: string;
  chainDepth: number;
  isGuest: boolean;
}

const executors = new Map<ActionType, ActionExecutor>();

/** Register a custom action executor */
export function registerAction(type: ActionType, executor: ActionExecutor): void {
  executors.set(type, executor);
}

// ── Built-in action executors (12.2) ──

// playSound: Web Audio API
let audioCtx: AudioContext | null = null;
registerAction('playSound', (params) => {
  const url = params.url as string | undefined;
  if (!url) return;
  if (!audioCtx) audioCtx = new AudioContext();
  fetch(url)
    .then((r) => r.arrayBuffer())
    .then((buf) => audioCtx!.decodeAudioData(buf))
    .then((decoded) => {
      const source = audioCtx!.createBufferSource();
      source.buffer = decoded;
      source.connect(audioCtx!.destination);
      source.start();
    })
    .catch(() => {}); // silently fail
});

// showText: overlay bubble (dispatches DOM event for React layer to handle)
registerAction('showText', (params, ctx) => {
  const text = (params.text as string) ?? '';
  window.dispatchEvent(
    new CustomEvent('mowo:showText', {
      detail: { shapeId: ctx.shapeId, text, duration: (params.duration as number) ?? 3000 },
    }),
  );
});

// navigate: portal trigger
registerAction('navigate', (params) => {
  const targetRoomId = params.targetRoomId as string | undefined;
  if (!targetRoomId) return;
  window.dispatchEvent(
    new CustomEvent('mowo:navigate', { detail: { targetRoomId } }),
  );
});

// incrementCounter: local state
const counters = new Map<string, number>();
registerAction('incrementCounter', (params, ctx) => {
  const key = (params.key as string) ?? ctx.shapeId;
  const prev = counters.get(key) ?? 0;
  counters.set(key, prev + 1);
  window.dispatchEvent(
    new CustomEvent('mowo:counterUpdate', { detail: { key, value: prev + 1 } }),
  );
});

// revealLayer: make a shape visible
registerAction('revealLayer', (params) => {
  const targetShapeId = params.targetShapeId as string | undefined;
  if (!targetShapeId) return;
  const style = getShapeStyle(targetShapeId);
  if (!style) return;
  roomStore.getState().updateShape(targetShapeId, {
    style: { ...style, opacity: 1 },
  });
});

// toggleVisibility: toggle opacity between 0 and 1
registerAction('toggleVisibility', (params) => {
  const targetShapeId = params.targetShapeId as string | undefined;
  if (!targetShapeId) return;
  const style = getShapeStyle(targetShapeId);
  if (!style) return;
  roomStore.getState().updateShape(targetShapeId, {
    style: { ...style, opacity: style.opacity > 0 ? 0 : 1 },
  });
});

function getShapeStyle(shapeId: string) {
  return roomStore.getState().shapes.find((s) => s.id === shapeId)?.style;
}

// ── Safety mechanisms (12.3) ──

/** Cooldown tracker: behaviorId → last trigger timestamp */
const cooldowns = new Map<string, number>();

function isCoolingDown(behaviorId: string, cooldownMs: number): boolean {
  const last = cooldowns.get(behaviorId);
  if (!last) return false;
  return Date.now() - last < Math.max(cooldownMs, DEFAULT_COOLDOWN_MS);
}

function markTriggered(behaviorId: string): void {
  cooldowns.set(behaviorId, Date.now());
}

// ── BehaviorEngine (12.1) ──

export class BehaviorEngine {
  private isGuest = false;

  setGuestMode(guest: boolean): void {
    this.isGuest = guest;
  }

  /**
   * Fire a trigger on a shape. Finds matching behaviors and executes actions.
   * Respects chain depth limit and cooldowns.
   */
  fire(trigger: TriggerType, shapeId: string, chainDepth = 0): void {
    if (chainDepth >= MAX_CHAIN_DEPTH) return;

    const { behaviors } = roomStore.getState();
    const targetShapeIds = resolveBehaviorTargetShapeIds(shapeId);
    const matched = behaviors.filter(
      (b) => targetShapeIds.has(b.shapeId) && b.trigger === trigger && b.enabled,
    );

    for (const behavior of matched) {
      // Guest filtering
      if (this.isGuest && !behavior.guestTriggerable) continue;

      // Cooldown check
      if (isCoolingDown(behavior.id, behavior.cooldown)) continue;

      // Password condition check
      if (behavior.trigger === 'onPassword' && behavior.condition?.password) {
        // Password prompt handled by React layer; skip here if no pre-auth
        continue;
      }

      markTriggered(behavior.id);

      const executor = executors.get(behavior.action.type);
      if (!executor) continue;

      executor(behavior.action.params, {
        shapeId: behavior.shapeId,
        behaviorId: behavior.id,
        chainDepth: chainDepth + 1,
        isGuest: this.isGuest,
      });
    }
  }

  /** Register canvas event listeners for trigger matching */
  attachToCanvas(
    canvas: HTMLCanvasElement,
    hitTestAtClient: (clientX: number, clientY: number) => string | null,
  ): () => void {
    const onClick = (e: MouseEvent) => {
      const shapeId = hitTestAtClient(e.clientX, e.clientY);
      if (shapeId) this.fire('onClick', shapeId);
    };

    let hoverShapeId: string | null = null;
    const onMove = (e: MouseEvent) => {
      const shapeId = hitTestAtClient(e.clientX, e.clientY);
      if (shapeId && shapeId !== hoverShapeId) {
        hoverShapeId = shapeId;
        this.fire('onHover', shapeId);
      } else if (!shapeId) {
        hoverShapeId = null;
      }
    };

    canvas.addEventListener('click', onClick);
    canvas.addEventListener('mousemove', onMove);

    return () => {
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('mousemove', onMove);
    };
  }

  /** Clear cooldown trackers */
  resetCooldowns(): void {
    cooldowns.clear();
  }

  /** Clear audio context */
  destroy(): void {
    cooldowns.clear();
    counters.clear();
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
  }
}

export const behaviorEngine = new BehaviorEngine();

function resolveBehaviorTargetShapeIds(shapeId: string): Set<string> {
  const shapes = roomStore.getState().shapes;
  const shape = shapes.find((item) => item.id === shapeId);
  const groupId = typeof shape?.meta?.groupId === 'string' ? shape.meta.groupId : null;

  if (!groupId) {
    return new Set([shapeId]);
  }

  return new Set(
    shapes
      .filter((item) => item.meta?.groupId === groupId)
      .map((item) => item.id),
  );
}
