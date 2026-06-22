import type { Viewpoint } from "../domain/viewpoint";

export type ViewpointProviderKind = "mouse" | "camera";

export interface TelemetryPanelActions {
  resetViewpoint(): void;
  setViewpointProvider(kind: ViewpointProviderKind): void;
}

export class TelemetryPanel {
  private readonly root: HTMLElement;
  private readonly providerSelect: HTMLSelectElement;
  private readonly providerStatusValue: HTMLElement;
  private readonly xValue: HTMLElement;
  private readonly yValue: HTMLElement;
  private readonly zValue: HTMLElement;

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
    resetButton.textContent = "R";
    resetButton.addEventListener("click", actions.resetViewpoint);

    const header = document.createElement("div");
    header.className = "panel-header";
    header.append(title, resetButton);

    this.providerSelect = document.createElement("select");
    this.providerSelect.className = "provider-select";
    this.providerSelect.setAttribute("aria-label", "Viewpoint provider");
    this.providerSelect.append(
      createOption("mouse", "Mouse"),
      createOption("camera", "Camera"),
    );
    this.providerSelect.value = "mouse";
    this.providerSelect.addEventListener("change", () => {
      actions.setViewpointProvider(
        this.providerSelect.value as ViewpointProviderKind,
      );
    });

    this.providerStatusValue = this.createValue("Provider");
    this.xValue = this.createValue("X");
    this.yValue = this.createValue("Y");
    this.zValue = this.createValue("Z");

    this.root.append(
      header,
      this.providerSelect,
      this.providerStatusValue,
      this.xValue,
      this.yValue,
      this.zValue,
    );
    host.append(this.root);
  }

  update(viewpoint: Viewpoint): void {
    const eye = viewpoint.position;
    this.setValue(this.xValue, `${eye.x.toFixed(3)} m`);
    this.setValue(this.yValue, `${eye.y.toFixed(3)} m`);
    this.setValue(this.zValue, `${eye.z.toFixed(3)} m`);
  }

  setProviderKind(kind: ViewpointProviderKind): void {
    this.providerSelect.value = kind;
  }

  setProviderStatus(status: string): void {
    this.setValue(this.providerStatusValue, status);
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
      valueElement.title = value;
    }
  }
}

function createOption(
  value: ViewpointProviderKind,
  label: string,
): HTMLOptionElement {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = label;
  return option;
}
