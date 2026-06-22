import {
  FaceLandmarker,
  FilesetResolver,
  type NormalizedLandmark,
} from "@mediapipe/tasks-vision";
import type { Viewpoint, ViewpointListener } from "../domain/viewpoint";
import { ViewpointEmitter, type ViewpointProvider } from "./ViewpointProvider";

type LegacyGetUserMedia = (
  constraints: MediaStreamConstraints,
  successCallback: (stream: MediaStream) => void,
  errorCallback: (error: DOMException) => void,
) => void;

declare global {
  interface Navigator {
    getUserMedia?: LegacyGetUserMedia;
    webkitGetUserMedia?: LegacyGetUserMedia;
    mozGetUserMedia?: LegacyGetUserMedia;
  }
}

export interface CameraViewpointProviderOptions {
  horizontalRangeMeters: number;
  verticalRangeMeters: number;
  fixedDistanceMeters: number;
  cameraWidth: number;
  cameraHeight: number;
  detectionIntervalMs: number;
  wasmAssetPath: string;
  modelAssetPath: string;
}

const defaultOptions: CameraViewpointProviderOptions = {
  horizontalRangeMeters: 0.3,
  verticalRangeMeters: 0.18,
  fixedDistanceMeters: 0.72,
  cameraWidth: 320,
  cameraHeight: 240,
  detectionIntervalMs: 90,
  wasmAssetPath: "/mediapipe/wasm",
  modelAssetPath: "/mediapipe/models/face_landmarker.task",
};

const eyeLandmarkIndexes = [33, 133, 263, 362] as const;

export type CameraRuntimeFailureListener = (error: Error) => void;

export class CameraViewpointProvider implements ViewpointProvider {
  // 对外仍然只表现为 ViewpointProvider；MediaPipe、视频流和关键点都封装在对象内部。
  private readonly emitter = new ViewpointEmitter();
  private readonly options: CameraViewpointProviderOptions;
  // video 不挂到页面上，只作为摄像头帧输入给 MediaPipe。
  private readonly video = document.createElement("video");
  private stream: MediaStream | undefined;
  private frameHandle = 0;
  private active = false;
  private recoveringStream = false;
  private runtimeFailureListeners = new Set<CameraRuntimeFailureListener>();
  // 模型初始化较重，缓存 Promise 可以避免快速切换 provider 时重复加载。
  private initializing: Promise<void> | undefined;
  private faceLandmarker: FaceLandmarker | undefined;
  private lastDetectionMs = 0;
  // 没检测到人脸时保持上一帧视点，避免画面突然跳回中心。
  private latest: Viewpoint;

  constructor(options: Partial<CameraViewpointProviderOptions> = {}) {
    this.options = { ...defaultOptions, ...options };
    this.latest = {
      position: { x: 0, y: 0, z: this.options.fixedDistanceMeters },
    };

    this.video.muted = true;
    this.video.playsInline = true;
  }

  async start(): Promise<void> {
    if (this.active) {
      return;
    }

    let stream: MediaStream | undefined;

    try {
      // 先打开摄像头，让浏览器在用户操作后的同一条调用链里弹出授权窗口。
      // MediaPipe 模型初始化较慢，放在授权之后可以避免用户看到“无响应”的切换状态。
      stream = await this.requestCameraStream();
      await this.ensureFaceLandmarker();

      this.stream = stream;
      this.video.srcObject = this.stream;
      await this.video.play();
      this.active = true;
      this.lastDetectionMs = 0;
      this.tick();
      this.emitter.emit(this.latest);
    } catch (error) {
      // start() 自己清理已经打开的摄像头流，保证 provider 离开 app 装配层后也不会泄漏资源。
      this.stopStream(stream);
      this.video.srcObject = null;
      throw error;
    }
  }

  stop(): void {
    this.active = false;
    cancelAnimationFrame(this.frameHandle);
    this.video.pause();
    this.video.srcObject = null;

    this.stopStream(this.stream);
    this.stream = undefined;
  }

