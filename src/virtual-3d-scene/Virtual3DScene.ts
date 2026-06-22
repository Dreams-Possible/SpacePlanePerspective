import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  Color,
  DirectionalLight,
  EdgesGeometry,
  Float32BufferAttribute,
  GridHelper,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  WebGLRenderer,
} from "three";
import type { RenderView, Screen2DConfig } from "../screen-2d/Screen2D";

export class Virtual3DScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera: PerspectiveCamera;
  private readonly animatedObjects: Mesh[] = [];
  private readonly content = new Group();

  constructor(
    private readonly host: HTMLElement,
    private readonly screen: Screen2DConfig,
  ) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(new Color("#090b0d"), 1);
    this.renderer.domElement.className = "scene-canvas";
    this.host.append(this.renderer.domElement);

    this.camera = new PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      screen.nearMeters,
      screen.farMeters,
    );
    this.camera.rotation.set(0, 0, 0);

    this.scene.add(this.content);
    this.buildScene();
    this.resize();
    window.addEventListener("resize", this.resize);
  }

  dispose(): void {
    window.removeEventListener("resize", this.resize);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  render(renderView: RenderView, timeMs: number): void {
    this.applyRenderView(renderView);
    this.animate(timeMs);
    this.renderer.render(this.scene, this.camera);
  }

  private applyRenderView(renderView: RenderView): void {
    this.camera.position.copy(renderView.cameraPosition);
    this.camera.rotation.set(0, 0, 0);
    this.camera.projectionMatrix.copy(renderView.projectionMatrix4x4);
    this.camera.projectionMatrixInverse
      .copy(renderView.projectionMatrix4x4)
      .invert();
  }

  private animate(timeMs: number): void {
    const t = timeMs * 0.001;
    this.content.rotation.z = Math.sin(t * 0.18) * 0.015;

    for (let index = 0; index < this.animatedObjects.length; index += 1) {
      const object = this.animatedObjects[index];
      object.rotation.x = t * (0.24 + index * 0.015);
      object.rotation.y = t * (0.36 + index * 0.02);
    }
  }

  private buildScene(): void {
    this.scene.add(new AmbientLight("#d6eef6", 1.4));

    const keyLight = new DirectionalLight("#f6f1d5", 3.2);
    keyLight.position.set(0.8, 1.4, 1.2);
    this.scene.add(keyLight);

    const fillLight = new DirectionalLight("#68b8ff", 1.8);
    fillLight.position.set(-1.2, 0.4, -1.6);
    this.scene.add(fillLight);

    this.addScreenFrame();
    this.addDepthGrid();
    this.addTestObjects();
    this.addBackPlane();
  }

  private addScreenFrame(): void {
    const halfWidth = this.screen.widthMeters / 2;
    const halfHeight = this.screen.heightMeters / 2;
    const vertices = [
      -halfWidth,
      -halfHeight,
      0,
      halfWidth,
      -halfHeight,
      0,
      halfWidth,
      -halfHeight,
      0,
      halfWidth,
      halfHeight,
      0,
      halfWidth,
      halfHeight,
      0,
      -halfWidth,
      halfHeight,
      0,
      -halfWidth,
      halfHeight,
      0,
      -halfWidth,
      -halfHeight,
      0,
    ];
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
    const material = new LineBasicMaterial({ color: "#9ad7ff" });
    const frame = new LineSegments(geometry, material);
    this.scene.add(frame);
  }

  private addDepthGrid(): void {
    const grid = new GridHelper(4, 32, "#2bc7a7", "#26343b");
    grid.position.set(0, -0.22, -2);
    this.content.add(grid);
  }

  private addTestObjects(): void {
    const palette = ["#ffcf66", "#58d6b2", "#f26d6d", "#7aa7ff", "#f3f0e6"];
    const geometry = new BoxGeometry(0.12, 0.12, 0.12);

    const positions = [
      [-0.22, -0.08, -0.58],
      [0.16, 0.1, -0.82],
      [0.02, -0.02, -1.12],
      [-0.28, 0.12, -1.46],
      [0.26, -0.1, -1.82],
      [-0.04, 0.18, -2.22],
    ];

    for (let index = 0; index < positions.length; index += 1) {
      const material = new MeshStandardMaterial({
        color: palette[index % palette.length],
        roughness: 0.42,
        metalness: 0.08,
      });
      const cube = new Mesh(geometry, material);
      const [x, y, z] = positions[index];
      cube.position.set(x, y, z);
      cube.scale.setScalar(1 + index * 0.08);
      this.animatedObjects.push(cube);
      this.content.add(cube);

      const edge = new LineSegments(
        new EdgesGeometry(geometry),
        new LineBasicMaterial({ color: "#101418" }),
      );
      edge.position.copy(cube.position);
      edge.scale.copy(cube.scale);
      this.content.add(edge);
    }
  }

  private addBackPlane(): void {
    const plane = new Mesh(
      new PlaneGeometry(1.8, 1.1),
      new MeshStandardMaterial({
        color: "#111820",
        roughness: 0.8,
        metalness: 0,
      }),
    );
    plane.position.set(0, 0, -2.7);
    this.content.add(plane);
  }

  private readonly resize = (): void => {
    const width = this.host.clientWidth || window.innerWidth;
    const height = this.host.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(height, 1);
  };
}

