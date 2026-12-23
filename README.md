# 喵护 MiaoCare · 宠物健康助手智能体

《人工智能技术》期末项目 · 猫系「莓果奶咖」主题 · 面向家庭犬猫的循证健康咨询与就医分诊 Web 应用。

这是**用于 GitHub 网页上传和 Render 部署的最简运行版**。不包含大体积 Word、截图与开发素材；这些文件随课程完整交付包另行提交。

## 部署到 Render

1. 在 GitHub 新建空仓库，把本文件夹内的**全部内容**上传到仓库根目录（不是上传整个文件夹作为子目录）。
2. 登录 Render，点击 **New → Blueprint**，选择该 GitHub 仓库。
3. Render 自动读取 `render.yaml`：Runtime=Node，Build=`npm run build:kb`，Start=`npm start`，Plan=free。
4. `LLM_API_KEY` 留空即可使用内置演示引擎；如需真实大模型，再填自己的 OpenAI 兼容密钥。
5. 部署完成后复制 Render 显示的 HTTPS 地址，访问 `/api/health` 应返回 `"ok": true`。

## 功能

- 34 篇文献 / 115 个可检索小节 / 约 1.9 万字，15 项循证来源。
- 10 节点、9 条连接的可审计工作流；七章系统提示词；固定五栏结构化回答。
- 多轮上下文与风险升级；违规用药/危险偏方拒答；急症红旗优先。
- 51 项自动化测试全部通过；默认演示模式，零第三方运行依赖。

## 本地运行

需要 Node.js ≥ 22：

```powershell
npm start      # http://localhost:8787
npm test       # 51 项测试
```

> 仅用于健康科普与分诊演示，不替代执业兽医面诊、诊断或处方；急症请立即就医。
