# 016 MediaPipe眼部关键点摄像头输入接入记录

日期：2026-06-22

## 目标

把摄像头视点提供器从浏览器原生 `FaceDetector` 和亮度重心试验方案，改为兼容性更好的 MediaPipe Face Landmarker。

核心接口保持不变：

```text
Viewpoint {
  position: Vector3Meters
}
```

## 背景

浏览器原生 `FaceDetector` 并不是所有主流浏览器都稳定支持，Edge 等环境可能不可用。为了更广泛兼容，摄像头视点源需要引入成熟的浏览器端视觉库。

## 内容

新增运行依赖：

```text
@mediapipe/tasks-vision@0.10.35
```

新增本地静态资源：

```text
public/mediapipe/models/face_landmarker.task
public/mediapipe/wasm/
```

代码变化：

- `CameraViewpointProvider` 改用 MediaPipe `FaceLandmarker`。
- 摄像头输入只取眼部关键点二维中心作为 XY。
- Z 暂时固定为 0.72 m。
- 检测频率限制为约 11 FPS，降低 CPU 占用。
- 使用 CPU delegate，优先保证普通电脑和浏览器兼容。
- 移除亮度重心 fallback，避免画面亮暗导致视点漂移。
- 应用层中文注释重新整理，修复旧编码乱码。
- 修复状态面板重置按钮字符串损坏问题。

## 当前限制

- 没有做屏幕和摄像头几何标定。
- Z 没有使用深度或人脸尺寸估计。
- 没有显示摄像头预览和关键点叠加图。
- 首次切换到 Camera 时需要加载 WASM 和模型，可能有短暂停顿。

## 验证

已执行：

```text
npm.cmd run build
npm.cmd audit --audit-level=moderate
```

结果：

```text
构建通过
found 0 vulnerabilities
```

构建提示：

```text
Some chunks are larger than 500 kB after minification.
```

说明：

- 这是前端包体积提示，不是构建失败。
- 当前主要由 Three.js 和 MediaPipe 前端封装造成。

## 变更记录

- 2026-06-22：接入 MediaPipe Face Landmarker 摄像头输入。
