# 基于视点跟踪的动态透视校正投影系统

这是一个用于验证“视点跟踪 + 动态透视投影校正”原理的浏览器原型项目。

项目当前处于第一阶段：先用低门槛、低硬件要求的 Web 技术跑通基本效果，再逐步替换或增强视点输入、标定和渲染能力。

## 当前能力

- 使用 `None` 作为默认视点提供器，输出稳定的复位视点。
- 使用鼠标位置和滚轮模拟观察者的三维相对位置。
- 使用摄像头和 MediaPipe Face Landmarker 估计眼部二维位置，Z 轴暂时固定。
- 使用 Three.js 渲染规则化 3D 测试场景，用于观察动态透视变化。
- 摄像头预览默认关闭，可在调试时查看原始帧、脸部轮廓、眼部关键点和解算出的视点位置。

## 核心结构

项目按三个并列逻辑对象组织：

```text
ViewpointProvider 视点提供器对象
Screen2D          屏幕2D对象
Virtual3DScene    虚拟3D场景对象
```

数据流为：

```text
ViewpointProvider -> Screen2D -> Virtual3DScene
```

这表示数据传递方向，不表示对象包含关系。

## 运行方式

```powershell
npm.cmd install
npm.cmd run dev
```

然后在浏览器中打开：

```text
http://127.0.0.1:5173
```

摄像头能力诊断页：

```text
http://127.0.0.1:5173/camera-probe.html
```

## 文档入口

主要文档在 `docs/` 目录：

```text
docs/架构设计.md
docs/技术路线.md
docs/项目结构说明.md
docs/环境与依赖清单.md
docs/文档索引.md
```

阶段性变更记录保存在：

```text
docs/迭代记录/
```
