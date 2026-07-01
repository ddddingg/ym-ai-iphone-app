# 颜策 AI · iPhone 医美咨询 App v2.1

这是一个 iPhone 竖版 PWA 前端原型，基于 v2.0 继续增强到“可开发验证”的阶段。

## 新增能力

- 真实 MediaPipe FaceMesh 接入路径：通过 CDN 加载 `@mediapipe/face_mesh`。
- 相机识别：支持调用前置摄像头，并进行周期性点位识别。
- 相册上传：支持上传患者照片后绘制点位层。
- 离线兜底：算法、网络或权限不可用时，自动切换到演示 FaceMesh 点位，适合路演。
- 本地患者档案：通过 `localStorage` 保存本地患者列表。
- 项目模拟：保留前后对比滑杆、模拟强度、项目切换、报价联动。
- 咨询报告：支持编辑沟通话术，并导出 HTML 报告，可在浏览器中打印为 PDF。
- PWA：包含 manifest 与 service worker，可作为 Web App Demo 添加到主屏幕。

## 文件结构

```text
index.html
styles.css
app.js
manifest.webmanifest
service-worker.js
README.md
```

## 使用方式

直接打开 `index.html` 即可运行。若需要真实 MediaPipe 识别，需要浏览器能访问 CDN，并允许相机权限。

## 注意

当前版本仍是前端 Demo / PWA 原型，不是原生 iOS App，也不构成真实医疗诊断。最终治疗方案需由医生面诊确认。
