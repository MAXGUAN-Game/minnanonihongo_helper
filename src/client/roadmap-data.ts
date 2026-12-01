export type TextPart = string | { label: string; href: string };

export type RoadmapItem = {
  id: string;
  title: string;
  resources?: TextPart[];
  focus: string;
};

export type RoadmapModule = {
  id: string;
  title: string;
  tag: string;
  tone: 'p0' | 'p1' | 'p2' | 'all' | 'neutral';
  allocation?: string;
  goal: string;
  items: RoadmapItem[];
  practice?: { title: string; body: string };
  acceptance?: { title: string; body: string };
  footnote?: string;
};

export type RoadmapTrack = {
  id: 'work' | 'offwork';
  title: string;
  subtitle: string;
  allocation?: { label: string; percent: number; token: string }[];
  allocationNote?: string;
  modules: RoadmapModule[];
  footnote?: string;
};

export type ChecklistItem = {
  id: string;
  prefix: string;
  text: string;
};

export const ROADMAP_PAGE_TITLE = '渡过烈火的贤人';

export const WORK_TRACK: RoadmapTrack = {
  id: 'work',
  title: '工作内',
  subtitle: '专业技术能力',
  allocation: [
    { label: 'C# 45%', percent: 45, token: 'var(--rm-bar-csharp)' },
    { label: '三维美术 45%', percent: 45, token: 'var(--rm-bar-art)' },
    { label: '图形学 10%', percent: 10, token: 'var(--rm-bar-gfx)' },
  ],
  allocationNote: '比例以可用于系统学习的工作时间为基数；当前阶段 GPU 与 Unity 源码暂不独立开线。',
  modules: [
    {
      id: 'group-csharp',
      title: 'C# 与软件工程',
      tag: 'P0',
      tone: 'p0',
      allocation: '45%',
      goal: '从能让 AI 实现功能，提升到能独立 Review、定义技术约束、设计验收标准。',
      items: [
        {
          id: 'mod-csharp-1',
          title: '1. C# 语言进阶',
          resources: [
            { label: 'Code Monkey C# Intermediate', href: 'https://www.youtube.com/watch?v=I6kx-_KXNz4' },
            ' / Advanced',
          ],
          focus: '泛型、接口、委托、事件、LINQ、异常、值类型与引用类型。',
        },
        {
          id: 'mod-csharp-2',
          title: '2. 数据结构与算法',
          resources: [
            'C# 集合章节；',
            { label: 'Microsoft .NET Collections', href: 'https://learn.microsoft.com/en-us/dotnet/standard/collections/' },
          ],
          focus: 'List、Dictionary、HashSet、时间与空间复杂度。',
        },
        {
          id: 'mod-csharp-3',
          title: '3. 架构与设计模式',
          resources: [
            { label: 'Unity Design Patterns & SOLID', href: 'https://unity.com/resources/design-patterns-solid-ebook' },
          ],
          focus: '模块职责、依赖关系、Factory、Pool、Observer、State、Strategy。',
        },
        {
          id: 'mod-csharp-4',
          title: '4. Unity 工程原理',
          resources: [
            { label: 'Unity GC 最佳实践', href: 'https://docs.unity3d.com/cn/2022.3/Manual/performance-garbage-collection-best-practices.html' },
            '；',
            { label: 'Microsoft 异步编程', href: 'https://learn.microsoft.com/en-us/dotnet/csharp/programming-guide/concepts/async/' },
          ],
          focus: '内存分配、GC、生命周期、多线程、异步与资源释放。',
        },
        {
          id: 'mod-csharp-5',
          title: '5. 测试与调试',
          resources: [
            { label: 'Unity Test Framework', href: 'https://docs.unity3d.com/Packages/com.unity.test-framework@1.1/manual/index.html' },
            '、Debugger、Profiler',
          ],
          focus: '单元测试、边界测试、断点调试、性能验证。',
        },
        {
          id: 'mod-csharp-6',
          title: '6. Code Review',
          resources: [
            { label: 'Google Code Review 指南', href: 'https://google.github.io/eng-practices/review/reviewer/looking-for.html' },
            '；Codex 专项练习',
          ],
          focus: '逻辑、性能、架构、维护性与风险审查。',
        },
      ],
      practice: {
        title: '实践方式（从第一阶段开始）',
        body: '每次先学习一个知识点，再让 Codex 生成一段 20–80 行的 Unity C# Review 练习。独立分析后再看答案，通过测试或 Profiler 验证，并记录薄弱点。真实项目代码仅使用公司允许的 AI 环境。',
      },
      acceptance: {
        title: '阶段验收',
        body: '不仅能解释代码的执行逻辑，还能发现问题、说明影响、提出修复方案、验证修改结果。',
      },
    },
    {
      id: 'group-art',
      title: '三维美术全流程',
      tag: 'P0',
      tone: 'p0',
      allocation: '45%',
      goal: '各环节达到初级实操水平，能理解外包制作方法、质量问题及引擎落地要求。不要求达到资深美术师的制作水平。',
      items: [
        {
          id: 'mod-art-1',
          title: '1. 建模与雕刻',
          resources: [
            { label: 'Blender Fundamentals 4.5 LTS', href: 'https://studio.blender.org/training/blender-fundamentals-45-lts/' },
          ],
          focus: '制作简单角色或道具，理解高低模制作。',
        },
        {
          id: 'mod-art-2',
          title: '2. 拓扑与 LOD',
          resources: ['Blender 基础课程 + 模型专项练习'],
          focus: '理解布线、变形需求、面数与 LOD 规范。',
        },
        {
          id: 'mod-art-3',
          title: '3. UV 与烘焙',
          resources: ['Blender Fundamentals 相关章节'],
          focus: 'UV 展开、Texel Density、法线烘焙与常见错误。',
        },
        {
          id: 'mod-art-4',
          title: '4. 贴图与材质',
          resources: ['Blender Fundamentals 材质章节；PBR 实践'],
          focus: '理解贴图通道、材质、压缩和 Unity 导入。',
        },
        {
          id: 'mod-art-5',
          title: '5. 绑定与蒙皮',
          resources: [
            { label: 'Blender Rigging Fundamentals', href: 'https://studio.blender.org/training/rigging-fundamentals/' },
          ],
          focus: '骨骼、权重、IK/FK、修复简单变形问题。',
        },
        {
          id: 'mod-art-6',
          title: '6. 动画',
          resources: [
            { label: 'Blender Animation Fundamentals', href: 'https://studio.blender.org/training/animation-fundamentals/' },
          ],
          focus: '关键帧、曲线、基础动作与 Unity 导入。',
        },
        {
          id: 'mod-art-7',
          title: '7. 灯光与特效',
          resources: [
            { label: 'Unity Creative Core', href: 'https://learn.unity.com/pathway/creative-core' },
            '；',
            { label: 'VFX 课程', href: 'https://learn.unity.com/course/creative-core-vfx' },
          ],
          focus: '灯光、后期、粒子、技能效果及视觉质量判断。',
        },
      ],
      acceptance: {
        title: '阶段验收',
        body: '用一个简单练习资产贯穿制作全流程，最终导入 Unity；将知识转化为外包资源规范、验收清单和修改建议。该练习属于工作内课程实践，不等于启动私人 Demo。',
      },
      footnote: 'Blender Studio 部分课程可能需要订阅；已掌握的内容直接跳过。',
    },
    {
      id: 'group-graphics',
      title: '系统图形学',
      tag: 'P1',
      tone: 'p1',
      allocation: '10%',
      goal: '补齐渲染理论，建立技术深度。',
      items: [
        {
          id: 'mod-deep-1',
          title: '图形学基础（P1）',
          resources: [{ label: 'GAMES101', href: 'https://games-cn.org/intro-graphics/' }],
          focus: '向量矩阵、空间变换、光栅化、纹理、光照、采样。',
        },
        {
          id: 'mod-deep-2',
          title: '实时渲染（P1）',
          resources: [
            { label: 'GAMES202', href: 'https://games-cn.org/games202/' },
            '；Real-Time Rendering 4th Edition',
          ],
          focus: 'BRDF、PBR、IBL、阴影、屏幕空间技术、实时全局光照。',
        },
      ],
    },
    {
      id: 'group-gpu',
      title: 'GPU 性能优化',
      tag: 'P1',
      tone: 'p1',
      goal: '理解移动端 GPU 原理与性能瓶颈。',
      items: [
        {
          id: 'mod-deep-3',
          title: '移动端 GPU 与性能分析',
          resources: [
            { label: 'Arm Performance Studio', href: 'https://developer.arm.com/Tools%20and%20Software/Arm%20Performance%20Studio' },
            '；',
            { label: 'Arm Unity 优化资料', href: 'https://developer.arm.com/mobile-graphics-and-gaming/unity' },
          ],
          focus: 'GPU 架构、TBDR、带宽、Cache、Overdraw、性能分析。',
        },
      ],
    },
    {
      id: 'group-unity-render',
      title: 'Unity 渲染架构',
      tag: 'P2',
      tone: 'p2',
      goal: '掌握 SRP、URP 源码及渲染管线机制。',
      items: [
        {
          id: 'mod-deep-4',
          title: 'Unity Graphics 源码研读',
          resources: [
            { label: 'Unity Graphics 源码', href: 'https://github.com/Unity-Technologies/Graphics' },
          ],
          focus: 'SRP、URP、Render Feature、Render Pass、Render Graph；按项目版本学习。',
        },
      ],
    },
    {
      id: 'group-ai-eng',
      title: 'AI 工程化',
      tag: '贯穿全程',
      tone: 'all',
      goal: '将 AI、测试、代码审查与美术自动化整合到生产流程。',
      items: [
        {
          id: 'mod-deep-5',
          title: 'AI 工程化与管线自动化',
          resources: ['Codex 官方文档、Unity Test Framework、Blender API'],
          focus: '上下文组织、Agent、自动化测试、资源审核、管线自动化。',
        },
      ],
    },
  ],
};

