import { BaseBoxShapeUtil, HTMLContainer, TLBaseShape, Tldraw } from '@tldraw/tldraw';
import { useEffect, useState } from 'react';

// Define the shape type
export type IMowoDrawShape = TLBaseShape<
  'mowo-draw',
  {
    w: number;
    h: number;
    color: string;
    frames: { x: number; y: number }[][]; // 3 frames of wiggle points
    behaviors?: { trigger: string; action: string; payload?: any }[];
    guestTriggerable?: boolean;
  }
>;

export class MowoDrawShapeUtil extends BaseBoxShapeUtil<IMowoDrawShape> {
  static override type = 'mowo-draw' as const;

  override getDefaultProps(): IMowoDrawShape['props'] {
    return {
      w: 100,
      h: 100,
      color: 'black',
      frames: [],
      behaviors: [],
      guestTriggerable: false,
    };
  }

  override component(shape: IMowoDrawShape) {
    const [frameIndex, setFrameIndex] = useState(0);

    // Wiggle 12 FPS loop
    useEffect(() => {
      let timeoutId: NodeJS.Timeout;
      const tick = () => {
        setFrameIndex((prev) => (prev + 1) % 3);
        timeoutId = setTimeout(tick, 1000 / 12);
      };
      tick();
      return () => clearTimeout(timeoutId);
    }, []);

    // Render the current frame
    const currentFramePoints = shape.props.frames[frameIndex] || [];
    
    // Convert points to SVG path data (simplified for now)
    const pathData = currentFramePoints.length > 0 
      ? `M ${currentFramePoints[0].x} ${currentFramePoints[0].y} ` + 
        currentFramePoints.slice(1).map(p => `L ${p.x} ${p.y}`).join(' ')
      : '';

    return (
      <HTMLContainer
        id={shape.id}
        style={{ pointerEvents: 'all' }}
        onPointerDown={(e) => {
          // Trigger behavior event bus intercept here for Visit Mode
        }}
      >
        <svg
          width={shape.props.w}
          height={shape.props.h}
          viewBox={`0 0 ${shape.props.w} ${shape.props.h}`}
          style={{ overflow: 'visible' }}
        >
          <path
            d={pathData}
            stroke={shape.props.color}
            strokeWidth={4}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </HTMLContainer>
    );
  }

  override indicator(shape: IMowoDrawShape) {
    return <rect width={shape.props.w} height={shape.props.h} />;
  }
}
