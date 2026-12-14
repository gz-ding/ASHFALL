# ASHFALL II · 灰烬前线「断轨」

**使用 Codex Astra 构建 · Built with Codex Astra**

一款可以离线玩的单人第一人称游戏。穿过铸造厂的北门，沿断轨进入铁路货场，在两片相连的工业废墟中应对四波无人机。也可以关掉界面，在秋日余晖和阵雨中自由探索。

[下载完整项目 ZIP](https://github.com/gz-ding/ASHFALL/archive/refs/heads/main.zip) · [观看 21 秒实机演示](media/AshfallII.mp4) · [场景与天气对比](media/compare.html)

![游戏主菜单与铸造厂](media/menu.jpg)

## 开始游戏

下载 ZIP 并解压，用支持 WebGL 2 的 Chrome 或 Edge 打开根目录的 `index.html`。首次进入需要等待贴图解码和着色器编译。游戏可以离线运行，无需安装游戏引擎或启动服务器。

只想试玩时，可以打开 [index.html 文件页](index.html)，点击 **Download raw file**，将这个约 42 MiB 的文件保存到本地后打开。要体验图片对比，请解压完整项目并打开 `media/compare.html`。

| 模式 | 玩法 |
| --- | --- |
| 漫游 | 选择铸造厂或铁路货场作为起点。沿铁轨走向龙门吊，观察雨后积水中的倒影。 |
| 休闲 | 在铸造厂完成前两波任务，穿过北门，抵达货场的橙色信标，补满护盾后迎接最后两波。 |
| 挑战 | 四波共 20 架无人机，波间护盾补给更少，最终波会遇到守卫机。 |

![阵雨中的铁路货场](media/rail-rain.jpg)

## 键鼠操作

| 按键 | 动作 |
| --- | --- |
| WASD / 鼠标 | 移动 / 转向 |
| 空格 / C / Shift | 跳跃 / 蹲下 / 冲刺，按住疾跑 |
| 左键 / 右键 / R | 持续发射 / 聚焦 / 充能 |
| T / B | 漫游时切换场景 / 切换余晖与阵雨 |
| H | 隐藏或恢复界面与手持装置，纯景模式下暂停发射 |
| Esc 或 P | 暂停，调整画质或重新开始 |

如果浏览器无法锁定光标，可按住鼠标右键拖动转向，也可以用方向键和 F 键操作。画面卡顿时，打开右上角的画质选项，切换到「流畅」。

## 从源码构建

项目使用 Three.js、WebGL 2 和 Web Audio。场景、天气、植被与碎块模拟的代码位于 [src](src/)，模型、贴图和天空环境位于 [assets](assets/)。在仓库根目录使用 Python 3.10 或更高版本运行以下命令，重新生成 `index.html`。

```sh
python src/pack.py
```

如果已安装桌面版 Chrome 和 Node.js，可通过以下命令在断网浏览器环境中检查漫游、暂停、重开、跨区与两档难度通关。

```sh
npm install --no-save --package-lock=false playwright
node src/check.cjs
```

实机演示录制于漫游模式，由自动化键鼠输入驱动，按每秒 24 帧逐帧采集，使用游戏的 Web Audio 代码合成音频，再由 Blender 编码。视频帧率不代表设备的实时运行帧率。

## 素材与致谢

- [场景贴图与天空](assets/CREDITS.md)和[道具模型](assets/props/CREDITS.md)来自 Poly Haven，按 CC0 发布。各项资源的作者与原始链接见对应清单。
- [秋季植被](src/flora/CREDITS.md)由程序生成，包含白桦、灌木、杂草和落叶。
- Three.js 与加载器等组件使用 [MIT 许可](lib/LICENSE)。单文件版内也保留了第三方许可与署名。
