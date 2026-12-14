window.REFERENCE = [
  {
    "id": "glsl-live",
    "group": "库与 API",
    "title": "GLSL 实时实验室与 mainImage",
    "summary": "从顶部打开 GLSL 实验室，修改 mainImage 后停顿约 350 毫秒即可预览，也可按 F5 立即编译。",
    "sections": [
      {
        "title": "绘制第一个动画",
        "text": "每帧为每个像素调用 mainImage。fragCoord 单位是帧缓冲像素，原点在左下角。输出颜色的四个分量依次为红、绿、蓝和透明度。编辑器会注入 GLSL ES 3.00 版本声明、内置 uniform 和 main 入口。只需写 mainImage 与自定义函数。",
        "code": "void mainImage(out vec4 color, in vec2 fragCoord) {\n    vec2 uv = fragCoord / iResolution.xy;\n    float pulse = 0.5 + 0.5 * sin(iTime * 3.0);\n    color = vec4(uv, pulse, 1.0);\n}"
      },
      {
        "title": "时间、分辨率和交互",
        "text": "iResolution 为 vec3，xy 是预览区的实际像素宽高，z 为 1。iTime 和 iTimeDelta 以秒计，iFrame 为从零起计的整数帧序号，iFrameRate 为绘制帧率。iDate 保存本地年、月、日和午夜以来的秒数。暂停可以定格时间后继续改代码，时间归零可以从头演示。iMouse.xy 为指针坐标。按住左键时 z 为正，zw 的绝对值记录最近按下的位置，w 在按下的第一帧为正。"
      },
      {
        "title": "使用图像通道",
        "text": "左侧的 iChannel0 至 iChannel3 各可绑定一张本地图像。默认各通道为黑色。iChannelResolution[n].xy 是图像的像素尺寸。纹理坐标原点在左下角，超出单位区间时重复采样。重新启动后需重新选择纹理。",
        "code": "void mainImage(out vec4 color, in vec2 p) {\n    vec2 uv = p / iResolution.xy;\n    color = texture(iChannel0, uv + vec2(iTime * 0.08, 0));\n}"
      },
      {
        "title": "演示、保存与错误定位",
        "text": "右上角的独立预览按钮可将画面放到第二块屏幕。编辑会自动保存到本机草稿，编辑器标签栏的下载按钮可以导出 .frag。编译失败时保留上一版可运行的画面，构建与输出区域显示浏览器返回的 GLSL 原始错误。第 0 号源的行号对应编辑区。本模式支持一个 Image 通道。"
      }
    ],
    "sources": []
  },
  {
    "id": "vectors",
    "group": "数学与图形学",
    "title": "向量、法线与坐标系",
    "summary": "用方向、长度和夹角解释镜头朝向与明暗；先让参加运算的量处在同一坐标系。",
    "sections": [
      {
        "title": "比较方向",
        "text": "输入两个非零方向，将它们归一化以后，点积得到夹角余弦。取地面单位法线 n=(0,1,0)，光源方向 l=(3,4,0)，则 n·l̂=0.8。这个无量纲系数可以乘以入射辐照度。",
        "formula": "cos θ = (a · b) / (‖a‖ ‖b‖)"
      },
      {
        "title": "构造垂直方向",
        "text": "叉积给出垂直于两输入边的向量。右手系中，x 轴叉乘 y 轴得到 z 轴。交换输入顺序后法线翻转，光照测试中的明面也可能变成暗面。",
        "code": "glm::vec3 u(1, 0, 0), v(0, 1, 0);\nglm::vec3 face = glm::cross(u, v);  // (0, 0, 1)"
      },
      {
        "title": "为什么亮面跟着相机转",
        "text": "检查法线是否在模型空间而光源方向在世界空间。先将两者变换到同一空间，再归一化。零长度边以及重合三角形顶点会产生零法线，应先检查长度。"
      }
    ],
    "sources": [
      {
        "title": "GAMES101 · 向量与线性代数",
        "url": "https://sites.cs.ucsb.edu/~lingqi/teaching/resources/GAMES101_Lecture_02.pdf"
      }
    ]
  },
  {
    "id": "transforms",
    "group": "数学与图形学",
    "title": "齐次坐标与相机投影",
    "summary": "跟踪一个点经过模型、观察、裁剪、透视除法及视口各阶段的数值。",
    "sections": [
      {
        "title": "点与方向",
        "text": "在四维齐次坐标里，位置的末维通常为 1，方向为 0。将坐标沿 x 平移 3 个世界单位，点 (2,0,0,1) 变成 (5,0,0,1)，方向 (2,0,0,0) 则保持原值。"
      },
      {
        "title": "投影再除以 w",
        "text": "列向量约定下，右边的矩阵先起作用。若一个可见点的裁剪坐标是 (1,0,0,2)，除以 w 后横坐标是 0.5。在宽 640 像素、左端为 0 的视口内，它落在连续窗口坐标 x=480。",
        "formula": "p_clip = P · V · M · p_local\np_ndc = p_clip.xyz / p_clip.w\nx_window = (x_ndc + 1) × width / 2"
      },
      {
        "title": "画面拉伸或消失",
        "text": "投影宽高比应由当前帧缓冲尺寸计算，近、远平面距离都取正值且满足 near < far。w 接近零时避免直接除法；硬件管线先在裁剪空间裁剪图元。"
      }
    ],
    "sources": [
      {
        "title": "LearnOpenGL · Coordinate Systems",
        "url": "https://learnopengl.com/Getting-started/Coordinate-Systems"
      },
      {
        "title": "GAMES101 · 观察变换",
        "url": "https://sites.cs.ucsb.edu/~lingqi/teaching/resources/GAMES101_Lecture_04.pdf"
      }
    ]
  },
  {
    "id": "barycentric",
    "group": "数学与图形学",
    "title": "重心坐标与属性插值",
    "summary": "同一组三角形权重既能判断覆盖，也能混合颜色、法线和纹理坐标。",
    "sections": [
      {
        "title": "用一个采样点核对权重",
        "text": "A=(0,0)、B=(4,0)、C=(0,4) 均以像素为单位。P=(1,1) 的权重为 (0.5,0.25,0.25)。三个顶点分别为红、绿、蓝时，线性颜色为 (0.5,0.25,0.25)。",
        "formula": "P = αA + βB + γC，α + β + γ = 1"
      },
      {
        "title": "投影改变属性的变化速度",
        "text": "屏幕空间重心权重可以直接得到屏幕仿射插值结果。对透视空间中的纹理坐标，需按各顶点裁剪 w 修正。把纹理贴在向远处倾斜的平面上，可以观察到两种插值造成的格子差异。",
        "formula": "u = Σ(λᵢ uᵢ / wᵢ) ÷ Σ(λᵢ / wᵢ)"
      },
      {
        "title": "边缘为什么出现细缝",
        "text": "在同一约定下用像素中心 (x+0.5,y+0.5) 计算覆盖。共享边的两个三角形需要一致的填充规则，例如上边或左边包含、另一侧排除。面积为零时直接跳过。"
      }
    ],
    "sources": [
      {
        "title": "GAMES101 · 三角形离散化",
        "url": "https://sites.cs.ucsb.edu/~lingqi/teaching/resources/GAMES101_Lecture_05.pdf"
      },
      {
        "title": "GAMES101 · 插值",
        "url": "https://sites.cs.ucsb.edu/~lingqi/teaching/resources/GAMES101_Lecture_09.pdf"
      }
    ]
  },
  {
    "id": "depth",
    "group": "数学与图形学",
    "title": "深度缓冲与可见性",
    "summary": "每个采样位置保存当前通过深度测试的片元深度，避免远处物体覆盖近处物体。",
    "sections": [
      {
        "title": "两个片元争一个像素",
        "text": "默认深度范围为 [0,1]，GL_LESS 接受较小的深度。清空值为 1，两个不透明片元深度为 0.65 和 0.30，它们按任意次序提交后，留下的都是深度 0.30 的颜色。"
      },
      {
        "title": "创建一帧的深度状态",
        "text": "绘制三维物体前开启测试，同时清除颜色和深度附件。OpenGL 默认深度写入是开启的。若曾为透明物体关闭写入，下一帧清除前要恢复写掩码。",
        "code": "glEnable(GL_DEPTH_TEST);\nglDepthFunc(GL_LESS);\nglDepthMask(GL_TRUE);\nglClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);"
      },
      {
        "title": "共面闪烁",
        "text": "观察距离与透视深度之间存在非线性关系。过小的 near 会使远处表面的有效深度精度下降。避免几何体精确共面，按场景尺度调整裁剪面。多次绘制时确认当前 FBO 具有深度附件。"
      }
    ],
    "sources": [
      {
        "title": "LearnOpenGL · Depth testing",
        "url": "https://learnopengl.com/Advanced-OpenGL/Depth-testing"
      }
    ]
  },
  {
    "id": "bezier",
    "group": "数学与图形学",
    "title": "贝塞尔曲线与控制多边形",
    "summary": "参数 t 控制端点间的逐层插值，控制点决定切线和弯曲方向。",
    "sections": [
      {
        "title": "从一段插值开始",
        "text": "取 A=(10,20)、B=(30,60)，t=0.25 时，插值点是 (15,30)。两坐标使用同一单位，例如像素。de Casteljau 方法反复对相邻点执行这种操作，直到只剩一个点。",
        "formula": "lerp(A, B, t) = (1−t)A + tB，0 ≤ t ≤ 1"
      },
      {
        "title": "观察端点切线",
        "text": "对四个控制点的三次曲线，起点处的导向由第二个控制点决定。把第二个点沿着与首条控制边垂直的方向移动，然后比较曲线从起点出发的方向。",
        "formula": "B′(0) = 3(P₁ − P₀)，B′(1) = 3(P₃ − P₂)"
      },
      {
        "title": "等参数步长和等弧长",
        "text": "每次将 t 增加相同数值，画出的相邻点距离通常会变化。提高采样段数能减小折线外观；需要匀速运动时，可用累计弦长表近似弧长并反查 t。"
      }
    ],
    "sources": [
      {
        "title": "GAMES101 · 曲线与曲面",
        "url": "https://sites.cs.ucsb.edu/~lingqi/teaching/resources/GAMES101_Lecture_11.pdf"
      }
    ]
  },
  {
    "id": "intersections",
    "group": "数学与图形学",
    "title": "射线参数与球面求交",
    "summary": "从射线方程确定交点的位置、朝向以及它是否在相机前方。",
    "sections": [
      {
        "title": "判断交点与距离",
        "text": "相机 O=(0,0,0)，方向 d=(0,0,−1)。一个半径为 1、球心在 (0,0,−3) 的球被光线依次穿过，参数值是 2 和 4。将 d 的长度改成 2，两个 t 会减半，但交点的位置相同。",
        "formula": "P(t) = O + td，‖P(t) − C‖² = r²"
      },
      {
        "title": "根的筛选",
        "text": "判别式小于零时光线不与球相交。两个实根都应按有效区间测试。相机放在球心时，靠近负方向的根不在射线正半轴，离开球面的根仍然有效。方向没有归一化时，二次项系数是 d·d。"
      },
      {
        "title": "避免重复命中自身",
        "text": "次级射线从表面产生，浮点舍入可能让同一表面再次被命中。可设置合适的正下界 t_min 并结合场景尺度检查。若总是拣极小的根，典型现象是表面出现细小黑点。"
      }
    ],
    "sources": [
      {
        "title": "Ray Tracing in One Weekend · Spheres",
        "url": "https://raytracing.github.io/books/RayTracingInOneWeekend.html#addingasphere"
      }
    ]
  },
  {
    "id": "bvh",
    "group": "数学与图形学",
    "title": "包围盒与 BVH 遍历",
    "summary": "先用廉价的边界测试排除整组物体，再为剩余候选计算精确交点。",
    "sections": [
      {
        "title": "把盒子投到射线参数上",
        "text": "某盒子在 x 方向占 [2,4]，射线原点的 x=0，方向分量 dₓ=2，则 x 平板允许的 t 区间是 [1,2]。三维测试还需与其他两个轴以及当前射线区间求交。方向为零时单独检查原点是否落在该平板内。",
        "formula": "t_enter = max(各轴入口, t_min)\nt_exit = min(各轴出口, t_max)"
      },
      {
        "title": "由节点筛选候选",
        "text": "父节点的包围盒覆盖下方全部图元。若射线错过父节点，可省去所有子节点测试。最近交点查询中，一个较近物体命中后可收紧 t_max；遮挡查询只要找到任意有效遮挡物就能返回。"
      },
      {
        "title": "验证加速不改变图像",
        "text": "固定影像和采样，记录暴力搜索与 BVH 的最近命中 t，并统计图元测试次数。若时间变快但轮廓缺失，应优先检查节点是否真正包住图元和方向为负时是否交换了入口与出口。"
      }
    ],
    "sources": [
      {
        "title": "PBRT · Bounding Volume Hierarchies",
        "url": "https://pbr-book.org/4ed/Primitives_and_Intersection_Acceleration/Bounding_Volume_Hierarchies"
      }
    ]
  },
  {
    "id": "brdf",
    "group": "数学与图形学",
    "title": "BRDF 与漫反射",
    "summary": "BRDF 描述单位入射辐照度在某个出射方向产生的反射辐亮度。",
    "sections": [
      {
        "title": "给一块白板算亮度",
        "text": "对理想朗伯表面，反照率 ρ=0.6 时，BRDF 为约 0.191 sr⁻¹。若入射半球已积分得到辐照度 E=10 W/m²，均匀表面出射辐亮度约为 1.91 W/(m²·sr)。",
        "formula": "fᵣ = ρ/π\nLₒ = (ρ/π) E"
      },
      {
        "title": "点积在算什么",
        "text": "方向单位化后，max(0,n·l) 是照射面积的投影因子。相同的平行光斜射时散布在更大的表面积上，正对光源时最亮。镜面反射还依赖观察方向，保持相机不动时可先只改变灯的位置观察。"
      },
      {
        "title": "线性光与显示",
        "text": "应在线性颜色空间累加光照和取样结果，最后才做显示编码。把已做伽马编码的样本直接平均会改变能量关系。局部光照中的环境项是简化模型，路径追踪会用实际路径估计间接照明。"
      }
    ],
    "sources": [
      {
        "title": "PBRT · Diffuse Reflection",
        "url": "https://pbr-book.org/4ed/Reflection_Models/Diffuse_Reflection"
      },
      {
        "title": "GAMES101 · 辐射度量学",
        "url": "https://sites.cs.ucsb.edu/~lingqi/teaching/resources/GAMES101_Lecture_15.pdf"
      }
    ]
  },
  {
    "id": "sampling",
    "group": "数学与图形学",
    "title": "蒙特卡洛估计与像素采样",
    "summary": "随机采样用有限次评估估算积分；采样分布和权重共同决定结果。",
    "sections": [
      {
        "title": "一个能手算的积分",
        "text": "在 [0,1] 上均匀抽三个位置 0.1、0.4、0.9，对 f(x)=x² 取均值可得约 0.327，精确积分是 1/3。换一组样本会得到不同数值，样本较少时这种波动在画面上表现为噪点。",
        "formula": "I ≈ (1/N) Σ f(xᵢ)/p(xᵢ)"
      },
      {
        "title": "像素内抽样",
        "text": "像素覆盖一个有面积的方块。取像素中心是一点近似，多个亚像素位置穿过细小几何边缘时，会得到不同的命中结果。每个样本先评估线性颜色，同一像素的样本结果再平均。"
      },
      {
        "title": "余弦半球与误差",
        "text": "余弦加权分布的方向密度为 cos θ/π，单位是 sr⁻¹。在朗伯 BRDF 下，估计器中的余弦和 π 可以相消。更换采样器时，应同时更换其概率密度；独立同分布且方差有限时，样本数增为四倍，标准误差约减半。"
      }
    ],
    "sources": [
      {
        "title": "GAMES101 · 蒙特卡洛与路径追踪",
        "url": "https://sites.cs.ucsb.edu/~lingqi/teaching/resources/GAMES101_Lecture_16.pdf"
      },
      {
        "title": "Ray Tracing in One Weekend · Antialiasing",
        "url": "https://raytracing.github.io/books/RayTracingInOneWeekend.html#antialiasing"
      }
    ]
  },
  {
    "id": "dielectric",
    "group": "数学与图形学",
    "title": "斯涅尔定律与全内反射",
    "summary": "玻璃表面既可能反射也可能透射，折射方向由两侧介质和入射角共同决定。",
    "sections": [
      {
        "title": "空气进入玻璃",
        "text": "由空气 n₁=1 以相对法线 30° 的角度入射到 n₂=1.5 的玻璃中，sin θ₂=1/3，折射角约 19.5°。角度以介质交界面法线为基准；sin 函数的程序输入要按 API 要求换成弧度。",
        "formula": "n₁ sin θ₁ = n₂ sin θ₂"
      },
      {
        "title": "离开玻璃",
        "text": "从 n₁=1.5 回到 n₂=1 时，临界角约为 41.8°。若入射角为 50°，折射正弦会大于 1，只有全内反射。相交记录应标明光线命中正面还是背面，以便选择正确的折射率比。"
      },
      {
        "title": "为什么正对玻璃仍有倒影",
        "text": "垂直入射的理想介质界面依然有反射。Schlick 近似的起始反射率在空气和 n=1.5 玻璃的交界处约为 4%，掠射时更亮。可以分别关照正面与轮廓来核对实现。",
        "formula": "R₀ = ((n₁ − n₂)/(n₁ + n₂))²"
      }
    ],
    "sources": [
      {
        "title": "Ray Tracing in One Weekend · Dielectrics",
        "url": "https://raytracing.github.io/books/RayTracingInOneWeekend.html#dielectrics"
      },
      {
        "title": "PBRT · Specular Reflection and Transmission",
        "url": "https://pbr-book.org/4ed/Reflection_Models/Specular_Reflection_and_Transmission"
      }
    ]
  },
  {
    "id": "lens",
    "group": "数学与图形学",
    "title": "针孔相机与薄透镜景深",
    "summary": "把光线原点分布在光圈圆盘上，并让同一像素的光线穿过共同的对焦点。",
    "sections": [
      {
        "title": "从像素到光线",
        "text": "针孔相机的所有射线共享相机位置。给定相机方向、竖直视场角、宽高比后，先在相机前方选一个成像平面，再从眼点连向该平面上的采样点。视场角增大时，相同距离的物体显得更小。"
      },
      {
        "title": "计算焦平面大小",
        "text": "当垂直视场角为 60°、焦平面与镜头中心沿光轴相距 2 个世界单位时，焦平面全高约为 2.31。薄透镜模拟中，保持这个点不变、只移动光圈上的射线原点。",
        "formula": "焦平面高度 = 2 × focusDistance × tan(verticalFov / 2)"
      },
      {
        "title": "区分光圈与焦距设置",
        "text": "光圈半径控制模糊程度，focusDistance 选择清晰平面。将半径设为 0 能得到针孔结果。若对焦平面本身也呈明显散焦，请确认每条偏移射线都重新瞄准同一个焦平面点。"
      }
    ],
    "sources": [
      {
        "title": "Ray Tracing in One Weekend · Defocus Blur",
        "url": "https://raytracing.github.io/books/RayTracingInOneWeekend.html#defocusblur"
      },
      {
        "title": "PBRT · Projective Camera Models",
        "url": "https://pbr-book.org/4ed/Cameras_and_Film/Projective_Camera_Models"
      }
    ]
  },
  {
    "id": "springs",
    "group": "数学与图形学",
    "title": "弹簧力与半隐式欧拉积分",
    "summary": "用力更新速度，再用更新后的速度推进位置；比较不同时间步下同一系统的运动。",
    "sections": [
      {
        "title": "单位与恢复力",
        "text": "自然长度 0.5 m 的弹簧被拉到 0.6 m，若刚度 k=30 N/m，恢复力的大小为 3 N。两端的恢复力方向相反。长度接近零时应保护方向归一化操作。",
        "formula": "|F| = k |长度 − 自然长度|，a = F / m"
      },
      {
        "title": "走过一个时间步",
        "text": "一个 1 kg 的质点初速度为零，在恒定向下的 10 N 力下，步长 h=0.01 s。半隐式欧拉先将速度更新到向下 0.1 m/s，再将位置向下移动 0.001 m。每帧可执行多个固定子步。",
        "formula": "vₙ₊₁ = vₙ + h aₙ\nxₙ₊₁ = xₙ + h vₙ₊₁"
      },
      {
        "title": "刚度越大越要检查步长",
        "text": "提高刚度会缩短系统的振荡周期，旧步长可能导致数值能量增长。固定总模拟时长，把步长减半并把步数加倍再比较；阻尼系数的改变也会影响振幅，最好一次只调整一个量。"
      }
    ],
    "sources": [
      {
        "title": "GAMES101 · 动画与模拟",
        "url": "https://sites.cs.ucsb.edu/~lingqi/teaching/resources/GAMES101_Lecture_21.pdf"
      },
      {
        "title": "GAMES101 · 微分方程",
        "url": "https://sites.cs.ucsb.edu/~lingqi/teaching/resources/GAMES101_Lecture_22.pdf"
      }
    ]
  },
  {
    "id": "gl-pipeline",
    "group": "数学与图形学",
    "title": "可编程图形管线",
    "summary": "从顶点数据经过着色与光栅化，追踪一个三角形如何写成帧缓冲中的像素。",
    "sections": [
      {
        "title": "把数据送给顶点着色器",
        "text": "一次三角形绘制至少给出三个顶点位置。顶点着色器输出裁剪空间齐次位置 gl_Position。裁剪、透视除法和视口变换确定它在窗口上的位置，再由光栅化生成片元。"
      },
      {
        "title": "顶点之间发生了什么",
        "text": "顶点着色器的输出可以交给片元着色器作为输入。GLSL 默认对适用的浮点输入做透视正确的平滑插值。平面内三个同色顶点应得到均匀色块，是检查数据布局的简单输入。"
      },
      {
        "title": "绘制调用的计数",
        "text": "glDrawArrays 的最后一个参数是顶点数量。一个有 3 个顶点、每顶点 6 个 float 的数组占 72 字节，正确的三角形顶点计数是 3。若空屏，检查顶点位置是否进入裁剪体、VAO 是否有效以及着色器状态。",
        "code": "// 已绑定 VAO 和已链接的着色程序\nglDrawArrays(GL_TRIANGLES, 0, 3);"
      }
    ],
    "sources": [
      {
        "title": "LearnOpenGL · Hello Triangle",
        "url": "https://learnopengl.com/Getting-started/Hello-Triangle"
      }
    ]
  },
  {
    "id": "framebuffers",
    "group": "数学与图形学",
    "title": "帧缓冲附件与离屏后处理",
    "summary": "将一遍绘制的颜色写入纹理，再以另一遍绘制采样该纹理并输出到视图。",
    "sections": [
      {
        "title": "两次绘制的目的地",
        "text": "第一遍绑定自建 FBO，颜色附件接一张二维纹理，需要遮挡时再接深度附件。第二遍绑定默认帧缓冲，用覆盖视口的几何体读取前一遍颜色。切换目标时应确保视口像素尺寸匹配。"
      },
      {
        "title": "确认附件完整",
        "text": "在目标 FBO 绑定后查询完整状态。若图像尺寸为 256×128，邻接像素的 UV 偏移分别是 1/256 和 1/128。更改附件分辨率后，边缘检测等滤镜也需重算偏移。",
        "code": "GLenum status = glCheckFramebufferStatus(GL_FRAMEBUFFER);\nbool ready = (status == GL_FRAMEBUFFER_COMPLETE);"
      },
      {
        "title": "读回图像的行顺序",
        "text": "OpenGL 默认读出从左下方开始的一行，Canvas 像素原点在左上方。浏览器版绘制回调完成后，预览会翻转行并显示。后处理的最终结果必须先绘制到默认帧缓冲，读取反馈时避开仍在写入的同一张纹理。"
      }
    ],
    "sources": [
      {
        "title": "LearnOpenGL · Framebuffers",
        "url": "https://learnopengl.com/Advanced-OpenGL/Framebuffers"
      }
    ]
  },
  {
    "id": "eigen",
    "group": "库与 API",
    "title": "Eigen · 向量与旋转",
    "summary": "用 Eigen 3.4 的定长列向量和几何类型表达旋转，并用小输入核对输出。",
    "sections": [
      {
        "title": "向量与长度",
        "text": "包含 Eigen/Core 后即可构造固定维度的向量。Vector2f 的 f 表示 float。norm() 返回与输入坐标相同单位的长度，squaredNorm() 返回长度平方，适合做阈值比较。",
        "code": "#include <Eigen/Core>\nEigen::Vector2f edge(6.f, 8.f);\nfloat length = edge.norm();  // 10\nfloat areaUnit = edge.squaredNorm();  // 100"
      },
      {
        "title": "绕单位轴旋转",
        "text": "AngleAxisf 需要以弧度给出转角，并传入已归一化的轴。以下将 x 单位向量绕 z 轴旋转四分之一圈，浮点结果应接近 (0,1,0)。",
        "code": "#include <Eigen/Geometry>\nEigen::AngleAxisf turn(1.5707963f, Eigen::Vector3f::UnitZ());\nEigen::Vector3f p = turn * Eigen::Vector3f::UnitX();"
      },
      {
        "title": "表达式与逐项运算",
        "text": "矩阵乘法使用 operator*，两个向量的对应分量乘积可以使用 cwiseProduct。保存跨语句的计算结果时，可声明具体的向量或矩阵类型来触发求值；auto 有时保留引用底层对象的延迟表达式。"
      }
    ],
    "sources": [
      {
        "title": "Eigen 官方 · 空间变换",
        "url": "https://libeigen.gitlab.io/eigen/docs-3.4/group__TutorialGeometry.html"
      },
      {
        "title": "Eigen 官方 · 矩阵算术",
        "url": "https://libeigen.gitlab.io/eigen/docs-3.4/group__TutorialMatrixArithmetic.html"
      }
    ]
  },
  {
    "id": "glm",
    "group": "库与 API",
    "title": "GLM · 图形向量与矩阵",
    "summary": "GLM 的类型和函数接近 GLSL，可让 CPU 设置的相机参数与 GPU 使用的变换对应起来。",
    "sections": [
      {
        "title": "构造与角度",
        "text": "glm::mat4(1.0f) 生成单位矩阵。glm::rotate 使用弧度；从角度输入时先调用 glm::radians。把位置取成 vec4(...,1.0f)，平移矩阵会移动位置。",
        "code": "#include <glm/glm.hpp>\n#include <glm/gtc/matrix_transform.hpp>\nglm::mat4 m = glm::translate(glm::mat4(1.f), glm::vec3(2, 0, 0));\nglm::vec4 q = m * glm::vec4(1, 3, 0, 1);  // (3, 3, 0, 1)"
      },
      {
        "title": "从 CPU 传给 uniform",
        "text": "glm::value_ptr(m) 返回矩阵标量的地址，声明位于 glm/gtc/type_ptr.hpp。标准 GLM 列主序矩阵上传时，glUniformMatrix4fv 的转置参数取 GL_FALSE，数量取 1。先激活对应程序，再写入属于该程序的 uniform 位置。"
      },
      {
        "title": "向量乘法与坐标下标",
        "text": "glm::vec3 与 glm::vec3 相乘得到逐分量乘积。计算照明余弦时显式使用 glm::dot，构造切线基时使用 glm::cross。矩阵的 m[col][row] 首下标索引列，调试变换时可用一个已知的点验证。"
      }
    ],
    "sources": [
      {
        "title": "GLM 官方 · 1.0.1 手册",
        "url": "https://github.com/g-truc/glm/blob/1.0.1/manual.md"
      },
      {
        "title": "LearnOpenGL · Transformations",
        "url": "https://learnopengl.com/Getting-started/Transformations"
      }
    ]
  },
  {
    "id": "canvas",
    "group": "库与 API",
    "title": "Canvas · 像素、线段与输出",
    "summary": "使用 lab::Canvas 创建 CPU 画布。调用 save() 将像素发送到预览区。",
    "sections": [
      {
        "title": "画布与坐标",
        "text": "包含 lab.hpp 后，lab::Canvas(w,h) 创建一个宽 w、高 h 的 RGB 画布。默认 640×480 像素，左上角为 (0,0)，x 向右、y 向下。对于 32×16 的图像，右下角可写像素的坐标是 (31,15)。"
      },
      {
        "title": "画一个标记",
        "text": "pixel 写单个像素，dot 绘制实心圆，line 用两个像素位置画线，其可选末参数为笔刷半径。颜色使用 0 到 1 的 RGB 浮点分量，写像素时会截到区间并量化为每通道 8 位。",
        "code": "#include \"lab.hpp\"\n// 下面代码放在 main() 中\nlab::Canvas image(32, 16);\nimage.dot({8.f, 8.f}, 3.f, lab::coral);\nimage.pixel(31, 15, lab::mint);\nreturn image.save();"
      },
      {
        "title": "预览没有更新",
        "text": "浏览器中 save() 将 RGB 像素发往预览区，成功返回 0。需要 PNG 时可点击预览区的下载按钮。pixel 会忽略越界坐标。"
      }
    ],
    "sources": []
  },
  {
    "id": "stb",
    "group": "库与 API",
    "title": "stb · 解码纹理与写 PNG",
    "summary": "以下介绍桌面端 API。网页实验使用 Canvas 和 WebGL 2，未集成此原生库。",
    "sections": [
      {
        "title": "建立解码实现",
        "text": "在一个编译单元中，先定义 STB_IMAGE_IMPLEMENTATION，再包含 stb_image.h。stbi_load 的末参数若为 4，返回的每像素数据固定占四字节，channelsInFile 报告源文件的通道数。返回空指针时可调用 stbi_failure_reason()。",
        "code": "#define STB_IMAGE_IMPLEMENTATION\n#include \"stb_image.h\"\n// 假设 path 指向可读的图像文件\nint w = 0, h = 0, channelsInFile = 0;\nunsigned char* rgba = stbi_load(path, &w, &h, &channelsInFile, 4);\n// 使用 rgba 前先检查指针，使用完成后释放\nstbi_image_free(rgba);"
      },
      {
        "title": "行跨度怎么算",
        "text": "一张宽 3 像素的 RGB8 图像，每像素 3 字节。紧密排列时一行占 9 字节，写入 PNG 的 stride_in_bytes 应填 9。Canvas 已链接 stb_image_write 的实现；使用现成的写入函数时直接包含声明头即可。"
      },
      {
        "title": "上下颠倒或读不到资源",
        "text": "先检查 UV 原点和图像行顺序，再选择翻转 y 坐标或解码时翻转图像。实验的运行目录是临时目录，读取课程素材时应使用已知可访问的资源路径；读取失败后不能继续上传空指针作为已加载纹理。"
      }
    ],
    "sources": [
      {
        "title": "stb 官方 · 图像读取说明",
        "url": "https://github.com/nothings/stb/blob/master/stb_image.h"
      },
      {
        "title": "stb 官方 · 图像写入说明",
        "url": "https://github.com/nothings/stb/blob/master/stb_image_write.h"
      }
    ]
  },
  {
    "id": "glfw",
    "group": "库与 API",
    "title": "GLFW · 窗口与上下文",
    "summary": "以下介绍桌面端 API。网页实验使用 Canvas 和 WebGL 2，未集成此原生库。",
    "sections": [
      {
        "title": "在现有上下文中查询尺寸",
        "text": "原生 GLFW 程序应使用当前上下文，并查询帧缓冲的实际尺寸。浏览器版 gl_lab::run 接收 WebGL 2 上下文，使用 640 × 400 的离屏画布。",
        "code": "// 在 gl_lab::run 的绘制回调中执行\nGLFWwindow* current = glfwGetCurrentContext();\nint w = 0, h = 0;\nglfwGetFramebufferSize(current, &w, &h);\nglViewport(0, 0, w, h);"
      },
      {
        "title": "创建顺序",
        "text": "独立程序通常先 glfwInit，再设置版本和 core profile 提示，创建窗口，调用 glfwMakeContextCurrent，最后加载 OpenGL 函数。"
      },
      {
        "title": "窗口创建失败",
        "text": "用 glfwSetErrorCallback 记录数值错误码和驱动原文。若错误提示请求版本不可用，核对实际驱动版本、当前会话和请求的配置；普通的 C++ 编译成功只说明应用已生成可执行文件。"
      }
    ],
    "sources": [
      {
        "title": "GLFW 3.4 · Context guide",
        "url": "https://www.glfw.org/docs/3.4/context_guide.html"
      },
      {
        "title": "GLFW 3.4 · Window guide",
        "url": "https://www.glfw.org/docs/3.4/window_guide.html"
      }
    ]
  },
  {
    "id": "glad",
    "group": "库与 API",
    "title": "GLAD · 加载 OpenGL 入口",
    "summary": "GLAD 在上下文建立以后解析驱动提供的函数地址，加载结果还可以用来核对可用版本。",
    "sections": [
      {
        "title": "配合 GLFW 使用",
        "text": "课程包提供 glad/glad.h 和已编译的 GLAD 库，接口采用 gladLoadGLLoader。先让 GLFW 上下文在当前线程生效，再传入 glfwGetProcAddress。gl_lab::Context 已完成这一步；只有自行管理上下文时才需要再实现加载过程。",
        "code": "#include <glad/glad.h>\n#define GLFW_INCLUDE_NONE\n#include <GLFW/glfw3.h>\n// 已成功创建并绑定 window\nint ready = gladLoadGLLoader((GLADloadproc)glfwGetProcAddress);"
      },
      {
        "title": "核对实际驱动",
        "text": "ready 为 0 表示加载失败。加载成功后，GLAD_GL_VERSION_3_3 可用于检查所需功能级别，glGetString(GL_VERSION) 和 glGetString(GL_RENDERER) 提供版本文本及渲染设备名称。"
      },
      {
        "title": "头文件和链接问题",
        "text": "如果已包含系统 gl.h，又包含本包的 glad.h，可能出现重声明。将 glad.h 放在 GLFW 之前，或用 GLFW_INCLUDE_NONE 禁止 GLFW 引入系统 GL 头。出现 undefined reference 时检查是否确实链接到了随包的 GLAD 实现。"
      }
    ],
    "sources": [
      {
        "title": "LearnOpenGL · 创建窗口与 GLAD",
        "url": "https://learnopengl.com/Getting-started/Creating-a-window"
      }
    ]
  },
  {
    "id": "gl-attributes",
    "group": "库与 API",
    "title": "OpenGL · VAO、VBO 与顶点属性",
    "summary": "VBO 保存原始字节，VAO 记录如何从缓冲区解释顶点属性。",
    "sections": [
      {
        "title": "从交错数组取数据",
        "text": "每顶点按 x,y,z,r,g,b 放置六个 float。假定 float 占 4 字节，步长为 24 字节，位置偏移 0，颜色偏移 12 字节。顶点着色器的 layout(location=1) in vec3 color 应与颜色属性的索引和类型匹配。"
      },
      {
        "title": "定义一个颜色属性",
        "text": "在绑定目标 VAO 和正确的 GL_ARRAY_BUFFER 后调用 glVertexAttribPointer。下例按每顶点三个浮点分量读取颜色，不作整数归一化。设置格式后还要启用该属性。",
        "code": "glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE,\n                      6 * sizeof(float), (void*)(3 * sizeof(float)));\nglEnableVertexAttribArray(1);"
      },
      {
        "title": "调试错位的顶点",
        "text": "若第一个顶点正确而后续顶点混乱，请按字节计算步长，而不是填写分量个数。glBufferData 接收的长度也是字节数，给函数传入指针后 sizeof(pointer) 只会得到指针自身大小。"
      }
    ],
    "sources": [
      {
        "title": "LearnOpenGL · Hello Triangle",
        "url": "https://learnopengl.com/Getting-started/Hello-Triangle"
      }
    ]
  },
  {
    "id": "gl-textures",
    "group": "库与 API",
    "title": "OpenGL · 纹理采样与上传",
    "summary": "从像素数据创建纹理，选定取样方式，再让着色器的 sampler 指向正确的纹理单元。",
    "sections": [
      {
        "title": "纹理单元的编号",
        "text": "GL_TEXTURE0 表示激活第 0 个纹理单元。sampler2D uniform 接收整数 0。绑定纹理对象和设置单元编号分两步完成；着色程序必须已经激活。",
        "code": "glActiveTexture(GL_TEXTURE0);\nglBindTexture(GL_TEXTURE_2D, texture);\nglUniform1i(glGetUniformLocation(program, \"albedo\"), 0);"
      },
      {
        "title": "像素格式与过滤",
        "text": "输入宽、高的单位是像素。RGB8 紧密数据若每行字节数不是 4 的倍数，上传前设 glPixelStorei(GL_UNPACK_ALIGNMENT,1)。GL_NEAREST 能清楚观察单个纹素；GL_LINEAR 会混合相邻纹素。"
      },
      {
        "title": "采样结果全黑",
        "text": "若只定义基础层图像，请选择不依赖 mipmap 的缩小过滤器，或在上传后生成 mipmap。核对 sampler 的单元、纹理目标及图像是否已上传。UV 超出 [0,1] 时，重复或钳制效果由环绕模式控制。"
      }
    ],
    "sources": [
      {
        "title": "LearnOpenGL · Textures",
        "url": "https://learnopengl.com/Getting-started/Textures"
      }
    ]
  },
  {
    "id": "gl-shaders",
    "group": "库与 API",
    "title": "OpenGL · GLSL 编译与程序链接",
    "summary": "顶点、片元阶段分别编译，随后链接为程序。两个阶段具有独立的错误状态和信息日志。",
    "sections": [
      {
        "title": "区分两种编译器",
        "text": "C++ 源码里的原始字符串直到程序运行时才交给显卡驱动。若原始字符串定界符本身无效，Clang 会在 IDE 构建阶段报错。如果字符串合法但 GLSL 表达式类型错误，则会看到驱动在运行阶段返回的日志。"
      },
      {
        "title": "定位状态",
        "text": "shader 是单阶段句柄，program 是链接后的程序句柄。用 glGetShaderiv 查询编译状态，用 glGetProgramiv 查询链接状态；失败时分别读取 glGetShaderInfoLog 或 glGetProgramInfoLog。随包 gl_lab::program 已把失败阶段的信息传给构建与输出面板。",
        "code": "GLint compiled = GL_FALSE;\nglGetShaderiv(shader, GL_COMPILE_STATUS, &compiled);\nGLint linked = GL_FALSE;\nglGetProgramiv(program, GL_LINK_STATUS, &linked);"
      },
      {
        "title": "校对跨阶段接口",
        "text": "例如顶点阶段输出 vec3 tint，片元阶段应以相容类型接收同名变量。GLSL 日志中的行号通常从着色器字符串开头计数，与外层 C++ 文件行号不同。原始字符串开头的空行也参与计数。"
      }
    ],
    "sources": [
      {
        "title": "LearnOpenGL · Shaders",
        "url": "https://learnopengl.com/Getting-started/Shaders"
      }
    ]
  },
  {
    "id": "diagnostics",
    "group": "库与 API",
    "title": "诊断 · 读懂构建与运行输出",
    "summary": "按构建、链接、运行的顺序找到第一个失败阶段，再阅读该阶段输出的原始诊断。",
    "sections": [
      {
        "title": "读出文件、行与列",
        "text": "Clang 会指出第 2 行第 12 列的 missing 没有声明。点击包含文件名、行号和列号的诊断可跳转。",
        "code": "int main() {\n    return missing;\n}\n\n// main.cpp:2:12: error: use of undeclared identifier 'missing'"
      },
      {
        "title": "链接失败与运行失败",
        "text": "若函数有声明、调用也通过类型检查，但链接阶段找不到其定义，通常能在链接器输出中看到 undefined symbol。检查实现是否存在及签名是否相同。若输出已进入程序运行阶段，应优先检查程序自己的标准错误、异常信息和退出码。"
      },
      {
        "title": "缩小到一个改动",
        "text": "先看第一条 error 以及紧随其后的 note 和源码定位。同一个语法错误可能引发多条后续诊断。修正最早的一处再构建，比较诊断列表是否缩短。着色器编译另由 OpenGL 驱动完成，可按日志中的阶段和着色器行号定位。"
      }
    ],
    "sources": [
      {
        "title": "GCC 13.1 · Diagnostic Message Formatting Options",
        "url": "https://gcc.gnu.org/onlinedocs/gcc-13.1.0/gcc/Diagnostic-Message-Formatting-Options.html"
      },
      {
        "title": "LearnOpenGL · Shaders",
        "url": "https://learnopengl.com/Getting-started/Shaders"
      }
    ]
  },
  {
    "id": "opencv",
    "group": "库与 API",
    "title": "OpenCV · 帧缓冲、图像与窗口",
    "summary": "网页使用与作业相关的 OpenCV 兼容接口。imwrite、imshow 输出到预览区。作业 4 收集点击坐标后重绘，waitKey 不阻塞浏览器。",
    "sections": [
      {
        "title": "从帧缓冲到图像",
        "text": "Rasterizer 每像素有三个浮点数。外部数据构造的 cv::Mat 借用帧缓冲内存，需要保持该内存有效。输出 PNG 前可转换为 8 位。",
        "code": "cv::Mat image(700, 700, CV_32FC3, r.frame_buffer().data());\nimage.convertTo(image, CV_8UC3, 1.0);\ncv::imwrite(\"result.png\", image);"
      },
      {
        "title": "交互与控制点",
        "text": "cv::imshow 展示 Mat。cv::waitKey 处理窗口事件并返回按键。作业 4 用 namedWindow、setMouseCallback 和 EVENT_LBUTTONDOWN 收集 cv::Point2f 控制点。Mat::at 的行、列依次对应 y、x。"
      },
      {
        "title": "纹理与通道",
        "text": "cv::imread 读取纹理，常规三通道图像使用 BGR。着色计算常使用 RGB。检查 cv::cvtColor 的调用位置、量化范围和纹理边界。"
      }
    ],
    "sources": [
      {
        "title": "OpenCV HighGUI",
        "url": "https://docs.opencv.org/4.x/d7/dfc/group__highgui.html"
      },
      {
        "title": "OpenCV 图像编解码",
        "url": "https://docs.opencv.org/4.x/d4/da8/group__imgcodecs.html"
      }
    ]
  },
  {
    "id": "cmake",
    "group": "库与 API",
    "title": "CMake · 构建作业程序",
    "summary": "原题桌面工程用 CMake 配置编译和链接。浏览器版按 F5 后由 Clang 编译全部 C++ 源文件，再用 LLD 链接成 WebAssembly。",
    "sections": [
      {
        "title": "构建目标",
        "text": "add_executable 中列出的实现文件分别编译，共同链接成可执行程序。新增 .cpp 时将它加入目标。CMakeLists.txt 可以在文件树中编辑。",
        "code": "add_executable(Rasterizer main.cpp rasterizer.cpp Triangle.cpp)\ntarget_link_libraries(Rasterizer ${OpenCV_LIBRARIES})"
      },
      {
        "title": "保存和运行",
        "text": "F5 先保存再编译。重复运行时可复用上一次未改动的目标文件。图像可在预览区下载。"
      }
    ],
    "sources": [
      {
        "title": "CMake 命令行手册",
        "url": "https://cmake.org/cmake/help/v3.31/manual/cmake.1.html"
      }
    ]
  }
];
