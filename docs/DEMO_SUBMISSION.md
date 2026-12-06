# 演示站与提交说明

## 这个演示是什么

公开演示站展示 **一次真实模型对话的录制**：话题“远程办公是否应成为知识工作的默认模式”，3 次用户发言，作者分身与虚构 AI 辩论团逐轮回应。录制于 2026-11-17，模型为知乎官方 `zhida-fast-1p5`，保留了分身说错和被追问后纠正的过程，没有修饰。

演示站 **没有后端、不调用模型、不需要任何凭证**，所以评委点开链接就能看。能做的事：

- 读作者画像：每条判断都带知乎原文来源，并写明“还不了解的部分”。
- 展开每条分身回应所依据的原话；右侧统计本场用了哪些原话。
- 在任意发言里选中一句话，试用“针对这句提问”（只演示界面，不会发送）。

演示站 **不能做的事**：发送新发言、生成总结、创建新讨论室、调查知乎答主。这些需要后端和模型凭证，见下文“完整版本地运行”。

## 部署演示站

演示站是 `apps/web` 的一次特殊构建：构建时设置 `NEXT_PUBLIC_DEMO=1`，首页即录制回放，需要后端的页面会跳回首页。

### Vercel（推荐）

1. 在 Vercel 导入 `myfines/backcast` 仓库，**Root Directory 选 `apps/web`**。
2. Environment Variables 添加 `NEXT_PUBLIC_DEMO` = `1`（Production 与 Preview 都要）。
3. 不需要设置 `API_BASE_URL`。部署后打开域名，应看到“Backcast 演示站 · 录制回放”。

### Docker

```sh
docker build -t backcast-demo --build-arg NEXT_PUBLIC_DEMO=1 apps/web
docker run --rm -p 3000:3000 backcast-demo
```

### 本地先看一眼

```sh
cd apps/web
npm ci
$env:NEXT_PUBLIC_DEMO='1'; npm run build; npm run start
```

（PowerShell 写法；bash 用 `NEXT_PUBLIC_DEMO=1 npm run build`。）

## 完整版本地运行（需要后端）

```sh
python -m pip install -r requirements.txt
python -m uvicorn services.api.main:app --host 127.0.0.1 --port 8000
cd apps/web && npm ci && npm run dev
```

讨论室发送发言、生成总结需要知乎官方凭证 `ZHIHU_ACCESS_SECRET`（见 `docs/OFFICIAL_API_SETUP.md` 与 `.env.example`）；没有凭证时页面会明确提示，不会编造回应。

公网部署完整版前，请设置 `PERSONA_ADMIN_TOKEN`、`TRUST_PROXY=1` 和限流相关变量，详见 `docs/BACKEND_REVIEW_2026-11-18.md`。

## 产品一句话

先说出你的观点，选一位作者的 AI 分身来讨论，邀请虚构的 AI 辩论团，再逐条检查每句回应所依据的作者原话。

## 与同类产品的区别

- 分身不是“像某人说话”，而是每条回应都必须带 **逐字存在的原文引用**，后端校验，不通过就重试，仍不通过就不展示。
- 明确标注“AI 模拟，不是作者本人”，辩论团标注“虚构 AI 角色”，不代表任何真人。
- 讨论总结每一条都附对话中的原句，不判输赢；资料不足时承认未知。
- 选中一句话直接针对它提问，后端检查这句话确实出现在那条发言里。

## 如实说明的限制

- 演示站是录制回放，不是现场调用模型。
- 讨论总结、校验重试、选句提问、限流在真实模型上 **没有测过**，只用替身模型和自动化测试验证。
- 限流和额度保护是进程内的，只适用于单进程部署。
- 作者画像来自公开文字的快照，不能代表作者的全部观点或当前立场。
- 证据下载的内网地址检查存在理论上的 DNS 重绑定窗口，公网部署前建议加固。

## 评审要求对照

| 要求 | 位置 |
|---|---|
| 可运行 demo | 本文“部署演示站”与“完整版本地运行” |
| 开源使用披露 | `THIRD_PARTY_NOTICES.md`、`docs/OPEN_SOURCE_RESEARCH.md` |
| 测试记录 | `docs/TEST_RESULTS.md`；后端 `python -m unittest discover -s tests`（161 项），前端 `npm --prefix apps/web run test:e2e`（14 项） |
| AI 使用记录 | Claude Code 对话记录保存在本机 `~/.claude/projects/` 下；提交前请自行决定导出哪些、是否去掉本机路径 |
| 后端审查与改动 | `docs/BACKEND_REVIEW_2026-11-18.md` |
