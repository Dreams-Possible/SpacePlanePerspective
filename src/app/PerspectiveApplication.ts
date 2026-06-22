import { type Viewpoint } from "../domain/viewpoint";
import { Screen2D, defaultScreen2DConfig } from "../screen-2d/Screen2D";
import {
  TelemetryPanel,
  type ViewpointProviderKind,
} from "../ui/TelemetryPanel";
import { CameraViewpointProvider } from "../viewpoint-provider/CameraViewpointProvider";
import { MouseViewpointProvider } from "../viewpoint-provider/MouseViewpointProvider";
import { NoneViewpointProvider } from "../viewpoint-provider/NoneViewpointProvider";
import type { ViewpointProvider } from "../viewpoint-provider/ViewpointProvider";
import { Virtual3DScene } from "../virtual-3d-scene/Virtual3DScene";

export class PerspectiveApplication {
  // 画布宿主节点。鼠标 provider 监听这个区域，3D 场景也把 canvas 挂在这里。
  private readonly sceneHost: HTMLElement;
  // ViewpointProvider 是三大并列对象之一。这里保留三个当前实现：空输入、鼠标模拟和摄像头追踪。
  private readonly noneProvider = new NoneViewpointProvider();
  private readonly mouseProvider: MouseViewpointProvider;
  private readonly cameraProvider = new CameraViewpointProvider();
  // Screen2D 是三大并列对象之一。它只负责把观察者位置换算成 3D 场景可消费的 RenderView。
  private readonly screen2D = new Screen2D(defaultScreen2DConfig);
  // Virtual3DScene 是三大并列对象之一。它只接收 RenderView，并把当前 3D 世界画出来。
  private readonly virtual3DScene: Virtual3DScene;
  // TelemetryPanel 是临时审查 UI，不属于核心架构对象。它只显示状态并把用户操作回传给 app 层。
  private readonly telemetry: TelemetryPanel;
  // 当前正在工作的视点提供器。切换输入源时只替换这一段管道的源头。
  private activeProvider: ViewpointProvider;
  private activeProviderKind: ViewpointProviderKind = "none";
  // 每次切换 provider 都取消旧订阅，避免两个输入源同时推送 Viewpoint。
  private unsubscribeViewpoint: (() => void) | undefined;
  private readonly unsubscribeCameraRuntimeFailure: () => void;
  // 渲染循环读取这里的最新 Viewpoint，再交给 Screen2D 生成 RenderView。
  private activeViewpoint: Viewpoint;
  private frameHandle = 0;

  constructor(private readonly root: HTMLElement) {
    this.root.className = "app-shell";

    this.sceneHost = document.createElement("section");
    this.sceneHost.className = "scene-host";
    this.sceneHost.setAttribute("aria-label", "Perspective scene");
    this.root.append(this.sceneHost);

    // 默认使用空输入。摄像头需要用户授权，所以只能在用户切换到 Camera 后启动。
    this.mouseProvider = new MouseViewpointProvider(this.sceneHost);
    this.activeProvider = this.noneProvider;
    this.activeViewpoint = this.noneProvider.getLatest();

    // app 层只负责把三个并列对象串起来，不把鼠标、摄像头或 Three.js 细节散到别处。
    this.virtual3DScene = new Virtual3DScene(
      this.sceneHost,
      this.screen2D.getConfig(),
    );

    this.telemetry = new TelemetryPanel(this.root, {
      resetViewpoint: () => {
        void this.resetViewpoint();
      },
      setViewpointProvider: (kind) => {
        void this.useViewpointProvider(kind);
      },
      setCameraPreview: (enabled) => {
        this.cameraProvider.setPreviewEnabled(enabled);
      },
    });

    this.unsubscribeCameraRuntimeFailure =
      this.cameraProvider.subscribeRuntimeFailure((error) => {
        void this.handleCameraRuntimeFailure(error);
      });

    window.addEventListener("keydown", this.handleKeyDown);
  }

  async start(): Promise<void> {
    // 启动默认 provider 后进入渲染循环。循环本身不关心 Viewpoint 来自鼠标还是摄像头。
    await this.useViewpointProvider("none");
    this.loop(0);
  }

  stop(): void {
    // 停止顺序：动画帧、订阅、当前 provider、3D 场景资源。
    cancelAnimationFrame(this.frameHandle);
    this.unsubscribeViewpoint?.();
    this.unsubscribeCameraRuntimeFailure();
    window.removeEventListener("keydown", this.handleKeyDown);
    this.activeProvider.stop();
    this.virtual3DScene.dispose();
  }

  private async useViewpointProvider(kind: ViewpointProviderKind): Promise<void> {
    const previousKind = this.activeProviderKind;
    const nextProvider = this.getProvider(kind);

    // 切换前先停掉旧源头，保证管道始终只有一个 ViewpointProvider 在输出。
    this.unsubscribeViewpoint?.();
    this.activeProvider.stop();
    this.activeProvider = nextProvider;
    this.activeProviderKind = kind;
    this.telemetry.setProviderKind(kind);
    this.telemetry.setProviderStatus(`Starting ${kind}`);

    this.unsubscribeViewpoint = this.activeProvider.subscribe((viewpoint) => {
      this.activeViewpoint = viewpoint;
    });

    try {
      // 摄像头 provider 会在 start() 内部完成权限检查、视频流启动和人脸模型初始化。
      await this.activeProvider.start();
      this.activeViewpoint = this.activeProvider.getLatest();
      this.telemetry.setProviderStatus(kind);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      if (kind === "camera") {
        // 摄像头失败时回退到旧 provider。这样渲染管道不断线，用户仍然可以用鼠标验证效果。
        await this.useViewpointProvider(previousKind);
        this.telemetry.setProviderStatus(`Camera failed: ${message}`);
        return;
      }

      this.telemetry.setProviderStatus(`${kind} failed: ${message}`);
    }
  }

  private getProvider(kind: ViewpointProviderKind): ViewpointProvider {
    if (kind === "camera") {
      return this.cameraProvider;
    }

    if (kind === "mouse") {
      return this.mouseProvider;
    }

    return this.noneProvider;
  }

  private async resetViewpoint(): Promise<void> {
    // 全局复位回到空输入源，确保鼠标监听、摄像头流和预览面板都会走 provider 切换清理路径。
    this.cameraProvider.setPreviewEnabled(false);
    this.telemetry.setCameraPreviewEnabled(false);
    await this.useViewpointProvider("none");
  }

  private async handleCameraRuntimeFailure(error: Error): Promise<void> {
    if (this.activeProviderKind !== "camera") {
      return;
    }

    await this.useViewpointProvider("none");
    this.telemetry.setProviderStatus(`Camera lost: ${error.message}`);
  }

  private readonly loop = (timeMs: number): void => {
    // 核心管道：
    // ViewpointProvider -> Viewpoint -> Screen2D -> RenderView -> Virtual3DScene
    const renderView = this.screen2D.createRenderView(this.activeViewpoint);

    this.virtual3DScene.render(renderView, timeMs);
    this.telemetry.update(this.activeViewpoint);
    this.frameHandle = requestAnimationFrame(this.loop);
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (event.code !== "KeyR" || event.repeat || isEditableTarget(event.target)) {
      return;
    }

    event.preventDefault();
    void this.resetViewpoint();
  };
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  const tagName = target.tagName.toLowerCase();
  return (
    target.isContentEditable ||
    tagName === "input" ||
    tagName === "select" ||
    tagName === "textarea"
  );
}
