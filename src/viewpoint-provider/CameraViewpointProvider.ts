import type { Viewpoint, ViewpointListener } from "../domain/viewpoint";
import { ViewpointEmitter, type ViewpointProvider } from "./ViewpointProvider";

declare global {
  interface Window {
    FaceDetector?: new (options?: {
      fastMode?: boolean;
      maxDetectedFaces?: number;
    }) => {
      detect(source: CanvasImageSource): Promise<
        Array<{
          boundingBox: DOMRectReadOnly;
        }>
      >;
    };
  }
}

export interface CameraViewpointProviderOptions {
  horizontalRangeMeters: number;
  verticalRangeMeters: number;
  fixedDistanceMeters: number;
  sampleWidth: number;
  sampleHeight: number;
}

const defaultOptions: CameraViewpointProviderOptions = {
  horizontalRangeMeters: 0.3,
  verticalRangeMeters: 0.18,
  fixedDistanceMeters: 0.72,
  sampleWidth: 160,
  sampleHeight: 120,
};

export class CameraViewpointProvider implements ViewpointProvider {
  private readonly emitter = new ViewpointEmitter();
  private readonly options: CameraViewpointProviderOptions;
  private readonly video = document.createElement("video");
  private readonly canvas = document.createElement("canvas");
  private readonly context: CanvasRenderingContext2D;
  private readonly faceDetector = window.FaceDetector
    ? new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 })
    : undefined;
  private stream: MediaStream | undefined;
  private frameHandle = 0;
  private active = false;
  private latest: Viewpoint = {
    position: { x: 0, y: 0, z: 0.72 },
  };

  constructor(options: Partial<CameraViewpointProviderOptions> = {}) {
    this.options = { ...defaultOptions, ...options };
    this.latest = {
      position: { x: 0, y: 0, z: this.options.fixedDistanceMeters },
    };
    this.canvas.width = this.options.sampleWidth;
    this.canvas.height = this.options.sampleHeight;

    const context = this.canvas.getContext("2d", {
      willReadFrequently: true,
    });
    if (!context) {
      throw new Error("Camera viewpoint provider cannot create 2D context.");
    }
    this.context = context;

    this.video.muted = true;
    this.video.playsInline = true;
  }

  async start(): Promise<void> {
    if (this.active) {
      return;
    }

    await this.ensureCameraPermission();
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: "user",
      },
    });

    this.video.srcObject = this.stream;
    await this.video.play();
    this.active = true;
    this.tick();
    this.emitter.emit(this.latest);
  }

  stop(): void {
    this.active = false;
    cancelAnimationFrame(this.frameHandle);
    this.video.pause();
    this.video.srcObject = null;

    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = undefined;
    }
  }

  getLatest(): Viewpoint {
    return this.latest;
  }

  subscribe(listener: ViewpointListener): () => void {
    return this.emitter.subscribe(listener);
  }

  private async ensureCameraPermission(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("This browser does not support camera capture.");
    }

    if (!navigator.permissions?.query) {
      return;
    }

    try {
      const result = await navigator.permissions.query({
        name: "camera" as PermissionName,
      });
      if (result.state === "denied") {
        throw new Error("Camera permission has been denied by the browser.");
      }
    } catch (error) {
      if (error instanceof Error && error.message.includes("denied")) {
        throw error;
      }
    }
  }

  private readonly tick = (): void => {
    if (!this.active) {
      return;
    }

    void this.updateFromCameraFrame();
    this.frameHandle = requestAnimationFrame(this.tick);
  };

  private async updateFromCameraFrame(): Promise<void> {
    if (this.video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      return;
    }

    const center = await this.detectImageCenter();
    this.latest = this.createViewpoint(center);
    this.emitter.emit(this.latest);
  }

  private async detectImageCenter(): Promise<{
    x: number;
    y: number;
    width: number;
    height: number;
  }> {
    if (this.faceDetector) {
      try {
        const faces = await this.faceDetector.detect(this.video);
        const face = faces[0];
        if (face) {
          return {
            x: face.boundingBox.x + face.boundingBox.width / 2,
            y: face.boundingBox.y + face.boundingBox.height / 2,
            width: this.video.videoWidth || this.options.sampleWidth,
            height: this.video.videoHeight || this.options.sampleHeight,
          };
        }
      } catch {
        // Fall back to luminance centroid when native face detection fails.
      }
    }

    return this.detectLuminanceCenter();
  }

  private detectLuminanceCenter(): {
    x: number;
    y: number;
    width: number;
    height: number;
  } {
    const { sampleWidth, sampleHeight } = this.options;
    this.context.drawImage(this.video, 0, 0, sampleWidth, sampleHeight);
    const data = this.context.getImageData(0, 0, sampleWidth, sampleHeight).data;
    let weightSum = 0;
    let xSum = 0;
    let ySum = 0;

    for (let y = 0; y < sampleHeight; y += 2) {
      for (let x = 0; x < sampleWidth; x += 2) {
        const index = (y * sampleWidth + x) * 4;
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];
        const brightness = (r + g + b) / 3;
        const weight = Math.max(0, brightness - 36);

        weightSum += weight;
        xSum += x * weight;
        ySum += y * weight;
      }
    }

    if (weightSum <= 0) {
      return {
        x: sampleWidth / 2,
        y: sampleHeight / 2,
        width: sampleWidth,
        height: sampleHeight,
      };
    }

    return {
      x: xSum / weightSum,
      y: ySum / weightSum,
      width: sampleWidth,
      height: sampleHeight,
    };
  }

  private createViewpoint(center: {
    x: number;
    y: number;
    width: number;
    height: number;
  }): Viewpoint {
    const normalizedX = (center.x / Math.max(center.width, 1)) * 2 - 1;
    const normalizedY = (center.y / Math.max(center.height, 1)) * 2 - 1;

    return {
      position: {
        x: -normalizedX * this.options.horizontalRangeMeters,
        y: -normalizedY * this.options.verticalRangeMeters,
        z: this.options.fixedDistanceMeters,
      },
    };
  }
}
