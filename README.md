# Vibe DCA Simulator

纳斯达克定投策略模拟器，基于 React + Vite 构建，支持单次模拟与固定时长滚动回测。

## 功能

- 多种定投策略对比（固定金额、逢低加码、价值平均等）
- 收益图表与操作历史
- 滚动回测：扫描不同起点，找出最优/最差入场时机

## 本地开发

```bash
npm install
npm run dev
```

## 部署到 Vercel

1. 将仓库导入 [Vercel](https://vercel.com/new)
2. Framework Preset 选择 **Vite**（或自动识别）
3. Build Command: `npm run build`
4. Output Directory: `dist`
5. 点击 Deploy

项目已包含 `vercel.json` 与 `/api/yahoo` Edge 代理，生产环境可拉取 Yahoo Finance 行情；失败时自动回退到内置历史数据。

## 技术栈

- React 19 + TypeScript + Vite
- Recharts
- 数据来源：Yahoo Finance（仅供学习模拟，不构成投资建议）