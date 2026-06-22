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
  private readonly sceneHost: HTMLElement;
  private readonly mouseProvider: MouseViewpointProvider;
  private readonly cameraProvider = new CameraViewpointProvider();
  private readonly screen2D = new Screen2D(defaultScreen2DConfig);
  private readonly virtual3DScene: Virtual3DScene;
  private readonly telemetry: TelemetryPanel;
  private activeProvider: ViewpointProvider;
  private activeProviderKind: ViewpointProviderKind = "mouse";
  private unsubscribeViewpoint: (() => void) | undefined;
  private activeViewpoint: Viewpoint;
  private frameHandle = 0;

  constructor(private readonly root: HTMLElement) {
    this.root.className = "app-shell";

    this.sceneHost = document.createElement("section");
    this.sceneHost.className = "scene-host";
    this.sceneHost.setAttribute("aria-label", "Perspective scene");
    this.root.append(this.sceneHost);

    this.mouseProvider = new MouseViewpointProvider(this.sceneHost);
    this.activeProvider = this.mouseProvider;
    this.activeViewpoint = this.mouseProvider.getLatest();

    this.virtual3DScene = new Virtual3DScene(
      this.sceneHost,
      this.screen2D.getConfig(),
    );
    this.telemetry = new TelemetryPanel(this.root, {
      resetViewpoint: () => this.resetViewpoint(),
      setViewpointProvider: (kind) => {
        void this.useViewpointProvider(kind);
      },
    });
  }

  async start(): Promise<void> {
    await this.useViewpointProvider("mouse");
    this.loop(0);
  }

  stop(): void {
    cancelAnimationFrame(this.frameHandle);
    this.unsubscribeViewpoint?.();
    this.activeProvider.stop();
    this.virtual3DScene.dispose();
  }

  private async useViewpointProvider(kind: ViewpointProviderKind): Promise<void> {
    const previousKind = this.activeProviderKind;
    const nextProvider = this.getProvider(kind);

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
      await this.activeProvider.start();
      this.activeViewpoint = this.activeProvider.getLatest();
      this.telemetry.setProviderStatus(kind);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.telemetry.setProviderStatus(`Camera failed`);

      if (kind === "camera") {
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
    if (this.activeProviderKind === "mouse") {
      this.mouseProvider.reset();
    }
  }

  private readonly loop = (timeMs: number): void => {
    const renderView = this.screen2D.createRenderView(this.activeViewpoint);

    this.virtual3DScene.render(renderView, timeMs);
    this.telemetry.update(this.activeViewpoint);
    this.frameHandle = requestAnimationFrame(this.loop);
  };
}
