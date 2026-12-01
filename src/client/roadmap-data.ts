import type { Locale } from './localization';

export type LocalizedText = Record<Locale, string>;

const L = (zh: string, ja: string, en: string): LocalizedText => ({
  'zh-CN': zh,
  'ja-JP': ja,
  'en-US': en,
});

export type TextPart = LocalizedText | { label: LocalizedText; href: string };

export type RoadmapItem = {
  id: string;
  title: LocalizedText;
  resources?: TextPart[];
  focus: LocalizedText;
};

export type RoadmapModule = {
  id: string;
  title: LocalizedText;
  tag: LocalizedText;
  tone: 'p0' | 'p1' | 'p2' | 'all' | 'neutral';
  allocation?: string;
  goal: LocalizedText;
  items: RoadmapItem[];
  practice?: { title: LocalizedText; body: LocalizedText };
  acceptance?: { title: LocalizedText; body: LocalizedText };
  footnote?: LocalizedText;
};

export type RoadmapTrack = {
  id: 'work' | 'offwork';
  title: LocalizedText;
  subtitle: LocalizedText;
  allocation?: { label: LocalizedText; percent: number; token: string }[];
  allocationAria?: LocalizedText;
  allocationNote?: LocalizedText;
  modules: RoadmapModule[];
  footnote?: LocalizedText;
};

export type ChecklistItem = {
  id: string;
  prefix: LocalizedText;
  text: LocalizedText;
};

export const ROADMAP_PAGE_TITLE = L(
  '渡过烈火的贤人',
  '烈火を渡る賢者',
  'The Sage Through Fire',
);

export const ROADMAP_UI = {
  completed: (done: number, total: number): LocalizedText => L(
    `已完成 ${done} / ${total}`,
    `完了 ${done} / ${total}`,
    `Completed ${done} / ${total}`,
  ),
  expandAll: L('全部展开', 'すべて展開', 'Expand all'),
  collapseAll: L('全部收起', 'すべて折りたたむ', 'Collapse all'),
  print: L('打印', '印刷', 'Print'),
  refreshSync: L('刷新同步', '再同期', 'Refresh sync'),
  loadingStatus: L('读取进度中', '進捗を読み込み中', 'Loading progress'),
  loadingAria: L('正在读取服务器上的路线进度', 'サーバーから進捗を読み込み中', 'Loading roadmap progress from server'),
  savedLocal: L('已保存在本机', 'この端末に保存済み', 'Saved locally'),
  savedServer: L('已同步服务器', 'サーバーに同期済み', 'Synced to server'),
  savingServer: L('正在保存', '保存中', 'Saving'),
  unsynced: L('暂未同步', '未同期', 'Not synced'),
  pendingSync: L('待同步', '同期待ち', 'Pending sync'),
  conflict: L('进度冲突', '進捗の競合', 'Sync conflict'),
  loadErrorFallback: L(
    '读取服务器进度失败，已显示本机缓存。',
    'サーバーからの読み込みに失敗しました。ローカルキャッシュを表示しています。',
    'Failed to load progress from server; showing local cache.',
  ),
  offlineRetry: L(
    '暂未同步到服务器，本机改动已保留。联网后会自动重试。',
    'サーバーに未同期ですがローカル変更は保持されています。オンライン復帰時に再試行します。',
    'Not synced to server yet; local changes are kept and will retry when online.',
  ),
  startupTitle: L('当前启动清单', '現在のスタートリスト', 'Current Kickoff Checklist'),
};

