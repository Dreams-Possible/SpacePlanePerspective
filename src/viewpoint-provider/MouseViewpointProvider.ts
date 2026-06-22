import type { Viewpoint, ViewpointListener } from "../domain/viewpoint";
import { ViewpointEmitter, type ViewpointProvider } from "./ViewpointProvider";

export interface MouseViewpointProviderOptions {
  horizontalRangeMeters: number;
  verticalRangeMeters: number;
  initialDistanceMeters: number;
  minDistanceMeters: number;
  maxDistanceMeters: number;
  wheelMetersPerDelta: number;
}

const defaultOptions: MouseViewpointProviderOptions = {
  horizontalRangeMeters: 0.3,
  verticalRangeMeters: 0.18,
  initialDistanceMeters: 0.72,
  minDistanceMeters: 0.28,
  maxDistanceMeters: 1.5,
  wheelMetersPerDelta: 0.0008,
};

export class MouseViewpointProvider implements ViewpointProvider {
  private readonly emitter = new ViewpointEmitter();
  private readonly options: MouseViewpointProviderOptions;
  private latest: Viewpoint;
  private active = false;
  private pointerX = 0;
  private pointerY = 0;
  private distanceMeters: number;

  constructor(
    private readonly target: HTMLElement,
    options: Partial<MouseViewpointProviderOptions> = {},
  ) {
    this.options = { ...defaultOptions, ...options };
    this.distanceMeters = this.options.initialDistanceMeters;
    this.latest = this.createViewpoint();
  }

  async start(): Promise<void> {
    if (this.active) {
      return;
    }

    this.active = true;
    this.target.addEventListener("pointermove", this.handlePointerMove);
    this.target.addEventListener("wheel", this.handleWheel, { passive: false });
    window.addEventListener("resize", this.handleResize);
    this.publish();
  }

  stop(): void {
    if (!this.active) {
      return;
    }

    this.active = false;
    this.target.removeEventListener("pointermove", this.handlePointerMove);
    this.target.removeEventListener("wheel", this.handleWheel);
    window.removeEventListener("resize", this.handleResize);
  }

  getLatest(): Viewpoint {
    return this.latest;
  }

  subscribe(listener: ViewpointListener): () => void {
    return this.emitter.subscribe(listener);
  }

  reset(): void {
    this.pointerX = 0;
    this.pointerY = 0;
    this.distanceMeters = this.options.initialDistanceMeters;
    this.publish();
  }

  private readonly handlePointerMove = (event: PointerEvent): void => {
    const rect = this.target.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    const ny = 1 - ((event.clientY - rect.top) / Math.max(rect.height, 1)) * 2;

    this.pointerX = clamp(nx, -1, 1);
    this.pointerY = clamp(ny, -1, 1);
    this.publish();
  };

  private readonly handleWheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.distanceMeters = clamp(
      this.distanceMeters + event.deltaY * this.options.wheelMetersPerDelta,
      this.options.minDistanceMeters,
      this.options.maxDistanceMeters,
    );
    this.publish();
  };

  private readonly handleResize = (): void => {
    this.publish();
  };

  private publish(): void {
    this.latest = this.createViewpoint();

    if (this.active) {
      this.emitter.emit(this.latest);
    }
  }

  private createViewpoint(): Viewpoint {
    return {
      position: {
        x: this.pointerX * this.options.horizontalRangeMeters,
        y: this.pointerY * this.options.verticalRangeMeters,
        z: this.distanceMeters,
      },
    };
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

