import { OffAxisProjectionSolver } from "../projection/OffAxisProjectionSolver";
import { defaultScreenWindow } from "../projection/ScreenWindow";
import { SceneRenderer } from "../scene/SceneRenderer";
import { CameraEyeTrackerProvider } from "../tracking/CameraEyeTrackerProvider";
import { MouseViewpointProvider } from "../tracking/MouseViewpointProvider";
import { TelemetryPanel } from "../ui/TelemetryPanel";
import type { ViewpointSample } from "../types/viewpoint";

export class PerspectiveApplication {
  private readonly sceneHost: HTMLElement;
  private readonly renderer: SceneRenderer;
  private readonly projection = new OffAxisProjectionSolver();
  private readonly mouseProvider: MouseViewpointProvider;
  private readonly cameraProvider = new CameraEyeTrackerProvider();
  private readonly telemetry: TelemetryPanel;
  private activeSample: ViewpointSample;
  private frameHandle = 0;

  constructor(private readonly root: HTMLElement) {
    this.root.className = "app-shell";

    this.sceneHost = document.createElement("section");
    this.sceneHost.className = "scene-host";
    this.sceneHost.setAttribute("aria-label", "Perspective scene");
    this.root.append(this.sceneHost);

    this.mouseProvider = new MouseViewpointProvider(this.sceneHost);
    this.activeSample = this.mouseProvider.getLatest();

    this.renderer = new SceneRenderer(this.sceneHost, defaultScreenWindow);
    this.telemetry = new TelemetryPanel(this.root, {
      resetViewpoint: () => this.mouseProvider.reset(),
    });
  }

  async start(): Promise<void> {
    this.mouseProvider.subscribe((sample) => {
      this.activeSample = sample;
    });

    await this.cameraProvider.start();
    await this.mouseProvider.start();
    this.loop(0);
  }

  stop(): void {
    cancelAnimationFrame(this.frameHandle);
    this.mouseProvider.stop();
    this.cameraProvider.stop();
    this.renderer.dispose();
  }

  private readonly loop = (timeMs: number): void => {
    const frame = this.projection.solve({
      screen: defaultScreenWindow,
      viewpoint: this.activeSample,
    });

    this.renderer.applyProjection(frame);
    this.renderer.render(timeMs);
    this.telemetry.update(this.activeSample, frame);
    this.frameHandle = requestAnimationFrame(this.loop);
  };
}

