# Git仓库状态

日期：2026-06-22

## 目标

在当前项目目录中创建独立 Git 仓库：

```text
C:\Users\Windows\Desktop\project\AutoAct\SpacePlanePerspective
```

## 背景

当前项目目录位于上一级仓库内部：

```text
C:\Users\Windows\Desktop\project\AutoAct
```

为了让本项目独立归档，建议在 `SpacePlanePerspective/` 内创建独立 Git 仓库。

## 曾经的执行结果

第一次尝试初始化时，由于当时会话权限限制，`.git` 目录无法写入，初始化未完成。

当时的核心报错：

```text
fatal: cannot copy ... templates/description ... .git/description: Permission denied
error: could not lock config file .git/config: Permission denied
```

## 当前结果

当前权限恢复后，已在项目目录完成独立 Git 仓库初始化：

```text
C:\Users\Windows\Desktop\project\AutoAct\SpacePlanePerspective\.git
```

仓库根目录确认结果：

```text
C:\Users\Windows\Desktop\project\AutoAct\SpacePlanePerspective
```

本地提交身份沿用本机已有 Git 配置：

```text
Mathrix <example@example.com>
```

## 后续处理方式

后续归档时，在项目目录执行：

```text
git add .
git commit -m "chore: 初始化视点透视原型项目"
```

## 注意事项

- `node_modules/` 和 `dist/` 已在 `.gitignore` 中排除。
- `public/mediapipe/` 已加入项目，用于保存可复现运行所需的 MediaPipe 静态资源，应进入 Git。
- 不建议把本项目直接混入上一级 `AutoAct` 仓库提交，除非你希望由父仓库统一管理。
- 如果本目录内已经存在完整 `.git/`，则以后应优先使用本目录仓库进行归档。

## 变更记录

- 2026-06-22：记录第一次 Git 初始化失败原因。
- 2026-06-22：更新说明，等待当前权限下重新初始化。
- 2026-06-22：当前权限恢复后，已完成项目目录独立 Git 仓库初始化。
- 2026-06-22：移除文件标题编号，作为当前 Git 状态活文档维护。
- 2026-06-22：记录 `public/mediapipe/` 作为项目运行时静态资源进入 Git。
