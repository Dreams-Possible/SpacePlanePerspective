import type { Viewpoint, ViewpointListener } from "../domain/viewpoint";
import { ViewpointEmitter, type ViewpointProvider } from "./ViewpointProvider";

export interface NoneViewpointProviderOptions {
  fixedDistanceMeters: number;
}

const defaultOptions: NoneViewpointProviderOptions = {
  fixedDistanceMeters: 0.72,
};

export class NoneViewpointProvider implements ViewpointProvider {
  private readonly emitter = new ViewpointEmitter();
  private readonly latest: Viewpoint;

  constructor(options: Partial<NoneViewpointProviderOptions> = {}) {
    const config = { ...defaultOptions, ...options };
    this.latest = {
      position: { x: 0, y: 0, z: config.fixedDistanceMeters },
    };
  }

  async start(): Promise<void> {
    this.emitter.emit(this.latest);
  }

  stop(): void {
    // None provider intentionally owns no external input resources.
  }

  getLatest(): Viewpoint {
    return this.latest;
  }

  subscribe(listener: ViewpointListener): () => void {
    return this.emitter.subscribe(listener);
  }
}
