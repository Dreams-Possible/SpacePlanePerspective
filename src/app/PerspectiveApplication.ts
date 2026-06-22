import { type Viewpoint } from "../domain/viewpoint";
import { Screen2D, defaultScreen2DConfig } from "../screen-2d/Screen2D";
import { MouseViewpointProvider } from "../viewpoint-provider/MouseViewpointProvider";
import { Virtual3DScene } from "../virtual-3d-scene/Virtual3DScene";
import { TelemetryPanel } from "../ui/TelemetryPanel";

export class PerspectiveApplication {
  private readonly sceneHost: HTMLElement;
  private readonly viewpointProvider: MouseViewpointProvider;
  private readonly screen2D = new Screen2D(defaultScreen2DConfig);
  private readonly virtual3DScene: Virtual3DScene;
  private readonly telemetry: TelemetryPanel;
  private activeViewpoint: Viewpoint;
  private frameHandle = 0;

  constructor(private readonly root: HTMLElement) {
    this.root.className = "app-shell";

    this.sceneHost = document.createElement("section");
    this.sceneHost.className = "scene-host";
    this.sceneHost.setAttribute("aria-label", "Perspective scene");
    this.root.append(this.sceneHost);

    this.viewpointProvider = new MouseViewpointProvider(this.sceneHost);
    this.activeViewpoint = this.viewpointProvider.getLatest();

    this.virtual3DScene = new Virtual3DScene(
      this.sceneHost,
      this.screen2D.getConfig(),
    );
    this.telemetry = new TelemetryPanel(this.root, {
      resetViewpoint: () => this.viewpointProvider.reset(),
    });
  }

  async start(): Promise<void> {
    this.viewpointProvider.subscribe((viewpoint) => {
      this.activeViewpoint = viewpoint;
    });

    await this.viewpointProvider.start();
    this.loop(0);
  }

  stop(): void {
    cancelAnimationFrame(this.frameHandle);
    this.viewpointProvider.stop();
    this.virtual3DScene.dispose();
  }

  private readonly loop = (timeMs: number): void => {
    const renderView = this.screen2D.createRenderView(this.activeViewpoint);

    this.virtual3DScene.render(renderView, timeMs);
    this.telemetry.update(this.activeViewpoint);
    this.frameHandle = requestAnimationFrame(this.loop);
  };
}
