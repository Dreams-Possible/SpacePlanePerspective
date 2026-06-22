import type {
  TrackingCapabilities,
  ViewpointListener,
  ViewpointSample,
} from "../types/viewpoint";
import { ViewpointEmitter, type ViewpointProvider } from "./ViewpointProvider";

export class CameraEyeTrackerProvider implements ViewpointProvider {
  private readonly emitter = new ViewpointEmitter();
  private latest: ViewpointSample = {
    sampleId: 0,
    timestampMs: 0,
    source: "camera-eye-tracker",
    status: "unavailable",
    centerEye: {
      position: { x: 0, y: 0, z: 0.72 },
      confidence: 0,
    },
    metadata: {
      implementation: "placeholder",
    },
  };

  async start(): Promise<void> {
    this.latest = {
      ...this.latest,
      sampleId: this.latest.sampleId + 1,
      timestampMs: performance.now(),
      status: "unavailable",
    };
    this.emitter.emit(this.latest);
  }

  stop(): void {
    this.latest = {
      ...this.latest,
      sampleId: this.latest.sampleId + 1,
      timestampMs: performance.now(),
      status: "unavailable",
    };
    this.emitter.emit(this.latest);
  }

  getLatest(): ViewpointSample {
    return this.latest;
  }

  subscribe(listener: ViewpointListener): () => void {
    return this.emitter.subscribe(listener);
  }

  getCapabilities(): TrackingCapabilities {
    return {
      supportsCenterEye: true,
      supportsEyePair: true,
      supportsAbsoluteScale: false,
      requiresPermission: true,
      recommendedUpdateHz: 30,
    };
  }
}

