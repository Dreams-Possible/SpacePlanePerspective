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
  Scene,
  WebGLRenderer,
} from "three";
import type { RenderView, Screen2DConfig } from "../screen-2d/Screen2D";

export class Virtual3DScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera: PerspectiveCamera;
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

  render(renderView: RenderView, _timeMs: number): void {
    this.applyRenderView(renderView);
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

  private buildScene(): void {
    this.scene.add(new AmbientLight("#d6eef6", 1.8));

    const keyLight = new DirectionalLight("#f6f1d5", 3.2);
    keyLight.position.set(0.8, 1.4, 1.2);
    this.scene.add(keyLight);

    const fillLight = new DirectionalLight("#68b8ff", 1.8);
    fillLight.position.set(-1.2, 0.4, -1.6);
    this.scene.add(fillLight);

    this.addScreenFrame();
    this.addDepthGrid();
    this.addTestObjects();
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
    const grid = new GridHelper(2.4, 12, "#58d6b2", "#24343a");
    grid.position.set(0, -0.24, -1.6);
    this.content.add(grid);
  }

  private addTestObjects(): void {
    const palette = ["#ffcf66", "#58d6b2", "#f26d6d", "#7aa7ff"];
    const geometry = new BoxGeometry(0.12, 0.12, 0.12);
    const edgeGeometry = new EdgesGeometry(geometry);
    const edgeMaterial = new LineBasicMaterial({ color: "#050607" });
    const columns = [-0.24, 0, 0.24];
    const rows = [-0.12, 0.12];
    const depths = [-0.7, -1.15, -1.6, -2.05];
    let index = 0;

    for (const z of depths) {
      for (const y of rows) {
        for (const x of columns) {
          this.addCubeWithEdges({
            geometry,
            edgeGeometry,
            edgeMaterial,
            color: palette[index % palette.length],
            position: [x, y, z],
          });
          index += 1;
        }
      }
    }
  }

  private addCubeWithEdges(config: {
    geometry: BoxGeometry;
    edgeGeometry: EdgesGeometry;
    edgeMaterial: LineBasicMaterial;
    color: string;
    position: [number, number, number];
  }): void {
    const material = new MeshStandardMaterial({
      color: config.color,
      roughness: 0.42,
      metalness: 0.08,
    });
    const cubeGroup = new Group();
    const cube = new Mesh(config.geometry, material);
    const edge = new LineSegments(config.edgeGeometry, config.edgeMaterial);
    const [x, y, z] = config.position;

    cubeGroup.add(cube, edge);
    cubeGroup.position.set(x, y, z);
    this.content.add(cubeGroup);
  }

  private readonly resize = (): void => {
    const width = this.host.clientWidth || window.innerWidth;
    const height = this.host.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(height, 1);
  };
}
