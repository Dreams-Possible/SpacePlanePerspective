import type {
  TrackingCapabilities,
  ViewpointListener,
  ViewpointSample,
} from "../types/viewpoint";

export interface ViewpointProvider {
  start(): Promise<void>;
  stop(): void;
  getLatest(): ViewpointSample;
  subscribe(listener: ViewpointListener): () => void;
  getCapabilities(): TrackingCapabilities;
}

export class ViewpointEmitter {
  private listeners = new Set<ViewpointListener>();

  subscribe(listener: ViewpointListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(sample: ViewpointSample): void {
    for (const listener of this.listeners) {
      listener(sample);
    }
  }
}

