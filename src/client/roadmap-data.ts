export type TextPart = string | { label: string; href: string };

export type PriorityRow = {
  tag: string;
  tone: 'p0' | 'p1' | 'p2' | 'all';
  area: string;
  goal: string;
};

export type AllocationItem = {
  label: string;
  percent: number;
  color: string;
};

export type RoadmapModuleRow = {
  id: string;
  title: string;
  resources: TextPart[];
  focus: string;
};

export type OffWorkRow = {
  area: string;
  plan: string;
};

export type ChecklistItem = {
  id: string;
  prefix: string;
  text: string;
};

export const ROADMAP_HEADER = {
  eyebrow: 'CAREER DEVELOPMENT · 2026.12',
  title: '渡过烈火的贤人',
  subtitle: 'TA 专业成长路线 · AI 时代',
  tagline: '双 P0 主线 · 系统学习 · AI 辅助生产 · 美术全流程',
  goal: '目标：从资深美术向 TA 成长为具备技术判断、资源验收和跨国协作能力的 Lead TA。',
  footer: 'Senior TA → Lead TA · 技术深度 × 美术广度 × AI 工程能力 × 中英日协作',
};

export const STRATEGY_SECTION = {
  lead: '目前拥有 8 年 TA 经验，擅长 Shader 与工具开发，是项目唯一 TA。当前最直接的挑战是 AI 生成复杂代码的 Review，以及后续美术外包对接；长期风险是项目画面竞争力不足和 AI 带来的岗位变化。',
  panels: [
    {
      title: '工作内 · 系统专业学习',
      body: '通过课程、官方文档、专项练习系统建立知识体系，不假设日常工作能够自然补齐知识。',
      sub: '在不影响交付、符合公司规定的前提下进行；实际可用时长尚未确定。',
    },
    {
      title: '工作外 · 每天约 1 小时',
      body: '现阶段专注板绘和美术基础。个人技术作品与独立游戏暂缓，不再增加专业学习时长。',
      sub: '每周约 7–9 小时的额外专业学习预算；英语、日语沿用独立的学习安排。',
    },
  ],
  noteTitle: '学习目的：',
  noteBody: '不与 AI 比拼实现速度，而是能够理解、判断、验证、修改并对最终交付负责。',
};

export const PRIORITY_ROWS: PriorityRow[] = [
  { tag: 'P0', tone: 'p0', area: 'C# 与软件工程', goal: '独立理解、审查和维护 AI 生成的代码。' },
  { tag: 'P0', tone: 'p0', area: '三维美术全流程', goal: '具备初级实操能力，制定外包规范、验收资源并提出修改意见。' },
  { tag: 'P1', tone: 'p1', area: '系统图形学', goal: '补齐渲染理论，建立技术深度。' },
  { tag: 'P1', tone: 'p1', area: 'GPU 性能优化', goal: '理解移动端 GPU 原理与性能瓶颈。' },
  { tag: 'P2', tone: 'p2', area: 'Unity 渲染架构', goal: '掌握 SRP、URP 源码及渲染管线机制。' },
  { tag: '贯穿全程', tone: 'all', area: 'AI 工程化', goal: '将 AI、测试、代码审查与美术自动化整合到生产流程。' },
];

export const TIME_ALLOCATION: AllocationItem[] = [
  { label: 'C# 45%', percent: 45, color: '#427eaf' },
  { label: '三维美术 45%', percent: 45, color: '#459a81' },
  { label: '图形学 10%', percent: 10, color: '#c4a16b' },
];

export const TIME_ALLOCATION_SUB = '比例以可用于系统学习的工作时间为基数，并非整个工作日。当前阶段 GPU 和 Unity 源码暂不独立开线。';

export const CSHARP_SECTION = {
  goal: '目标：从能让 AI 实现功能，提升到能独立 Review、定义技术约束、设计验收标准。',
  rows: [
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
  ] satisfies RoadmapModuleRow[],
  practiceTitle: '实践方式（从第一阶段开始）',
  practiceBody: '每次先学习一个知识点，再让 Codex 生成一段 20–80 行的 Unity C# Review 练习。独立分析后再看答案，通过测试或 Profiler 验证，并记录薄弱点。真实项目代码仅使用公司允许的 AI 环境。',
  noteTitle: '阶段验收：',
  noteBody: '不仅能解释代码的执行逻辑，还能发现问题、说明影响、提出修复方案、验证修改结果。',
};