export const WORK_TRACK: RoadmapTrack = {
  id: 'work',
  title: L('工作内', '業務内', 'At Work'),
  subtitle: L('专业技术能力', '専門技術スキル', 'Professional Technical Skills'),
  allocation: [
    { label: L('C# 45%', 'C# 45%', 'C# 45%'), percent: 45, token: 'var(--rm-bar-csharp)' },
    { label: L('三维美术 45%', '3Dアート 45%', '3D Art 45%'), percent: 45, token: 'var(--rm-bar-art)' },
    { label: L('图形学 10%', 'グラフィックス 10%', 'Graphics 10%'), percent: 10, token: 'var(--rm-bar-gfx)' },
  ],
  allocationAria: L(
    '工作内学习时间：C# 45%，三维美术 45%，图形学 10%',
    '業務内の学習配分：C# 45%、3Dアート 45%、グラフィックス 10%',
    'Work study time split: C# 45%, 3D Art 45%, Graphics 10%',
  ),
  allocationNote: L(
    '比例以可用于系统学习的工作时间为基数；当前阶段 GPU 与 Unity 源码暂不独立开线。',
    '比率は体系学習に使える業務時間が基準です。現段階ではGPU最適化とUnityソースコードは別枠で開始しません。',
    'Split is based on work hours available for structured study; GPU optimization and Unity source reading are not separate tracks yet.',
  ),
  modules: [
    {
      id: 'group-csharp',
      title: L('C# 与软件工程', 'C# とソフトウェア工学', 'C# & Software Engineering'),
      tag: L('P0', 'P0', 'P0'),
      tone: 'p0',
      allocation: '45%',
      goal: L(
        '从能让 AI 实现功能，提升到能独立 Review、定义技术约束、设计验收标准。',
        'AIに機能を実装させる段階から、自力でレビューし技術制約や検収基準を定義できる水準へ引き上げる。',
        'Move from prompting AI to implement features to independently reviewing code, defining technical constraints, and designing acceptance criteria.',
      ),
      items: [
        {
          id: 'mod-csharp-1',
          title: L('1. C# 语言进阶', '1. C# 言語応用', '1. Intermediate & Advanced C#'),
          resources: [
            { label: L('Code Monkey C# Intermediate', 'Code Monkey C# Intermediate', 'Code Monkey C# Intermediate'), href: 'https://www.youtube.com/watch?v=I6kx-_KXNz4' },
            L(' / Advanced', ' / Advanced', ' / Advanced'),
          ],
          focus: L(
            '泛型、接口、委托、事件、LINQ、异常、值类型与引用类型。',
            'ジェネリクス、インターフェース、デリゲート、イベント、LINQ、例外処理、値型と参照型。',
            'Generics, interfaces, delegates, events, LINQ, exceptions, value types vs. reference types.',
          ),
        },
        {
          id: 'mod-csharp-2',
          title: L('2. 数据结构与算法', '2. データ構造とアルゴリズム', '2. Data Structures & Algorithms'),
          resources: [
            L('C# 集合章节；', 'C# コレクション章；', 'C# Collections chapter; '),
            { label: L('Microsoft .NET Collections', 'Microsoft .NET Collections', 'Microsoft .NET Collections'), href: 'https://learn.microsoft.com/en-us/dotnet/standard/collections/' },
          ],
          focus: L(
            'List、Dictionary、HashSet、时间与空间复杂度。',
            'List、Dictionary、HashSet、時間計算量と空間計算量。',
            'List, Dictionary, HashSet, and time/space complexity.',
          ),
        },
        {
          id: 'mod-csharp-3',
          title: L('3. 架构与设计模式', '3. アーキテクチャと設計パターン', '3. Architecture & Design Patterns'),
          resources: [
            { label: L('Unity Design Patterns & SOLID', 'Unity Design Patterns & SOLID', 'Unity Design Patterns & SOLID'), href: 'https://unity.com/resources/design-patterns-solid-ebook' },
          ],
          focus: L(
            '模块职责、依赖关系、Factory、Pool、Observer、State、Strategy。',
            'モジュール責務、依存関係、Factory、Pool、Observer、State、Strategy。',
            'Module boundaries, dependencies, Factory, Pool, Observer, State, and Strategy.',
          ),
        },
        {
          id: 'mod-csharp-4',
          title: L('4. Unity 工程原理', '4. Unity エンジニアリング原理', '4. Unity Engineering Fundamentals'),
          resources: [
            { label: L('Unity GC 最佳实践', 'Unity GC ベストプラクティス', 'Unity GC Best Practices'), href: 'https://docs.unity3d.com/cn/2022.3/Manual/performance-garbage-collection-best-practices.html' },
            L('；', '；', '; '),
            { label: L('Microsoft 异步编程', 'Microsoft 非同期プログラミング', 'Microsoft Async Programming'), href: 'https://learn.microsoft.com/en-us/dotnet/csharp/programming-guide/concepts/async/' },
          ],
          focus: L(
            '内存分配、GC、生命周期、多线程、异步与资源释放。',
            'メモリ確保、GC、ライフサイクル、マルチスレッド、非同期処理、リソース解放。',
            'Memory allocation, GC, lifecycle, multithreading, async/await, and resource disposal.',
          ),
        },
        {
          id: 'mod-csharp-5',
          title: L('5. 测试与调试', '5. テストとデバッグ', '5. Testing & Debugging'),
          resources: [
            { label: L('Unity Test Framework', 'Unity Test Framework', 'Unity Test Framework'), href: 'https://docs.unity3d.com/Packages/com.unity.test-framework@1.1/manual/index.html' },
            L('、Debugger、Profiler', '、Debugger、Profiler', ', Debugger, Profiler'),
          ],
          focus: L(
            '单元测试、边界测试、断点调试、性能验证。',
            'ユニットテスト、境界値テスト、ブレークポイントデバッグ、パフォーマンス検証。',
            'Unit tests, edge-case testing, breakpoint debugging, and performance profiling.',
          ),
        },
        {
          id: 'mod-csharp-6',
          title: L('6. Code Review', '6. コードレビュー', '6. Code Review'),
          resources: [
            { label: L('Google Code Review 指南', 'Google Code Review ガイド', 'Google Code Review Guide'), href: 'https://google.github.io/eng-practices/review/reviewer/looking-for.html' },
            L('；Codex 专项练习', '；Codex 集中演習', '; Codex review drills'),
          ],
          focus: L(
            '逻辑、性能、架构、维护性与风险审查。',
            'ロジック、性能、アーキテクチャ、保守性、リスクの観点からのレビュー。',
            'Reviewing logic, performance, architecture, maintainability, and risk.',
          ),
        },
      ],
      practice: {
        title: L('实践方式（从第一阶段开始）', '実践方法（第1段階から開始）', 'Practice Method (From Stage 1)'),
        body: L(
          '每次先学习一个知识点，再让 Codex 生成一段 20–80 行的 Unity C# Review 练习。独立分析后再看答案，通过测试或 Profiler 验证，并记录薄弱点。真实项目代码仅使用公司允许的 AI 环境。',
          '毎回1つのトピックを学んだ後、Codexに20〜80行のUnity C#レビュー演習を生成させます。自力で分析してから解答を確認し、テストやProfilerで検証して弱点を記録します。実プロジェクトのコードは会社承認のAI環境のみ使用します。',
          'After each topic, have Codex generate a 20–80 line Unity C# review drill. Analyze it independently before checking answers, verify with tests or the Profiler, and log weak spots. Use only company-approved AI environments for production code.',
        ),
      },
      acceptance: {
        title: L('阶段验收', '段階検収', 'Stage Acceptance'),
        body: L(
          '不仅能解释代码的执行逻辑，还能发现问题、说明影响、提出修复方案、验证修改结果。',
          'コードの動作を説明できるだけでなく、問題点を見つけ、影響を説明し、修正案を提示して結果を検証できること。',
          'Not only explain execution flow, but spot defects, articulate impact, propose fixes, and verify the resulting changes.',
        ),
      },
    },
    {
      id: 'group-art',
      title: L('三维美术全流程', '3Dアート制作パイプライン', '3D Art Pipeline'),
      tag: L('P0', 'P0', 'P0'),
      tone: 'p0',
      allocation: '45%',
      goal: L(
        '各环节达到初级实操水平，能理解外包制作方法、质量问题及引擎落地要求。不要求达到资深美术师的制作水平。',
        '各工程で初級実務レベルに到達し、外注の制作手順・品質課題・エンジン実装要件を理解する。シニアアーティスト水準の制作力は求めない。',
        'Reach hands-on junior proficiency across each stage to understand outsourcing workflows, quality issues, and engine integration requirements without aiming for senior artist execution.',
      ),
      items: [
        {
          id: 'mod-art-1',
          title: L('1. 建模与雕刻', '1. モデリングとスカルプト', '1. Modeling & Sculpting'),
          resources: [
            { label: L('Autodesk Maya 官方文档', 'Autodesk Maya 公式ドキュメント', 'Autodesk Maya Documentation'), href: 'https://help.autodesk.com/view/MAYAUL/2025/ENU/' },
            L('；', '；', '; '),
            { label: L('Maya Learning Channel', 'Maya Learning Channel', 'Maya Learning Channel'), href: 'https://www.youtube.com/@Autodesk_Maya' },
          ],
          focus: L(
            '基于 Maya 制作简单角色或道具，理解多边形建模与高低模制作。',
            'Mayaでシンプルなキャラクターやプロップを制作し、ポリゴンモデリングとハイ/ローポリ工程を理解する。',
            'Build simple characters or props in Maya and understand polygon modeling and high/low-poly workflows.',
          ),
        },
        {
          id: 'mod-art-2',
          title: L('2. 拓扑与 LOD', '2. トポロジと LOD', '2. Topology & LOD'),
          resources: [L('Maya Quad Draw / Modeling Toolkit 专项练习', 'Maya Quad Draw / Modeling Toolkit 演習', 'Maya Quad Draw & Modeling Toolkit drills')],
          focus: L(
            '理解布线、变形需求、面数与 LOD 规范。',
            'エッジフロー、変形要件、ポリゴン数とLOD基準を理解する。',
            'Understand edge flow, deformation needs, poly budgets, and LOD standards.',
          ),
        },
        {
          id: 'mod-art-3',
          title: L('3. UV 与烘焙', '3. UV展開とベイク', '3. UVs & Baking'),
          resources: [
            { label: L('Maya UV Editor 文档', 'Maya UV Editor ドキュメント', 'Maya UV Editor Docs'), href: 'https://help.autodesk.com/view/MAYAUL/2025/ENU/?guid=GUID-73BF7546-3BF2-44F3-9192-15A024CEC173' },
            L('；Marmoset / Substance 烘焙流程', '；Marmoset / Substance ベイク工程', '; Marmoset / Substance baking'),
          ],
          focus: L(
            'UV 展开、Texel Density、法线烘焙与常见错误。',
            'UV展開、テクセル密度、ノーマルベイクとよくある不具合。',
            'UV unwrapping, texel density, normal baking, and common artifacts.',
          ),
        },
        {
          id: 'mod-art-4',
          title: L('4. 贴图与材质', '4. テクスチャとマテリアル', '4. Texturing & Materials'),
          resources: [L('Maya Hypershade；Substance 3D Painter / PBR 实践', 'Maya Hypershade；Substance 3D Painter / PBR 実践', 'Maya Hypershade; Substance 3D Painter & PBR practice')],
          focus: L(
            '理解贴图通道、材质、压缩和 Unity 导入。',
            'テクスチャチャンネル、マテリアル、圧縮形式とUnityインポートの理解。',
            'Texture channels, PBR materials, compression formats, and Unity import.',
          ),
        },
        {
          id: 'mod-art-5',
          title: L('5. 绑定与蒙皮', '5. リギングとスキニング', '5. Rigging & Skinning'),
          resources: [
            { label: L('Autodesk Maya Rigging 指南', 'Autodesk Maya リギングガイド', 'Autodesk Maya Rigging Guide'), href: 'https://help.autodesk.com/view/MAYAUL/2025/ENU/?guid=GUID-C5205937-C1F4-4821-8AC8-68B95271F8F5' },
          ],
          focus: L(
            'Maya Joints、Skin Weights、IK/FK 与修复简单变形问题。',
            'Mayaのジョイント、スキンウェイト、IK/FK、基本的な変形崩れの修正。',
            'Maya joints, skin weights, IK/FK, and fixing basic deformation issues.',
          ),
        },
        {
          id: 'mod-art-6',
          title: L('6. 动画', '6. アニメーション', '6. Animation'),
          resources: [
            { label: L('Autodesk Maya Animation 指南', 'Autodesk Maya アニメーションガイド', 'Autodesk Maya Animation Guide'), href: 'https://help.autodesk.com/view/MAYAUL/2025/ENU/?guid=GUID-34B80217-2F03-4850-B4E4-0E2538C3B9D1' },
          ],
          focus: L(
            '关键帧、Graph Editor 曲线、基础动作与 FBX / Unity 导入。',
            'キーフレーム、Graph Editorカーブ、基本モーションとFBX / Unityインポート。',
            'Keyframes, Graph Editor curves, basic motion, and FBX / Unity animation import.',
          ),
        },
        {
          id: 'mod-art-7',
          title: L('7. 灯光与特效', '7. ライティングと VFX', '7. Lighting & VFX'),
          resources: [
            { label: L('Unity Creative Core', 'Unity Creative Core', 'Unity Creative Core'), href: 'https://learn.unity.com/pathway/creative-core' },
            L('；', '；', '; '),
            { label: L('VFX 课程', 'VFX コース', 'VFX Course'), href: 'https://learn.unity.com/course/creative-core-vfx' },
          ],
          focus: L(
            '灯光、后期、粒子、技能效果及视觉质量判断。',
            'ライティング、ポストプロセス、パーティクル、スキル演出と画質判断。',
            'Lighting, post-processing, particles, skill VFX, and visual quality judgment.',
          ),
        },
      ],
      acceptance: {
        title: L('阶段验收', '段階検収', 'Stage Acceptance'),
        body: L(
          '用一个简单练习资产贯穿制作全流程，最终导入 Unity；将知识转化为外包资源规范、验收清单和修改建议。该练习属于工作内课程实践，不等于启动私人 Demo。',
          'シンプルな演習アセット1つを全工程で制作しUnityへ導入。得られた知見を外注仕様書・検収チェックリスト・修正フィードバックへ落とし込む（業務内の学習演習であり個人デモではない）。',
          'Take one simple practice asset end-to-end into Unity, and translate findings into outsourcing specs, review checklists, and revision feedback. This is coursework, not a personal demo.',
        ),
      },
      footnote: L(
        '结合项目实际 Maya 版本与外包规范学习；已掌握的内容直接跳过。',
        'プロジェクト採用のMayaバージョンと外注仕様に合わせて学習します。習得済みの内容はスキップします。',
        'Align with the project Maya version and outsourcing specs; skip topics already mastered.',
      ),
    },
    {
      id: 'group-graphics',
      title: L('系统图形学', '体系グラフィックス', 'Computer Graphics'),
      tag: L('P1', 'P1', 'P1'),
      tone: 'p1',
      allocation: '10%',
      goal: L(
        '补齐渲染理论，建立技术深度。',
        'レンダリング理論を補完し、技術的な深みを構築する。',
        'Fill in rendering theory foundations and build technical depth.',
      ),
      items: [
        {
          id: 'mod-deep-1',
          title: L('图形学基础（P1）', 'グラフィックス基礎（P1）', 'Graphics Foundations (P1)'),
          resources: [{ label: L('GAMES101', 'GAMES101', 'GAMES101'), href: 'https://games-cn.org/intro-graphics/' }],
          focus: L(
            '向量矩阵、空间变换、光栅化、纹理、光照、采样。',
            'ベクトル・行列、空間変換、ラスタライズ、テクスチャ、シェーディング、サンプリング。',
            'Vectors & matrices, transforms, rasterization, texturing, lighting, and sampling.',
          ),
        },
        {
          id: 'mod-deep-2',
          title: L('实时渲染（P1）', 'リアルタイムレンダリング（P1）', 'Real-Time Rendering (P1)'),
          resources: [
            { label: L('GAMES202', 'GAMES202', 'GAMES202'), href: 'https://games-cn.org/games202/' },
            L('；Real-Time Rendering 4th Edition', '；Real-Time Rendering 4th Edition', '; Real-Time Rendering 4th Edition'),
          ],
          focus: L(
            'BRDF、PBR、IBL、阴影、屏幕空间技术、实时全局光照。',
            'BRDF、PBR、IBL、シャドウ、スクリーンスペース技術、リアルタイムGI。',
            'BRDF, PBR, IBL, shadows, screen-space techniques, and real-time global illumination.',
          ),
        },
      ],
    },
    {
      id: 'group-gpu',
      title: L('GPU 性能优化', 'GPU パフォーマンス最適化', 'GPU Optimization'),
      tag: L('P1', 'P1', 'P1'),
      tone: 'p1',
      goal: L(
        '理解移动端 GPU 原理与性能瓶颈。',
        'モバイルGPUの仕組みとパフォーマンスボトルネックを理解する。',
        'Understand mobile GPU architecture and performance bottlenecks.',
      ),
      items: [
        {
          id: 'mod-deep-3',
          title: L('移动端 GPU 与性能分析', 'モバイルGPUとプロファイリング', 'Mobile GPU & Profiling'),
          resources: [
            { label: L('Arm Performance Studio', 'Arm Performance Studio', 'Arm Performance Studio'), href: 'https://developer.arm.com/Tools%20and%20Software/Arm%20Performance%20Studio' },
            L('；', '；', '; '),
            { label: L('Arm Unity 优化资料', 'Arm Unity 最適化資料', 'Arm Unity Optimization Guides'), href: 'https://developer.arm.com/mobile-graphics-and-gaming/unity' },
          ],
          focus: L(
            'GPU 架构、TBDR、带宽、Cache、Overdraw、性能分析。',
            'GPUアーキテクチャ、TBDR、帯域、キャッシュ、オーバードロー、プロファイリング。',
            'GPU architecture, TBDR, bandwidth, cache behavior, overdraw, and profiling.',
          ),
        },
      ],
    },
    {
      id: 'group-unity-render',
      title: L('Unity 渲染架构', 'Unity レンダリング基盤', 'Unity Rendering Architecture'),
      tag: L('P2', 'P2', 'P2'),
      tone: 'p2',
      goal: L(
        '掌握 SRP、URP 源码及渲染管线机制。',
        'SRP・URPのソースコードとレンダリングパイプライン機構を把握する。',
        'Master SRP, URP source internals, and render pipeline mechanics.',
      ),
      items: [
        {
          id: 'mod-deep-4',
          title: L('Unity Graphics 源码研读', 'Unity Graphics ソースコード読解', 'Unity Graphics Source Study'),
          resources: [
            { label: L('Unity Graphics 源码', 'Unity Graphics ソースコード', 'Unity Graphics Source'), href: 'https://github.com/Unity-Technologies/Graphics' },
          ],
          focus: L(
            'SRP、URP、Render Feature、Render Pass、Render Graph；按项目版本学习。',
            'SRP、URP、Render Feature、Render Pass、Render Graph。プロジェクト採用バージョンに合わせて学習。',
            'SRP, URP, Render Features, Render Passes, and Render Graph aligned with the project version.',
          ),
        },
      ],
    },
    {
      id: 'group-ai-eng',
      title: L('AI 工程化', 'AI エンジニアリング', 'AI Engineering'),
      tag: L('贯穿全程', '全工程共通', 'Cross-cutting'),
      tone: 'all',
      goal: L(
        '将 AI、测试、代码审查与美术自动化整合到生产流程。',
        'AI・テスト・コードレビュー・アート自動化を制作ワークフローへ統合する。',
        'Integrate AI, automated testing, code review, and art automation into production workflows.',
      ),
      items: [
        {
          id: 'mod-deep-5',
          title: L('AI 工程化与管线自动化', 'AI活用とパイプライン自動化', 'AI Workflows & Pipeline Automation'),
          resources: [L('Codex 官方文档、Unity Test Framework、Maya Python API', 'Codex 公式ドキュメント、Unity Test Framework、Maya Python API', 'Codex Docs, Unity Test Framework, Maya Python API')],
          focus: L(
            '上下文组织、Agent、自动化测试、资源审核、管线自动化。',
            'コンテキスト設計、エージェント、自動テスト、アセット検証、パイプライン自動化。',
            'Context engineering, agents, automated tests, asset validation, and pipeline automation.',
          ),
        },
      ],
    },
  ],
};

