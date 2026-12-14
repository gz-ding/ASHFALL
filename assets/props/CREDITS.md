# 工业废墟场景道具

本目录四件道具的模型与贴图均来自 [Poly Haven](https://polyhaven.com/)，通过其[官方 API](https://polyhaven.com/our-api) 获取。原始资产按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 发布，详见 [Poly Haven 许可说明](https://polyhaven.com/license)。

| 本地模型 | 原始资产 | 作者 | 三角形数 | 宽 × 高 × 深（米） |
| --- | --- | --- | ---: | --- |
| [混凝土路障](barrier.glb) | [Concrete Road Barrier 02](https://polyhaven.com/a/concrete_road_barrier_02) | Amal Kumar | 23,822 | 1.565 × 1.112 × 0.442 |
| [金属桶](barrel.glb) | [Barrel 03](https://polyhaven.com/a/barrel_03) | Serhii Khromov | 1,473 | 0.634 × 0.930 × 0.639 |
| [旧木箱](crate.glb) | [Wooden Crate 02](https://polyhaven.com/a/wooden_crate_02) | James Ray Cock（建模）、Jurita Burger（平面设计） | 5,176 | 1.166 × 0.464 × 0.529 |
| [碎石堆](rubble.glb) | [Namaqualand Rocks 01](https://polyhaven.com/a/namaqualand_rocks_01) | Greg Zaal（摄影）、Jenelle van Heerden（建模） | 29,079 | 2.600 × 0.750 × 1.400 |

## 本地处理

- 四件道具均采用底部中心原点，Y 轴向上。每个 GLB 包含单个网格、一个材质和三张 1024 × 1024 贴图，分别用于基础颜色、法线以及环境遮蔽与粗糙度和金属度（ARM）。所有资源均内嵌，可离线加载。
- 木箱已合并箱体和盖子，长边沿 X 轴。
- 碎石堆以四块南非石英质岩石的实拍模型为原型，在 Blender 中按石块尺寸分级减面，调整角度和比例，将 160 块石料散布后合并为一件场景道具。