export const ART_PIPELINE_SECTION = {
  goal: '目标：各环节达到初级实操水平，能理解外包制作方法、质量问题及引擎落地要求。不要求达到资深美术师的制作水平。',
  rows: [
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
  ] satisfies RoadmapModuleRow[],
  noteTitle: '阶段验收：',
  noteBody: '用一个简单练习资产贯穿制作全流程，最终导入 Unity；将知识转化为外包资源规范、验收清单和修改建议。该练习属于工作内课程实践，不等于启动私人 Demo。',
  sub: 'Blender Studio 部分课程可能需要订阅；已掌握的内容直接跳过。',
};

export const DEEPENING_SECTION = {
  rows: [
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
    {
      id: 'mod-deep-3',
      title: 'GPU 优化（P1）',
      resources: [
        { label: 'Arm Performance Studio', href: 'https://developer.arm.com/Tools%20and%20Software/Arm%20Performance%20Studio' },
        '；',
        { label: 'Arm Unity 优化资料', href: 'https://developer.arm.com/mobile-graphics-and-gaming/unity' },
      ],
      focus: 'GPU 架构、TBDR、带宽、Cache、Overdraw、性能分析。',
    },
    {
      id: 'mod-deep-4',
      title: 'Unity 渲染架构（P2）',
      resources: [
        { label: 'Unity Graphics 源码', href: 'https://github.com/Unity-Technologies/Graphics' },
      ],
      focus: 'SRP、URP、Render Feature、Render Pass、Render Graph；按项目版本学习。',
    },
    {
      id: 'mod-deep-5',
      title: 'AI 工程化（贯穿）',
      resources: ['Codex 官方文档、Unity Test Framework、Blender API'],
      focus: '上下文组织、Agent、自动化测试、资源审核、管线自动化。',
    },
  ] satisfies RoadmapModuleRow[],
};

export const OFF_WORK_SECTION = {
  rows: [
    { area: '板绘与美术基础', plan: '每天约 1 小时，Krenz 绘画基础系列；透视、结构、明暗、色彩、构图，逐步发展原创表达。' },
    { area: '个人技术作品', plan: '暂缓；后续将技术、美术与 AI 结合，制作高质量小型风格化作品，而非一开始就做完整游戏。' },
    { area: '独立游戏', plan: '长期探索方向，当前不增加任务。' },
    { area: '英语', plan: '保持职场口语专项训练，重点为会议表达、技术决策与跨国协作。' },
    { area: '日语', plan: '按现有计划系统推进，服务于日本同事及 TPC 对接，同时保留个人兴趣。' },
  ] satisfies OffWorkRow[],
  sub: '语言学习不计入额外 1 小时专业学习预算；本次没有重新规定语言学习时长。',
};

export const STARTUP_CHECKLIST: ChecklistItem[] = [
  { id: 'start-p0-csharp', prefix: '工作内 P0：', text: '启动 Code Monkey C# Intermediate，配合 Code Review 练习。' },
  { id: 'start-p0-blender', prefix: '工作内 P0：', text: '启动 Blender Fundamentals，先学习建模，再依序完成三维流程。' },
  { id: 'start-p1-games101', prefix: '工作内 P1：', text: '用少量时间推进 GAMES101，不抢占双 P0 的学习预算。' },
  { id: 'start-offwork-draw', prefix: '工作外：', text: '每日约 1 小时板绘，暂不启动私人技术 Demo。' },
];

export const STARTUP_FOOTER = {
  noteTitle: '复盘原则：',
  noteBody: '课程学习必须有可验证的能力产出。根据外包交付和 AI 代码 Review 的实际需求调整两个 P0 的比例，不因新知识有价值就再增加学习战线。',
  sub: '路线图为当前讨论的总结；课程链接主要沿用前文，个别官方资料入口作为补充，未在本次逐一核验。工作内可用时间未确定，因此不设固定完课日期。',
};
