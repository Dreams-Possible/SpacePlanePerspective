# Space Plane Perspective

一个在浏览器中验证“视点跟踪 + 动态离轴透视投影”效果的实验性原型。它根据观察者相对屏幕的位置实时调整 Three.js 投影矩阵，让普通显示器呈现类似“窗口通向三维空间”的视差效果。

项目当前处于原型阶段，重点是用低门槛的 Web 技术跑通视点输入、屏幕坐标换算和动态投影链路。

## 项目预览

### 动态透视主界面

![动态透视主界面](images/主界面.png)

### 视点输入选择

![None、Mouse 和 Camera 视点输入选择](images/视角模拟选择界面.png)

## 功能概览

- 提供 `None`、`Mouse`、`Camera` 三种可切换的视点输入源。
- 使用鼠标位置模拟观察者的水平和垂直位移，使用滚轮调整观察距离。
- 使用摄像头与 MediaPipe Face Landmarker 估计双眼中心位置。
- 使用 Three.js 渲染规则化 3D 测试场景，并实时应用离轴透视投影。
- 显示视点坐标、输入状态等调试信息。
- 提供可选的摄像头预览，叠加脸部轮廓、眼部关键点和视点解算结果。
- MediaPipe WASM 与模型文件随项目提供，运行时无需从 CDN 加载。

> 摄像头模式目前只估计视点的 X/Y 位移，Z 轴观察距离暂时固定为 `0.72 m`。

## 快速开始

### 环境要求

- Node.js 20 或更高版本
- npm
- 支持 WebGL 和摄像头 API 的现代浏览器

### 安装与运行

```powershell
git clone https://github.com/Dreams-Possible/SpacePlanePerspective.git
cd SpacePlanePerspective
npm.cmd install
npm.cmd run dev
```

打开 Vite 输出的本地地址，默认通常为：

```text
http://127.0.0.1:5173
```

摄像头能力诊断页：

```text
http://127.0.0.1:5173/camera-probe.html
```

### 生产构建

```powershell
npm.cmd run build
npm.cmd run preview
```

构建产物会生成在 `dist/` 目录中。

## 使用方式

页面右上角的控制面板用于选择视点输入源：

| 输入源 | 行为 |
|---|---|
| `None` | 使用稳定的中性视点，也是默认模式 |
| `Mouse` | 移动鼠标控制 X/Y，滚动滚轮控制观察距离 Z |
| `Camera` | 请求摄像头权限，通过眼部关键点估计 X/Y |

- 点击 `R` 可将应用恢复到默认的 `None` 输入源。
- 启用 `Preview` 可显示摄像头调试画面；该选项仅在摄像头模式下生效。
- 浏览器拒绝摄像头权限或初始化失败时，应用会保留可用的输入方式并显示状态信息。

摄像头模式涉及用户媒体权限，建议通过 `localhost` 或 HTTPS 访问。

## 架构

核心数据流由三个并列对象组成：

```text
ViewpointProvider  ──>  Screen2D  ──>  Virtual3DScene
视点输入                屏幕坐标换算       3D 场景与投影
```

`src/app/` 负责装配对象和驱动渲染循环，`src/domain/` 保存对象之间共享的最小数据结构，`src/ui/` 提供调试控制界面。

```text
src/
├─ app/                  应用装配与主循环
├─ domain/               共享领域数据结构
├─ screen-2d/            物理屏幕模型与坐标换算
├─ ui/                   调试控制面板
├─ viewpoint-provider/   空输入、鼠标和摄像头视点提供器
└─ virtual-3d-scene/     Three.js 场景与动态投影
```

箭头只表示数据传递方向，不表示对象之间的包含关系。

## 技术栈

- TypeScript
- Vite
- Three.js
- MediaPipe Tasks Vision

## 项目文档

- [架构设计](docs/架构设计.md)
- [技术路线](docs/技术路线.md)
- [项目结构说明](docs/项目结构说明.md)
- [环境与依赖清单](docs/环境与依赖清单.md)
- [文档索引](docs/文档索引.md)
- [迭代记录](docs/迭代记录/)

## 当前限制

- 摄像头输入尚未根据人脸尺度估计真实观察距离。
- 屏幕物理尺寸和摄像头位置仍使用原型配置，尚未提供完整标定流程。
- 当前场景用于验证投影原理，并非通用 3D 内容编辑或播放系统。

## License

本项目使用 [MIT License](LICENSE)。