export const OFF_WORK_TRACK: RoadmapTrack = {
  id: 'offwork',
  title: '工作外',
  subtitle: '个人创作能力',
  modules: [
    {
      id: 'group-drawing',
      title: '板绘与美术基础',
      tag: '每日 1h',
      tone: 'p0',
      goal: '每天约 1 小时，Krenz 绘画基础系列；透视、结构、明暗、色彩、构图，逐步发展原创表达。',
      items: [
        {
          id: 'off-draw-1',
          title: '1. 板绘基础与透视',
          resources: ['Krenz 绘画基础系列'],
          focus: '线条控制、几何体透视、空间感与基本造型训练。',
        },
        {
          id: 'off-draw-2',
          title: '2. 人体结构',
          resources: ['Krenz 绘画基础系列'],
          focus: '比例、体块穿插、动态速写与核心解剖结构。',
        },
        {
          id: 'off-draw-3',
          title: '3. 色彩与光影',
          resources: ['Krenz 绘画基础系列'],
          focus: '素描关系、二分明暗、冷暖对比与材质光影表达。',
        },
        {
          id: 'off-draw-4',
          title: '4. 构图与审美',
          resources: ['日常速涂与大师分析'],
          focus: '视觉引导、黑白灰布局、节奏感与画面氛围控制。',
        },
        {
          id: 'off-draw-5',
          title: '5. 原创设计',
          resources: ['个人创作练习'],
          focus: '逐步从临摹过渡到主题化、风格化的原创视觉表达。',
        },
      ],
    },
    {
      id: 'group-portfolio',
      title: '个人技术作品',
      tag: '暂缓',
      tone: 'p2',
      goal: '当前暂缓，不再增加额外专业学习时长。',
      items: [
        {
          id: 'off-tech-1',
          title: '小型风格化技术美术作品',
          focus: '后续将技术、美术与 AI 结合，制作高质量小型风格化作品，而非一开始就做完整游戏。',
        },
      ],
    },
    {
      id: 'group-indie',
      title: '独立游戏（远期）',
      tag: '远期',
      tone: 'p2',
      goal: '长期探索方向，当前不增加任务。',
      items: [
        {
          id: 'off-indie-1',
          title: '独立游戏原型探索',
          focus: '长期探索方向，等待技术与美术基础稳固后再择机启动。',
        },
      ],
    },
    {
      id: 'group-english',
      title: '英语',
      tag: '独立安排',
      tone: 'neutral',
      goal: '保持职场口语专项训练，服务于跨国团队沟通。',
      items: [
        {
          id: 'off-lang-en',
          title: '职场口语与跨国协作',
          focus: '重点为会议表达、技术决策沟通与跨国协作。',
        },
      ],
    },
    {
      id: 'group-japanese',
      title: '日语',
      tag: '独立安排',
      tone: 'neutral',
      goal: '按现有计划系统推进，不计入额外 1 小时专业学习预算。',
      items: [
        {
          id: 'off-lang-ja',
          title: '系统推进与对接协作',
          focus: '服务于日本同事及 TPC 对接，同时保留个人兴趣。',
        },
      ],
    },
  ],
  footnote: '语言学习不计入额外 1 小时专业学习预算；本次没有重新规定语言学习时长。',
};

export const STARTUP_CHECKLIST: ChecklistItem[] = [
  { id: 'start-p0-csharp', prefix: '工作内 P0：', text: '启动 Code Monkey C# Intermediate，配合 Code Review 练习。' },
  { id: 'start-p0-blender', prefix: '工作内 P0：', text: '启动 Blender Fundamentals，先学习建模，再依序完成三维流程。' },
  { id: 'start-p1-games101', prefix: '工作内 P1：', text: '用少量时间推进 GAMES101，不抢占双 P0 的学习预算。' },
  { id: 'start-offwork-draw', prefix: '工作外：', text: '每日约 1 小时板绘，暂不启动私人技术 Demo。' },
];

export const REVIEW_PRINCIPLE = {
  title: '复盘原则：',
  body: '课程学习必须有可验证的能力产出。根据外包交付和 AI 代码 Review 的实际需求调整两个 P0 的比例，不因新知识有价值就再增加学习战线。',
  sub: '工作内可用时间未确定，不设固定完课日期。',
};

export const ALL_TRACKS: RoadmapTrack[] = [WORK_TRACK, OFF_WORK_TRACK];
