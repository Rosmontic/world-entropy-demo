# 世界熵 · WORLD ENTROPY

一个可直接在浏览器中试玩的非对称卡牌对战 DEMO。两名校订者围绕公共主世界与暗牌里世界展开对抗，通过四维数值、位置顺序和显现效果争夺世界的解释权。

## 试玩内容

- 完整人机对战，第一回合随机先手，此后每回合严格交替，最多 9 回合。
- 30～40 张可构筑卡组、开局 5 张手牌、每回合补至 5 张。
- 自行构筑卡组，或按均衡／A／B／C／O／Y 系列倾向由系统随机构筑。
- 灾祸级≤12、崩坏级≤7、终末级≤3；纯净、萌芽、隐秘不限制数量，同名卡至多 3 张。
- 1—6 号位出牌；跳过当前位置后本回合仍可返回，停止出牌才放弃剩余位置。
- 公共主世界乘数、里世界加数；先手计算 3、5 号位，后手计算 2、4、6 号位。
- 每次暗牌转明牌都会触发 `[显现]`，支持边界／中枢／限制次数变体。
- 弃牌与保留先于回合结算；蜂巢可永久成长。
- seed 输入、复制、随机生成与最近 10 场记录。
- 署名机制：开局秘密选择并同时公开，最多携带3张，独立于卡组。
- 挂载区展示 `[挂载]`、`[取胜]`、`[巡礼n]`、`[界域]` 效果。
- 结算展示代入实际数值的完整计分算式。
- 挂载区卡牌化陈列（含卡图与巡礼按钮），点击署名查看完整效果；卡牌库分校订牌／署名牌两组陈列。
- 卡牌效果栏截断＋悬停全文、点击效果栏查看详情；当前计分维度在四维栏高亮。
- 保留与结算弹窗附带只读"当前状态总览"；侧栏区分双方牌库／弃牌／移除（对手区域仅计数），我方移除区可查看且署名与校订牌分开陈列。
- 44 张常规卡牌定义（含 A72.1／A72.2 衍生围棋子）与 6 张署名牌；A 系 26 张均为独立卡图，B／C 白板梯 10 张共用通用白板卡图。
- 按固定等级顺序查看自己的牌库与弃牌区，不显示真实顺序。
- 卡牌库搜索与等级筛选、规则速查、校订记录。
- 桌面与手机响应式界面。

## 本地运行

需要 Node.js 20.19+ 或 22.12+。

```bash
npm install
npm run dev
```

开发服务器默认使用 Vite 地址。生产构建：

```bash
npm run build
npm run preview
```

## 测试

```bash
npm test          # 规则引擎单元测试
npm run lint      # 静态代码检查
npm run build     # 生产构建
```

`scripts/validate.mjs` 还会启动临时开发服务器，使用本机 Edge 完成一次真实浏览器试玩，并在结束后关闭服务器。可按本机浏览器路径调整脚本中的 `executablePath`。

## 仓库结构

```text
world-entropy-demo/       主程序（本仓库）
world-entropy-cards/      独立卡牌数据库
world-entropy-assets/     独立图片资源库
```

- [卡牌数据库](https://github.com/Rosmontic/world-entropy-cards)
- [图片资源库](https://github.com/Rosmontic/world-entropy-assets)

主程序内置两份资源的同步副本，以保证离线构建与 GitHub Pages 部署不依赖跨仓库请求：

- 卡牌副本：`src/data/cards.json`
- 卡图副本：`public/art/`

当三个仓库位于同一父目录时，可运行：

```bash
python scripts/sync_content.py
```

## 程序结构

```text
src/
  components/CardView.jsx  卡牌与卡背组件
  data/cards.json         卡牌数据同步副本
  game/engine.js          出牌、显现、效果、计分与 AI
  game/engine.test.js     规则测试
  App.jsx                 对局界面与弹窗
  App.css                 视觉与响应式布局
public/art/               原创 SVG 卡图同步副本
scripts/
  sync_content.py         内容同步
  validate.mjs            浏览器端完整回合验证
```

## 在线试玩

**[打开《世界熵》网页 DEMO](https://rosmontic.github.io/world-entropy-demo/)**

网页由 GitHub Actions 自动测试、构建并发布到 GitHub Pages。工作流位于 `.github/workflows/deploy.yml`，推送 `main` 即会触发部署；同时保留 `deploy.yml.example` 作为配置参考。Vite 使用相对资源路径，支持项目页子目录。

## DEMO 边界

这是前端单机 DEMO：没有账号、联网对战、云端存档或后端数据库。AI 仅根据公开主世界、当前维度和自己的手牌行动，不读取玩家暗牌。数值与强度仍需通过更多对局测试校准。

世界观与规则整合说明见 `docs/design.md`。
