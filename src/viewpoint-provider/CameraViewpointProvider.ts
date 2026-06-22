import type { Viewpoint, ViewpointListener } from "../domain/viewpoint";
import { ViewpointEmitter, type ViewpointProvider } from "./ViewpointProvider";

export class CameraViewpointProvider implements ViewpointProvider {
  private readonly emitter = new ViewpointEmitter();
  private latest: Viewpoint = {
    position: { x: 0, y: 0, z: 0.72 },
  };

  async start(): Promise<void> {
    this.emitter.emit(this.latest);
  }

  stop(): void {
    return;
  }

  getLatest(): Viewpoint {
    return this.latest;
  }

  subscribe(listener: ViewpointListener): () => void {
    return this.emitter.subscribe(listener);
  }
}