  getLatest(): Viewpoint {
    return this.latest;
  }

  subscribe(listener: ViewpointListener): () => void {
    return this.emitter.subscribe(listener);
  }

  subscribeRuntimeFailure(listener: CameraRuntimeFailureListener): () => void {
    this.runtimeFailureListeners.add(listener);
    return () => {
      this.runtimeFailureListeners.delete(listener);
    };
  }

  private ensureCameraApiAvailable(): void {
    if (!window.isSecureContext) {
      throw new Error(
        `Camera capture is unavailable because this page is not in a secure context. Open http://127.0.0.1:5173 in an external Edge or Chrome window. ${this.createBrowserDiagnostics()}`,
      );
    }

    if (!navigator.mediaDevices && !this.hasLegacyGetUserMedia()) {
      throw new Error(
        `Camera capture API navigator.mediaDevices is unavailable and no legacy getUserMedia API exists. ${this.createBrowserDiagnostics()}`,
      );
    }

    if (
      navigator.mediaDevices &&
      !navigator.mediaDevices.getUserMedia &&
      !this.hasLegacyGetUserMedia()
    ) {
      throw new Error(
        `Camera capture API getUserMedia is unavailable. ${this.createBrowserDiagnostics()}`,
      );
    }
  }

  private stopStream(stream: MediaStream | undefined): void {
    if (!stream) {
      return;
    }

    for (const track of stream.getTracks()) {
      track.stop();
    }
  }

  private createBrowserDiagnostics(): string {
    const isTopLevelWindow = (() => {
      try {
        return window.top === window.self;
      } catch {
        return false;
      }
    })();

    return [
      `url=${window.location.href}`,
      `protocol=${window.location.protocol}`,
      `secureContext=${String(window.isSecureContext)}`,
      `topLevelWindow=${String(isTopLevelWindow)}`,
      `mediaDevices=${String(Boolean(navigator.mediaDevices))}`,
      `getUserMedia=${String(Boolean(navigator.mediaDevices?.getUserMedia))}`,
      `legacyGetUserMedia=${String(this.hasLegacyGetUserMedia())}`,
      `userAgent=${navigator.userAgent}`,
    ].join(" | ");
  }

  private hasLegacyGetUserMedia(): boolean {
    return Boolean(
      navigator.getUserMedia ||
        navigator.webkitGetUserMedia ||
        navigator.mozGetUserMedia,
    );
  }

  private async requestCameraStream(): Promise<MediaStream> {
    this.ensureCameraApiAvailable();

    const constraints: MediaStreamConstraints = {
      audio: false,
      video: {
        facingMode: "user",
        width: { ideal: this.options.cameraWidth },
        height: { ideal: this.options.cameraHeight },
      },
    };

    if (navigator.mediaDevices?.getUserMedia) {
      return navigator.mediaDevices.getUserMedia(constraints);
    }

    const legacyGetUserMedia =
      navigator.getUserMedia ||
      navigator.webkitGetUserMedia ||
      navigator.mozGetUserMedia;

    if (!legacyGetUserMedia) {
      throw new Error(
        `No camera capture API is available. ${this.createBrowserDiagnostics()}`,
      );
    }

    return new Promise((resolve, reject) => {
      legacyGetUserMedia.call(navigator, constraints, resolve, reject);
    });
  }

  private async ensureFaceLandmarker(): Promise<void> {
    if (this.faceLandmarker) {
      return;
    }

    this.initializing ??= this.createFaceLandmarker();
    await this.initializing;
  }

