import { type Viewpoint } from "../domain/viewpoint";
import { Screen2D, defaultScreen2DConfig } from "../screen-2d/Screen2D";
import { CameraViewpointProvider } from "../viewpoint-provider/CameraViewpointProvider";
import { MouseViewpointProvider } from "../viewpoint-provider/MouseViewpointProvider";
import type { ViewpointProvider } from "../viewpoint-provider/ViewpointProvider";
import { Virtual3DScene } from "../virtual-3d-scene/Virtual3DScene";
import {
  TelemetryPanel,
  type ViewpointProviderKind,
} from "../ui/TelemetryPanel";

export class PerspectiveApplication {
  // 画布宿主节点。鼠标视点提供器监听这个区域，虚拟 3D 场景也把 canvas 挂在这里。
  private readonly sceneHost: HTMLElement;
  // 三大并列对象之一：视点提供器对象的两个当前实现。
  // app 层只负责选择使用哪一个，不把鼠标或摄像头细节泄漏给 Screen2D / Virtual3DScene。
  private readonly mouseProvider: MouseViewpointProvider;
  private readonly cameraProvider = new CameraViewpointProvider();
  // 三大并列对象之一：屏幕 2D 对象。它把 Viewpoint 转换成 Virtual3DScene 可消费的 RenderView。
  private readonly screen2D = new Screen2D(defaultScreen2DConfig);
  // 三大并列对象之一：虚拟 3D 场景对象。它只接收 RenderView 并负责渲染。
  private readonly virtual3DScene: Virtual3DScene;
  // 临时调试 UI。它不是核心架构对象，只负责显示状态和接收用户切换 provider 的操作。
  private readonly telemetry: TelemetryPanel;
  // 当前正在工作的视点提供器。运行时可以在鼠标和摄像头之间切换。
  private activeProvider: ViewpointProvider;
  private activeProviderKind: ViewpointProviderKind = "mouse";
  // 每次切换 provider 时都要取消旧订阅，避免旧 provider 继续推送过期 Viewpoint。
  private unsubscribeViewpoint: (() => void) | undefined;
  // 当前管道里最新的 Viewpoint。渲染循环每帧用它生成 RenderView。
  private activeViewpoint: Viewpoint;
  private frameHandle = 0;

  constructor(private readonly root: HTMLElement) {
    this.root.className = "app-shell";

    this.sceneHost = document.createElement("section");
    this.sceneHost.className = "scene-host";
    this.sceneHost.setAttribute("aria-label", "Perspective scene");
    this.root.append(this.sceneHost);

    // 默认视点来源是鼠标。摄像头需要用户授权，所以不能在构造阶段主动启动。
    this.mouseProvider = new MouseViewpointProvider(this.sceneHost);
    this.activeProvider = this.mouseProvider;
    this.activeViewpoint = this.mouseProvider.getLatest();

    // Screen2D 和 Virtual3DScene 是并列对象，二者通过 RenderView 通信。
    // app 层负责把 screen2D.getConfig() 传给场景，用于绘制屏幕边框等验证辅助内容。
    this.virtual3DScene = new Virtual3DScene(
      this.sceneHost,
      this.screen2D.getConfig(),
    );
    // UI 的动作只回调到 app 层。app 再决定调用哪个 provider，避免 UI 直接依赖具体 provider。
    this.telemetry = new TelemetryPanel(this.root, {
      resetViewpoint: () => this.resetViewpoint(),
      setViewpointProvider: (kind) => {
        void this.useViewpointProvider(kind);
      },
    });
  }

  async start(): Promise<void> {
    // 启动默认 provider 后再进入渲染循环。
    // 渲染循环本身不关心视点来自鼠标还是摄像头。
    await this.useViewpointProvider("mouse");
    this.loop(0);
  }

  stop(): void {
    // 停止应用时按装配顺序释放：动画帧、视点订阅、当前 provider、3D 场景。
    cancelAnimationFrame(this.frameHandle);
    this.unsubscribeViewpoint?.();
    this.activeProvider.stop();
    this.virtual3DScene.dispose();
  }

  private async useViewpointProvider(kind: ViewpointProviderKind): Promise<void> {
    // 记录旧 provider。摄像头启动失败时回退，保证系统仍然有可用 Viewpoint。
    const previousKind = this.activeProviderKind;
    const nextProvider = this.getProvider(kind);

    // 切换前先停止旧 provider，并取消旧订阅。这样不会出现两个 provider 同时推动视点。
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
      // 摄像头 provider 会在 start() 内部触发浏览器权限流程。
      // 鼠标 provider 则只是绑定 pointer / wheel 事件。
      await this.activeProvider.start();
      this.activeViewpoint = this.activeProvider.getLatest();
      this.telemetry.setProviderStatus(kind);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.telemetry.setProviderStatus(`Camera failed`);

      if (kind === "camera") {
        // 摄像头不可用时自动回退到旧 provider，不让渲染管道断掉。
        await this.useViewpointProvider(previousKind);
        this.telemetry.setProviderStatus(`Camera failed: ${message}`);
      }
    }
  }

  private getProvider(kind: ViewpointProviderKind): ViewpointProvider {
    if (kind === "camera") {
      return this.cameraProvider;
    }

    return this.mouseProvider;
  }

  private resetViewpoint(): void {
    // 重置只对鼠标 provider 有意义。摄像头 provider 的视点来自实时画面，不能手动归零。
    if (this.activeProviderKind === "mouse") {
      this.mouseProvider.reset();
    }
  }

  private readonly loop = (timeMs: number): void => {
    // 核心管道：
    // ViewpointProvider -> Viewpoint -> Screen2D -> RenderView -> Virtual3DScene
    const renderView = this.screen2D.createRenderView(this.activeViewpoint);

    this.virtual3DScene.render(renderView, timeMs);
    this.telemetry.update(this.activeViewpoint);
    this.frameHandle = requestAnimationFrame(this.loop);
  };
}
