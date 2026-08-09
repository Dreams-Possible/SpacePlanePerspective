import type { Viewpoint, ViewpointListener } from "../domain/viewpoint";

export interface ViewpointProvider {
  start(): Promise<void>;
  stop(): void;
  getLatest(): Viewpoint;
  subscribe(listener: ViewpointListener): () => void;
}

export class ViewpointEmitter {
  private listeners = new Set<ViewpointListener>();

  subscribe(listener: ViewpointListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(viewpoint: Viewpoint): void {
    for (const listener of this.listeners) {
      listener(viewpoint);
    }
  }
}

