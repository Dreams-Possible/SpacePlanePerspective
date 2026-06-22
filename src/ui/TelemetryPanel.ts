import type { ViewpointSample } from "../types/viewpoint";
import type { ProjectionFrame } from "../projection/OffAxisProjectionSolver";

export interface TelemetryPanelActions {
  resetViewpoint(): void;
}

export class TelemetryPanel {
  private readonly root: HTMLElement;
  private readonly sourceValue: HTMLElement;
  private readonly statusValue: HTMLElement;
  private readonly xValue: HTMLElement;
  private readonly yValue: HTMLElement;
  private readonly zValue: HTMLElement;
  private readonly confidenceValue: HTMLElement;
  private readonly frustumValue: HTMLElement;

  constructor(
    host: HTMLElement,
    actions: TelemetryPanelActions,
  ) {
    this.root = document.createElement("aside");
    this.root.className = "telemetry-panel";
    this.root.setAttribute("aria-label", "Tracking telemetry");

    const title = document.createElement("div");
    title.className = "panel-title";
    title.textContent = "Viewpoint";

    const resetButton = document.createElement("button");
    resetButton.className = "icon-button";
    resetButton.type = "button";
    resetButton.title = "Reset viewpoint";
    resetButton.setAttribute("aria-label", "Reset viewpoint");
    resetButton.textContent = "↺";
    resetButton.addEventListener("click", actions.resetViewpoint);

    const header = document.createElement("div");
    header.className = "panel-header";
    header.append(title, resetButton);

    this.sourceValue = this.createValue("Source");
    this.statusValue = this.createValue("Status");
    this.xValue = this.createValue("X");
    this.yValue = this.createValue("Y");
    this.zValue = this.createValue("Z");
    this.confidenceValue = this.createValue("Conf");
    this.frustumValue = this.createValue("Frustum");

    this.root.append(
      header,
      this.sourceValue,
      this.statusValue,
      this.xValue,
      this.yValue,
      this.zValue,
      this.confidenceValue,
      this.frustumValue,
    );
    host.append(this.root);
  }

  update(sample: ViewpointSample, frame: ProjectionFrame): void {
    const eye = sample.centerEye.position;
    this.setValue(this.sourceValue, sample.source);
    this.setValue(this.statusValue, sample.status);
    this.setValue(this.xValue, `${eye.x.toFixed(3)} m`);
    this.setValue(this.yValue, `${eye.y.toFixed(3)} m`);
    this.setValue(this.zValue, `${eye.z.toFixed(3)} m`);
    this.setValue(this.confidenceValue, sample.centerEye.confidence.toFixed(2));
    this.setValue(
      this.frustumValue,
      `${frame.debugFrustum.left.toFixed(3)} ${frame.debugFrustum.right.toFixed(3)}`,
    );
  }

  private createValue(label: string): HTMLElement {
    const row = document.createElement("div");
    row.className = "readout";

    const key = document.createElement("span");
    key.className = "readout-key";
    key.textContent = label;

    const value = document.createElement("span");
    value.className = "readout-value";
    value.textContent = "-";

    row.append(key, value);
    return row;
  }

  private setValue(row: HTMLElement, value: string): void {
    const valueElement = row.querySelector<HTMLElement>(".readout-value");
    if (valueElement) {
      valueElement.textContent = value;
    }
  }
}