export const OFF_WORK_TRACK: RoadmapTrack = {
  id: 'offwork',
  title: L('工作外', '業務外', 'Outside Work'),
  subtitle: L('个人创作能力', '個人制作・表現力', 'Personal Creative Craft'),
  modules: [
    {
      id: 'group-drawing',
      title: L('板绘与美术基础', 'デジタルペイントと美術基礎', 'Digital Painting & Art Fundamentals'),
      tag: L('每日 1h', '毎日 1h', '1h / day'),
      tone: 'p0',
      goal: L(
        '每天约 1 小时，Krenz 绘画基础系列；透视、结构、明暗、色彩、构图，逐步发展原创表达。',
        '毎日約1時間、Krenz基礎講座を中心にパース・構造・明暗・色彩・構図を学び、オリジナル表現へつなげる。',
        'About 1 hour daily with Krenz art fundamentals: perspective, structure, value, color, and composition toward original visual expression.',
      ),
      items: [
        {
          id: 'off-draw-1',
          title: L('1. 板绘基础与透视', '1. 基礎描画とパース', '1. Drawing Basics & Perspective'),
          resources: [L('Krenz 绘画基础系列', 'Krenz 絵画基礎シリーズ', 'Krenz Art Fundamentals')],
          focus: L(
            '线条控制、几何体透视、空间感与基本造型训练。',
            '線画コントロール、幾何学パース、空間認識と基本造形トレーニング。',
            'Line control, geometric perspective, spatial depth, and basic form construction.',
          ),
        },
        {
          id: 'off-draw-2',
          title: L('2. 人体结构', '2. 人体構造', '2. Anatomy & Figure Structure'),
          resources: [L('Krenz 绘画基础系列', 'Krenz 絵画基礎シリーズ', 'Krenz Art Fundamentals')],
          focus: L(
            '比例、体块穿插、动态速写与核心解剖结构。',
            '比率、ブロック構成、ジェスチャードローイングと主要解剖構造。',
            'Proportions, interlocking volumes, gesture sketching, and core anatomy.',
          ),
        },
        {
          id: 'off-draw-3',
          title: L('3. 色彩与光影', '3. 色彩と光影', '3. Color & Lighting'),
          resources: [L('Krenz 绘画基础系列', 'Krenz 絵画基礎シリーズ', 'Krenz Art Fundamentals')],
          focus: L(
            '素描关系、二分明暗、冷暖对比与材质光影表达。',
            '明暗設計、二値化、寒暖コントラストと質感の光表現。',
            'Value hierarchy, two-value grouping, warm/cool contrast, and material lighting.',
          ),
        },
        {
          id: 'off-draw-4',
          title: L('4. 构图与审美', '4. 構図と審美眼', '4. Composition & Aesthetics'),
          resources: [L('日常速涂与大师分析', 'デイリースケッチ・名作分析', 'Daily sketches & master studies')],
          focus: L(
            '视觉引导、黑白灰布局、节奏感与画面氛围控制。',
            '視線誘導、白黒グレー配分、リズム感と画面の雰囲気設計。',
            'Visual flow, value grouping, rhythm, and mood control.',
          ),
        },
        {
          id: 'off-draw-5',
          title: L('5. 原创设计', '5. オリジナルデザイン', '5. Original Design'),
          resources: [L('个人创作练习', '個人制作演習', 'Personal creative studies')],
          focus: L(
            '逐步从临摹过渡到主题化、风格化的原创视觉表达。',
            '模写から段階的にテーマ性・スタイルのあるオリジナル表現へ移行する。',
            'Transition gradually from studies to themed, stylized original visual pieces.',
          ),
        },
      ],
    },
    {
      id: 'group-portfolio',
      title: L('个人技术作品', '個人テック作品', 'Personal Tech Art Pieces'),
      tag: L('暂缓', '保留中', 'On hold'),
      tone: 'p2',
      goal: L(
        '当前暂缓，不再增加额外专业学习时长。',
        '現在は保留し、追加の専門学習時間は増やさない。',
        'Paused for now to avoid expanding extra technical study hours.',
      ),
      items: [
        {
          id: 'off-tech-1',
          title: L('小型风格化技术美术作品', '小型スタイライズド TA 作品', 'Small Stylized Tech Art Piece'),
          focus: L(
            '后续将技术、美术与 AI 结合，制作高质量小型风格化作品，而非一开始就做完整游戏。',
            '今後、技術・アート・AIを組み合わせて高品質な小型スタイライズド作品を制作する（最初からフルゲームは作らない）。',
            'Later combine tech, art, and AI into focused, high-craft stylized pieces rather than starting with a full game.',
          ),
        },
      ],
    },
    {
      id: 'group-indie',
      title: L('独立游戏（远期）', 'インディーゲーム（長期）', 'Indie Game (Long-Term)'),
      tag: L('远期', '長期', 'Long-term'),
      tone: 'p2',
      goal: L(
        '长期探索方向，当前不增加任务。',
        '長期的な探究テーマとし、現時点ではタスクを追加しない。',
        'Long-term exploration; no active tasks added at this stage.',
      ),
      items: [
        {
          id: 'off-indie-1',
          title: L('独立游戏原型探索', 'インディーゲーム試作探究', 'Indie Game Prototype Exploration'),
          focus: L(
            '长期探索方向，等待技术与美术基础稳固后再择机启动。',
            '技術と美術の基礎が固まった段階で改めて検討する長期目標。',
            'Revisit once technical and art fundamentals are firmly established.',
          ),
        },
      ],
    },
    {
      id: 'group-english',
      title: L('英语', '英語', 'English'),
      tag: L('独立安排', '別枠継続', 'Separate track'),
      tone: 'neutral',
      goal: L(
        '保持职场口语专项训练，服务于跨国团队沟通。',
        'ビジネス英会話の集中トレーニングを継続し、グローバル連携に活かす。',
        'Maintain focused workplace speaking practice for cross-border collaboration.',
      ),
      items: [
        {
          id: 'off-lang-en',
          title: L('职场口语与跨国协作', 'ビジネス会話と国際協業', 'Workplace Speaking & Global Collaboration'),
          focus: L(
            '重点为会议表达、技术决策沟通与跨国协作。',
            '会議での発言、技術判断の説明、国際チームでの協業に注力。',
            'Focus on meeting communication, technical decision-making, and international teamwork.',
          ),
        },
      ],
    },
    {
      id: 'group-japanese',
      title: L('日语', '日本語', 'Japanese'),
      tag: L('独立安排', '別枠継続', 'Separate track'),
      tone: 'neutral',
      goal: L(
        '按现有计划系统推进，不计入额外 1 小时专业学习预算。',
        '既存プランで体系的に継続（業務外1時間の専門学習枠には含めない）。',
        'Continue systematically on the existing schedule, outside the 1-hour daily art budget.',
      ),
      items: [
        {
          id: 'off-lang-ja',
          title: L('系统推进与对接协作', '体系学習と日本側連携', 'Systematic Study & Partner Collaboration'),
          focus: L(
            '服务于日本同事及 TPC 对接，同时保留个人兴趣。',
            '日本の同僚やTPCとの連携に役立てつつ、個人的な興味も大切にする。',
            'Support collaboration with Japanese colleagues and TPC while keeping personal enjoyment.',
          ),
        },
      ],
    },
  ],
  footnote: L(
    '语言学习不计入额外 1 小时专业学习预算；本次没有重新规定语言学习时长。',
    '語学学習は業務外1時間の専門学習枠に含みません。語学の学習時間は今回変更していません。',
    'Language study is outside the extra 1-hour daily art budget; language study hours remain on their own schedule.',
  ),
};