  private async createFaceLandmarker(): Promise<void> {
    // WASM 和模型放在 public/mediapipe/ 下，由 Vite 作为项目静态资源提供。
    const vision = await FilesetResolver.forVisionTasks(
      this.options.wasmAssetPath,
    );

    this.faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: this.options.modelAssetPath,
        // 第一阶段优先兼容性。GPU 可能更快，但更依赖浏览器和显卡驱动状态。
        delegate: "CPU",
      },
      runningMode: "VIDEO",
      numFaces: 1,
      minFaceDetectionConfidence: 0.5,
      minFacePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
      outputFaceBlendshapes: false,
      outputFacialTransformationMatrixes: false,
    });
  }

  private readonly tick = (timeMs = performance.now()): void => {
    if (!this.active) {
      return;
    }

    this.updateFromCameraFrame(timeMs);
    this.frameHandle = requestAnimationFrame(this.tick);
  };

  private updateFromCameraFrame(timeMs: number): void {
    if (!this.hasUsableCameraFrameSource()) {
      void this.recoverCameraStream();
      return;
    }

    // requestAnimationFrame 通常是 60 FPS，但人脸检测不需要每帧运行。
    // 降频检测可以减少 CPU 占用，渲染循环仍然用上一帧 Viewpoint 保持流畅。
    if (
      !this.faceLandmarker ||
      this.video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
      timeMs - this.lastDetectionMs < this.options.detectionIntervalMs
    ) {
      return;
    }

    this.lastDetectionMs = timeMs;
    const result = this.faceLandmarker.detectForVideo(this.video, timeMs);
    const face = result.faceLandmarks[0];
    // 当前只取双眼附近关键点的中心作为观察者 XY，不把非核心的置信度等信息暴露到 Viewpoint。
    const eyeCenter = face ? this.getEyeCenter(face) : undefined;

    if (!eyeCenter) {
      return;
    }

    this.latest = this.createViewpoint(eyeCenter);
    this.emitter.emit(this.latest);
  }

  private hasUsableCameraFrameSource(): boolean {
    if (!this.stream || this.stream.active === false) {
      return false;
    }

    const videoTracks = this.stream.getVideoTracks();
    if (videoTracks.length === 0) {
      return false;
    }

    const hasLiveTrack = videoTracks.some((track) => track.readyState === "live");
    if (!hasLiveTrack) {
      return false;
    }

    return true;
  }

  private async recoverCameraStream(): Promise<void> {
    if (!this.active || this.recoveringStream) {
      return;
    }

    this.recoveringStream = true;

    try {
      const nextStream = await this.requestCameraStream();
      this.stopStream(this.stream);
      this.stream = nextStream;
      this.video.srcObject = nextStream;
      await this.video.play();
      this.lastDetectionMs = 0;
    } catch (error) {
      const normalizedError =
        error instanceof Error ? error : new Error(String(error));
      this.stop();
      this.emitRuntimeFailure(normalizedError);
    } finally {
      this.recoveringStream = false;
    }
  }

  private emitRuntimeFailure(error: Error): void {
    for (const listener of this.runtimeFailureListeners) {
      listener(error);
    }
  }

  private getEyeCenter(
    landmarks: NormalizedLandmark[],
  ): { x: number; y: number } | undefined {
    // 33、133、263、362 是 MediaPipe Face Mesh 中常用的左右眼角附近关键点。
    // 平均后得到一个稳定的“眼部中心”，比直接用脸框中心更贴近真实视点。
    const points = eyeLandmarkIndexes
      .map((index) => landmarks[index])
      .filter((point): point is NormalizedLandmark => Boolean(point));

    if (points.length === 0) {
      return undefined;
    }

    const sum = points.reduce(
      (accumulator, point) => ({
        x: accumulator.x + point.x,
        y: accumulator.y + point.y,
      }),
      { x: 0, y: 0 },
    );

    return {
      x: sum.x / points.length,
      y: sum.y / points.length,
    };
  }

  private createViewpoint(center: { x: number; y: number }): Viewpoint {
    // MediaPipe 坐标是归一化图像坐标，左上角为 0。这里转换为以屏幕中心为 0 的米制偏移。
    const normalizedX = center.x * 2 - 1;
    const normalizedY = center.y * 2 - 1;

    return {
      position: {
        x: -normalizedX * this.options.horizontalRangeMeters,
        y: -normalizedY * this.options.verticalRangeMeters,
        z: this.options.fixedDistanceMeters,
      },
    };
  }
}
