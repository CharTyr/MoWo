import { StateNode } from '@tldraw/tldraw';

export class MowoDrawTool extends StateNode {
  static override id = 'mowo-draw';
  static override initial = 'idle';

  override onEnter = () => {
    // Initial implementation
  };
}