export const STARTUP_CHECKLIST: ChecklistItem[] = [
  {
    id: 'start-p0-csharp',
    prefix: L('工作内 P0：', '業務内 P0：', 'Work P0: '),
    text: L(
      '启动 Code Monkey C# Intermediate，配合 Code Review 练习。',
      'Code Monkey C# Intermediate を開始し、コードレビュー演習と併用する。',
      'Start Code Monkey C# Intermediate alongside Codex code-review drills.',
    ),
  },
  {
    id: 'start-p0-blender',
    prefix: L('工作内 P0：', '業務内 P0：', 'Work P0: '),
    text: L(
      '启动 Maya 核心三维流程，先学习建模，再依序完成拓扑、UV、绑定与动画。',
      'Mayaによる3D制作フローを開始し、モデリングからトポロジ・UV・リギング・アニメーションへ順に進める。',
      'Start the Maya 3D pipeline with modeling first, then progress through topology, UVs, rigging, and animation.',
    ),
  },
  {
    id: 'start-p1-games101',
    prefix: L('工作内 P1：', '業務内 P1：', 'Work P1: '),
    text: L(
      '用少量时间推进 GAMES101，不抢占双 P0 的学习预算。',
      '少量の時間で GAMES101 を進め、2つのP0の学習枠を圧迫しない。',
      'Advance GAMES101 with a small time slice without taking budget away from the two P0 tracks.',
    ),
  },
  {
    id: 'start-offwork-draw',
    prefix: L('工作外：', '業務外：', 'Off-work: '),
    text: L(
      '每日约 1 小时板绘，暂不启动私人技术 Demo。',
      '毎日約1時間のデジタルペイントを継続し、個人テックデモは開始しない。',
      'Practice digital painting ~1 hour daily; keep personal tech demos paused.',
    ),
  },
];

export const REVIEW_PRINCIPLE = {
  title: L('复盘原则：', '振り返り原則：', 'Review Principle: '),
  body: L(
    '课程学习必须有可验证的能力产出。根据外包交付和 AI 代码 Review 的实际需求调整两个 P0 的比例，不因新知识有价值就再增加学习战线。',
    '学習には検証可能なアウトプットを必須とする。外注進行とAIコードレビューの実需に応じて2つのP0の比率を調整し、面白さだけで学習戦線を増やさない。',
    'Every course must produce verifiable capability outputs. Adjust the ratio between the two P0 tracks based on real outsourcing and AI review needs, without opening new fronts just because a topic sounds valuable.',
  ),
  sub: L(
    '工作内可用时间未确定，不设固定完课日期。',
    '業務内で確保できる時間が未確定のため、固定の完了日は設けない。',
    'Available study time at work is not fixed, so no rigid completion dates are set.',
  ),
};

export const ALL_TRACKS: RoadmapTrack[] = [WORK_TRACK, OFF_WORK_TRACK];
