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
  deliverable?: LocalizedText;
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
  deliverableLabel: L('练习与验收：', '演習と検収：', 'Practice & Verification: '),
  startupTitle: L('当前行动与复盘', '現在のアクションと振り返り', 'Current Actions & Review'),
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
    '比例仅针对可用的工作内学习时间，并非工作日总时长；若时间不足，先保障双 P0，图形学可暂缓。GPU、源码不另开学习线。',
    '比率は体系学習に使える業務時間のみが基準です。時間が足りない場合は2つのP0を優先し、グラフィックスは一時保留。GPU最適化とソース読解は別枠を開きません。',
    'Split applies only to available structured study time at work; prioritize both P0 tracks if time is tight and pause graphics. GPU and source reading stay off separate tracks.',
  ),
  modules: [
    {
      id: 'group-csharp',
      title: L('C# 与软件工程', 'C# とソフトウェア工学', 'C# & Software Engineering'),
      tag: L('P0', 'P0', 'P0'),
      tone: 'p0',
      allocation: '45%',
      goal: L(
        '从能调用 AI 实现功能，到能独立解释、审查、修改与验证功能。以 Code Monkey 中高级课程为语法主线，其余模块使用指定资料；不要求刷大量算法题。',
        'AIで機能を実装させる段階から、自力で説明・レビュー・修正・検証できる水準へ。Code Monkey中上級を文法主軸とし、他は指定資料を使用（大量のアルゴリズム演習は不要）。',
        'Progress from prompting AI to implement features to independently explaining, reviewing, modifying, and verifying them. Use Code Monkey Intermediate/Advanced as the syntax spine without grinding algorithm problems.',
      ),
      items: [
        {
          id: 'mod-csharp-1',
          title: L('1. C# 中高级语法', '1. C# 中上級文法', '1. Intermediate & Advanced C#'),
          resources: [
            { label: L('Code Monkey 完整 C# 课程（免费）', 'Code Monkey 完全 C# コース（無料）', 'Code Monkey Full C# Course (Free)'), href: 'https://www.youtube.com/watch?v=qZpMX8Re_2Q' },
            L('；', '；', '; '),
            { label: L('Intermediate 独立入口', 'Intermediate 単独入口', 'Intermediate Direct Entry'), href: 'https://www.youtube.com/watch?v=I6kx-_KXNz4' },
            L('；', '；', '; '),
            { label: L('Microsoft C# 文档', 'Microsoft C# ドキュメント', 'Microsoft C# Docs'), href: 'https://learn.microsoft.com/en-us/dotnet/csharp/' },
          ],
          focus: L(
            'class / struct、接口、泛型、委托、事件、Lambda、LINQ、异常、可空值、IDisposable。',
            'class / struct、インターフェース、ジェネリクス、デリゲート、イベント、Lambda、LINQ、例外、Null許容値、IDisposable。',
            'class/struct, interfaces, generics, delegates, events, lambdas, LINQ, exceptions, nullables, and IDisposable.',
          ),
          deliverable: L(
            '独立读懂一段工具代码，画出调用关系，修改功能并验证。',
            'ツールコードを自力で読解し、呼び出し関係を図示して機能修正と検証を行う。',
            'Independently read a tool script, map its call graph, modify behavior, and verify.',
          ),
        },
        {
          id: 'mod-csharp-2',
          title: L('2. 数据结构与复杂度', '2. データ構造と計算量', '2. Data Structures & Complexity'),
          resources: [
            { label: L('Microsoft Learn 集合实训', 'Microsoft Learn コレクション演習', 'Microsoft Learn Collections Lab'), href: 'https://learn.microsoft.com/en-us/training/modules/implement-collection-types/' },
            L('；', '；', '; '),
            { label: L('集合与数据结构参考', 'コレクションとデータ構造リファレンス', 'Collections & Data Structures Reference'), href: 'https://learn.microsoft.com/en-us/dotnet/standard/collections' },
          ],
          focus: L(
            '数组、List、Dictionary、HashSet、栈、队列；查找、排序、时间及空间复杂度。',
            '配列、List、Dictionary、HashSet、スタック、キュー；探索・ソート・時間/空間計算量。',
            'Arrays, List, Dictionary, HashSet, stacks, queues; search, sorting, and time/space complexity.',
          ),
          deliverable: L(
            '比较 List 与 HashSet 批量查找，解释复杂度及实测差异。',
            'ListとHashSetの一括検索を比較し、計算量と実測差を説明する。',
            'Compare batch lookups in List vs. HashSet and explain both theoretical complexity and measured results.',
          ),
        },
        {
          id: 'mod-csharp-7',
          title: L('3. 内存与资源管理', '3. メモリとリソース管理', '3. Memory & Resource Management'),
          resources: [
            { label: L('Unity GC 最佳实践', 'Unity GC ベストプラクティス', 'Unity GC Best Practices'), href: 'https://docs.unity.cn/Manual/performance-garbage-collection-best-practices.html' },
            L('；', '；', '; '),
            { label: L('Microsoft C# 文档', 'Microsoft C# ドキュメント', 'Microsoft C# Docs'), href: 'https://learn.microsoft.com/en-us/dotnet/csharp/' },
          ],
          focus: L(
            '值/引用语义、装箱、分配、GC、事件引用、Unity 对象与原生资源释放。',
            '値/参照セマンティクス、ボックス化、アロケーション、GC、イベント参照、Unityオブジェクトとネイティブリソース解放。',
            'Value/reference semantics, boxing, allocations, GC, event references, Unity objects, and native resource disposal.',
          ),
          deliverable: L(
            '定位每帧分配、材质实例及资源释放问题，使用 Profiler 验证。',
            '毎フレームのアロケーション、マテリアルインスタンス、リソース解放漏れを特定しProfilerで検証する。',
            'Locate per-frame allocations, leaked material instances, and disposal bugs, and verify with the Profiler.',
          ),
        },
        {
          id: 'mod-csharp-4',
          title: L('4. Unity 工程原理', '4. Unity エンジニアリング原理', '4. Unity Engineering Fundamentals'),
          resources: [
            { label: L('Unity Manual（选择项目版本）', 'Unity Manual（採用バージョンを選択）', 'Unity Manual (Match Project Version)'), href: 'https://docs.unity3d.com/Manual/index.html' },
          ],
          focus: L(
            '生命周期、序列化、Editor/Runtime、资源导入、程序集与引擎版本约束。',
            'ライフサイクル、シリアライズ、Editor/Runtime、アセットインポート、アセンブリ、エンジンバージョン制約。',
            'Lifecycle, serialization, Editor vs. Runtime, asset import pipeline, assemblies, and engine version constraints.',
          ),
          deliverable: L(
            '编写资源检查工具；测试重复执行、重载及销毁后的行为。',
            'アセット検証ツールを作成し、再実行・リロード・破棄後の挙動をテストする。',
            'Build an asset validator tool and test repeated execution, domain reload, and post-destroy behavior.',
          ),
        },
        {
          id: 'mod-csharp-8',
          title: L('5. 多线程与异步', '5. マルチスレッドと非同期処理', '5. Multithreading & Async'),
          resources: [
            { label: L('Microsoft 异步编程', 'Microsoft 非同期プログラミング', 'Microsoft Async Programming'), href: 'https://learn.microsoft.com/en-us/dotnet/csharp/asynchronous-programming/' },
            L('；', '；', '; '),
            { label: L('Code Monkey 完整 C# 课程（免费）', 'Code Monkey 完全 C# コース（無料）', 'Code Monkey Full C# Course (Free)'), href: 'https://www.youtube.com/watch?v=qZpMX8Re_2Q' },
            L('（相关章节）', '（該当章）', ' (relevant chapters)'),
          ],
          focus: L(
            'Task、async/await、CancellationToken、异常传播、竞态、Unity 主线程限制。',
            'Task、async/await、CancellationToken、例外伝播、競合状態、Unityメインスレッド制約。',
            'Task, async/await, CancellationToken, exception propagation, race conditions, and Unity main-thread rules.',
          ),
          deliverable: L(
            '实现可取消的批处理；验证失败、取消、退出及线程安全。',
            'キャンセル可能なバッチ処理を実装し、失敗・キャンセル・終了時・スレッド安全性を検証する。',
            'Implement a cancellable batch processor and verify failure, cancellation, exit, and thread safety.',
          ),
        },
        {
          id: 'mod-csharp-3',
          title: L('6. 架构与设计模式', '6. アーキテクチャと設計パターン', '6. Architecture & Design Patterns'),
          resources: [
            { label: L('Unity Design Patterns & SOLID', 'Unity Design Patterns & SOLID', 'Unity Design Patterns & SOLID'), href: 'https://unity.com/resources/design-patterns-solid-ebook' },
          ],
          focus: L(
            'SOLID、职责划分、依赖关系；Factory、Pool、Observer、State、Strategy、Dirty Flag。',
            'SOLID、責務分割、依存関係；Factory、Pool、Observer、State、Strategy、Dirty Flag。',
            'SOLID, responsibility boundaries, dependencies; Factory, Pool, Observer, State, Strategy, and Dirty Flag.',
          ),
          deliverable: L(
            '重构一个小工具，对比简单实现与模式化实现，避免过度设计。',
            '小型ツールをリファクタし、シンプル実装とパターン適用を比較して過剰設計を避ける。',
            'Refactor a small tool, compare simple vs. pattern-based implementations, and avoid over-engineering.',
          ),
        },
        {
          id: 'mod-csharp-5',
          title: L('7. 测试与 Debug', '7. テストとデバッグ', '7. Testing & Debugging'),
          resources: [
            { label: L('Unity Test Framework', 'Unity Test Framework', 'Unity Test Framework'), href: 'https://docs.unity.cn/Manual/test-framework/test-framework-introduction.html' },
            L('；', '；', '; '),
            { label: L('Unity Profiler 文档', 'Unity Profiler ドキュメント', 'Unity Profiler Docs'), href: 'https://docs.unity3d.com/Manual/Profiler.html' },
          ],
          focus: L(
            '断点、调用栈、日志、EditMode / PlayMode、边界与回归测试、Profiler。',
            'ブレークポイント、コールスタック、ログ、EditMode / PlayMode、境界値・回帰テスト、Profiler。',
            'Breakpoints, call stacks, logging, EditMode/PlayMode tests, edge-case & regression testing, and Profiler.',
          ),
          deliverable: L(
            '为资源验证器覆盖正常、空值、重复、异常输入；复现并修复缺陷。',
            'アセット検証器に正常・null・重複・異常入力のテストを用意し、不具合を再現・修正する。',
            'Cover normal, null, duplicate, and invalid inputs for an asset validator; reproduce and fix a defect.',
          ),
        },
        {
          id: 'mod-csharp-6',
          title: L('8. Code Review（从第 1 步开始）', '8. コードレビュー（第1歩から並行）', '8. Code Review (From Step 1)'),
          resources: [
            { label: L('Google Code Review 指南', 'Google Code Review ガイド', 'Google Code Review Guide'), href: 'https://google.github.io/eng-practices/review/reviewer/looking-for.html' },
            L('；Codex 专项练习', '；Codex 集中演習', '; Codex review drills'),
          ],
          focus: L(
            '设计、正确性、复杂度、性能、资源所有权、生命周期、可维护性、测试与回滚。',
            '設計、正確性、計算量、性能、リソース所有権、ライフサイクル、保守性、テスト、ロールバック。',
            'Design, correctness, complexity, performance, resource ownership, lifecycle, maintainability, tests, and rollback.',
          ),
          deliverable: L(
            '独立 Review 一次小型 MR：指出问题、影响、修复和可复现的验证证据。',
            '小型MRを自力でレビューし、課題・影響・修正案・再現可能な検証根拠を提示する。',
            'Independently review a small MR: identify issues, impact, fixes, and reproducible verification evidence.',
          ),
        },
      ],
      practice: {
        title: L('固定练习', '定番ドリル', 'Core Drill'),
        body: L(
          '先读需求与 diff，不让 AI 直接揭晓答案；追踪关键执行路径；列出风险并写测试；再让 AI 反向审查自己的结论。课程学习与 Review 同步进行，而非等完课才开始。真实项目代码只使用公司批准的环境。',
          'まず要件とdiffを読み、AIに答えを先出しさせない。主要パスを追い、リスクを列挙してテストを書き、その後AIに自分の結論を逆レビューさせる。講座学習とレビューは並行し、実コードは会社承認環境のみ使用。',
          'Read requirements and the diff first without letting AI reveal answers; trace key execution paths, list risks, write tests, then have AI critique your findings. Run review drills in parallel with courses; use only company-approved environments for production code.',
        ),
      },
      acceptance: {
        title: L('阶段完成标准', '段階完了基準', 'Stage Completion Standard'),
        body: L(
          '能独立解释一项实际工具或运行时功能的结构、数据流和生命周期；能修复缺陷并用测试或性能数据证明修复有效；不懂的高风险代码不直接合入，必要时寻求工程同事复核。',
          '実ツールやランタイム機能の構造・データフロー・ライフサイクルを自力で説明でき、不具合修正をテストや計測データで証明できる。理解できない高リスクコードはそのままマージせずエンジニアへ再確認を依頼する。',
          'Independently explain structure, data flow, and lifecycle of a real tool or runtime feature; fix defects with test or profiling proof; never merge high-risk code you do not understand without engineering peer review.',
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
        '系统图形学按 GAMES101 → GAMES202 推进；RTR4 按主题参考。GPU 优化与引擎源码有各自路线，不必等图形学全部学完才能按需查阅。',
        'GAMES101 → GAMES202の順で進め、RTR4はトピック別に参照。GPU最適化とエンジンソースは別路線のため、全修了を待たず必要に応じて参照する。',
        'Advance GAMES101 → GAMES202 with RTR4 as topic reference. GPU optimization and engine source have their own paths and can be consulted on demand.',
      ),
      items: [
        {
          id: 'mod-deep-1',
          title: L('1. 图形学基础（P1）', '1. グラフィックス基礎（P1）', '1. Graphics Foundations (P1)'),
          resources: [{ label: L('GAMES101', 'GAMES101', 'GAMES101'), href: 'https://games-cn.org/intro-graphics/' }],
          focus: L(
            '向量矩阵、空间变换、光栅化、插值、纹理、采样、基础光照。',
            'ベクトル・行列、空間変換、ラスタライズ、補間、テクスチャ、サンプリング、基本ライティング。',
            'Vectors & matrices, spatial transforms, rasterization, interpolation, texturing, sampling, and basic lighting.',
          ),
          deliverable: L(
            '做变换、光照或采样相关作业，解释其在 Shader 中的对应实现。',
            '変換・ライティング・サンプリング演習を行い、Shaderでの対応実装を説明する。',
            'Complete transform, lighting, or sampling assignments and explain their corresponding shader implementations.',
          ),
        },
        {
          id: 'mod-deep-2',
          title: L('2. 实时渲染（P1）', '2. リアルタイムレンダリング（P1）', '2. Real-Time Rendering (P1)'),
          resources: [
            { label: L('GAMES202', 'GAMES202', 'GAMES202'), href: 'https://games-cn.org/games202/' },
            L('；', '；', '; '),
            { label: L('Real-Time Rendering 4th Edition（参考）', 'Real-Time Rendering 4th Edition（参考）', 'Real-Time Rendering 4th Ed. (Reference)'), href: 'https://www.realtimerendering.com/' },
          ],
          focus: L(
            'BRDF/PBR、阴影、实时全局光照、屏幕空间技术；IBL、TAA 等按主题补充。',
            'BRDF/PBR、シャドウ、リアルタイムGI、スクリーンスペース技術；IBL・TAA等はトピック別に補完。',
            'BRDF/PBR, shadows, real-time GI, screen-space techniques; supplement IBL, TAA, etc. by topic.',
          ),
          deliverable: L(
            '独立解释算法假设、成本与伪影，通过小实验验证。',
            'アルゴリズムの前提・コスト・アーティファクトを自力で説明し、小実験で検証する。',
            'Independently explain algorithm assumptions, costs, and artifacts, and verify via small experiments.',
          ),
        },
      ],
      footnote: L(
        'GAMES202 并非覆盖所有现代渲染技术的全集；GTAO、TAA、IBL 等未充分覆盖的主题再按实际需求用 RTR4、论文和引擎源码补充。',
        'GAMES202は現代レンダリング全体を網羅するものではないため、GTAO・TAA・IBL等は必要に応じてRTR4・論文・エンジンソースで補完します。',
        'GAMES202 does not cover every modern rendering technique; supplement GTAO, TAA, IBL, etc. with RTR4, papers, and engine source as needed.',
      ),
    },
    {
      id: 'group-gpu',
      title: L('GPU 性能优化', 'GPU パフォーマンス最適化', 'GPU Optimization'),
      tag: L('P1', 'P1', 'P1'),
      tone: 'p1',
      goal: L(
        '理解移动端 GPU 原理与性能瓶颈，具备可验证的性能判断能力。',
        'モバイルGPUの仕組みとボトルネックを理解し、検証可能な性能判断力を養う。',
        'Understand mobile GPU architecture and bottlenecks to make verifiable performance decisions.',
      ),
      items: [
        {
          id: 'mod-deep-3',
          title: L('GPU 底层与优化（P1）', 'GPU 基盤と最適化（P1）', 'GPU Architecture & Optimization (P1)'),
          resources: [
            { label: L('Arm Performance Studio 视频训练', 'Arm Performance Studio 動画トレーニング', 'Arm Performance Studio Training'), href: 'https://developer.arm.com/tools-and-software/arm-performance-studio' },
            L('；', '；', '; '),
            { label: L('Arm Unity 优化资料', 'Arm Unity 最適化資料', 'Arm Unity Optimization Guides'), href: 'https://developer.arm.com/mobile-graphics-and-gaming/unity' },
          ],
          focus: L(
            'GPU 架构、TBDR、带宽、Cache、Early-Z、Overdraw、Shader 成本。',
            'GPUアーキテクチャ、TBDR、帯域、キャッシュ、Early-Z、オーバードロー、Shaderコスト。',
            'GPU architecture, TBDR, bandwidth, cache, Early-Z, overdraw, and shader cost.',
          ),
          deliverable: L(
            '做 CPU/GPU 瓶颈分析、A/B 测试，记录帧时间与设备条件；注意不同 GPU 架构差异。',
            'CPU/GPUボトルネック解析とA/Bテストを行い、フレーム時間と端末条件を記録する（GPUアーキテクチャ差にも留意）。',
            'Run CPU/GPU bottleneck analysis and A/B tests, logging frame times and device conditions across GPU architectures.',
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
          title: L('Unity 渲染架构与源码（P2）', 'Unity レンダリング基盤とソース読解（P2）', 'Unity Rendering Architecture & Source (P2)'),
          resources: [
            { label: L('Unity Graphics 源码', 'Unity Graphics ソースコード', 'Unity Graphics Source'), href: 'https://github.com/Unity-Technologies/Graphics' },
            L('；', '；', '; '),
            { label: L('Unity Manual', 'Unity Manual', 'Unity Manual'), href: 'https://docs.unity3d.com/Manual/index.html' },
          ],
          focus: L(
            'SRP、URP、Renderer Feature、Render Pass、资源生命周期、Render Graph（若版本支持）。',
            'SRP、URP、Renderer Feature、Render Pass、リソースライフサイクル、Render Graph（対応バージョンの場合）。',
            'SRP, URP, Renderer Feature, Render Pass, resource lifetimes, and Render Graph (when supported by project version).',
          ),
          deliverable: L(
            '按项目包版本阅读一次渲染流程，追踪 Pass 调度与资源分配。',
            'プロジェクトのパッケージバージョンに合わせて描画フローを読解し、Pass実行順とリソース確保を追跡する。',
            'Trace one full rendering flow for the project package version, following pass scheduling and resource allocation.',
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
        '不新增单独的学习时间，也不追逐每个 AI 模型。将工程化知识嵌入双 P0 的实际练习。',
        '別枠の学習時間を増やさず、各AIモデルを追いかけすぎない。エンジニアリング知識を2つのP0演習に組み込む。',
        'Add no separate study hours and avoid chasing every model release; embed engineering discipline directly into both P0 tracks.',
      ),
      items: [
        {
          id: 'mod-deep-5',
          title: L('1. 上下文与 Agent', '1. コンテキストと Agent', '1. Context & Agents'),
          resources: [L('Codex 官方文档（按当前工具版本）', 'Codex 公式ドキュメント（現行バージョン準拠）', 'Codex Official Docs (current tool version)')],
          focus: L(
            '需求、约束、仓库规则、小步提交、验收条件。',
            '要件、制約、リポジトリ規約、小さなコミット、検収条件。',
            'Requirements, constraints, repo rules, small commits, and acceptance criteria.',
          ),
          deliverable: L(
            '在生成代码前写清接口、性能预算、测试要求。',
            'コード生成前にインターフェース、性能予算、テスト要件を明記する。',
            'Specify interfaces, performance budgets, and test requirements before generating code.',
          ),
        },
        {
          id: 'mod-ai-2',
          title: L('2. 验证与自动化', '2. 検証と自動化', '2. Verification & Automation'),
          resources: [
            { label: L('Unity Test Framework', 'Unity Test Framework', 'Unity Test Framework'), href: 'https://docs.unity.cn/Manual/test-framework/test-framework-introduction.html' },
            L('；', '；', '; '),
            { label: L('Google Code Review 指南', 'Google Code Review ガイド', 'Google Code Review Guide'), href: 'https://google.github.io/eng-practices/review/reviewer/looking-for.html' },
          ],
          focus: L(
            '测试、静态检查、回归、diff、失败回滚。',
            'テスト、静的解析、回帰確認、diff、失敗時のロールバック。',
            'Testing, static checks, regressions, diffs, and failure rollback.',
          ),
          deliverable: L(
            '让 AI 输出测试与改动理由，自己确认关键结果。',
            'AIにテストと変更理由を出力させ、重要な結果は自分で確認する。',
            'Have AI output tests and rationale while you verify key results yourself.',
          ),
        },
        {
          id: 'mod-ai-3',
          title: L('3. 美术管线自动化', '3. アートパイプライン自動化', '3. Art Pipeline Automation'),
          resources: [L('Maya Python API', 'Maya Python API', 'Maya Python API')],
          focus: L(
            'Python、Maya Python API、资源检查、批处理。',
            'Python、Maya Python API、アセット検証、バッチ処理。',
            'Python, Maya Python API, asset validation, and batch processing.',
          ),
          deliverable: L(
            '针对已理解的美术流程做小型校验脚本；先人工确认规则。',
            '理解済みのアート工程向けに小型検証スクリプトを作成し、先にルールを手動確認する。',
            'Build small validation scripts for art steps you already understand; confirm rules manually first.',
          ),
        },
        {
          id: 'mod-ai-4',
          title: L('4. 工具集成（后续）', '4. ツール連携（今後）', '4. Tool Integration (Later)'),
          resources: [L('所用工具官方文档', '利用ツールの公式ドキュメント', 'Official docs for adopted tools')],
          focus: L(
            'MCP、工具调用、权限与数据边界。',
            'MCP、ツール呼び出し、権限とデータ境界。',
            'MCP, tool calling, permissions, and data boundaries.',
          ),
          deliverable: L(
            '仅在存在明确生产需求时学习，不作为当前必修。',
            '明確な制作ニーズがある時のみ学習し、現時点の必須にはしない。',
            'Study only when a concrete production need arises; not mandatory now.',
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
        '板绘与美术基础是当前唯一新增的业余专业主线。每周约 7–9 小时，透视与结构 → 光影与色彩 → 动态与构成，不叠加个人 Demo。',
        'デジタルペイントが現在唯一追加する業務外の専門主軸。週7〜9時間、パースと構造 → 光影と色彩 → 動態と構成の順で進め、個人デモは重ねない。',
        'Digital painting is the only active off-work technical/art track (~7–9 hours/week): perspective & structure → light & color → dynamics & composition, with no personal demo added.',
      ),
      items: [
        {
          id: 'off-draw-1',
          title: L('1. 板绘基础与透视', '1. 基礎描画とパース', '1. Drawing Basics & Perspective'),
          resources: [
            { label: L('Krenz 官方课程', 'Krenz 公式コース', 'Krenz Official Courses'), href: 'https://krenz.art/' },
            L('；', '；', '; '),
            { label: L('基础透视与结构', '基礎パースと構造', 'Perspective & Structure'), href: 'https://krenz.art/course_perspective' },
          ],
          focus: L(
            '透视与结构起步：线条控制、几何体透视、空间感与基本造型训练。',
            'パースと構造の導入：線画コントロール、幾何学パース、空間認識と基本造形。',
            'Perspective & structure foundations: line control, geometric perspective, spatial depth, and basic form.',
          ),
          deliverable: L(
            '每次课程配套练习；逐步形成自己的视觉表达。',
            '各講座の課題演習をこなし、段階的に自分の視覚表現を形づくる。',
            'Complete exercises for every lesson and gradually build personal visual expression.',
          ),
        },
        {
          id: 'off-draw-2',
          title: L('2. 人体结构', '2. 人体構造', '2. Anatomy & Figure Structure'),
          resources: [{ label: L('Krenz 官方课程', 'Krenz 公式コース', 'Krenz Official Courses'), href: 'https://krenz.art/' }],
          focus: L(
            '比例、体块穿插、动态速写与核心解剖结构。',
            '比率、ブロック構成、ジェスチャードローイングと主要解剖構造。',
            'Proportions, interlocking volumes, gesture sketching, and core anatomy.',
          ),
        },
        {
          id: 'off-draw-3',
          title: L('3. 色彩与光影', '3. 色彩と光影', '3. Color & Lighting'),
          resources: [{ label: L('Krenz 官方课程', 'Krenz 公式コース', 'Krenz Official Courses'), href: 'https://krenz.art/' }],
          focus: L(
            '素描关系、二分明暗、冷暖对比与材质光影表达。',
            '明暗設計、二値化、寒暖コントラストと質感の光表現。',
            'Value hierarchy, two-value grouping, warm/cool contrast, and material lighting.',
          ),
        },
        {
          id: 'off-draw-4',
          title: L('4. 构图与审美', '4. 構図と審美眼', '4. Composition & Aesthetics'),
          resources: [L('动态与构成；日常速涂与大师分析', '動態と構成；デイリースケッチ・名作分析', 'Dynamics & composition; daily sketches & master studies')],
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
        '等双 P0 稳定后评估，将一部分现有时间转入作品，不额外加时。',
        '2つのP0が安定した段階で評価し、既存時間の一部を充当（追加時間は増やさない）。',
        'Evaluate once both P0 tracks stabilize, reallocating existing time rather than adding extra hours.',
      ),
      items: [
        {
          id: 'off-tech-1',
          title: L('小型风格化渲染作品', '小型スタイライズド描画作品', 'Small Stylized Rendering Piece'),
          resources: [L('利用前述学习成果', 'これまでの学習成果を活用', 'Built from earlier roadmap outcomes')],
          focus: L(
            '画面表现、技术原理与性能数据兼备的小型风格化渲染作品。',
            'ビジュアル表現・技術原理・性能データを備えた小型スタイライズド描画作品。',
            'Focused stylized rendering piece combining visual craft, technical principles, and profiling data.',
          ),
          deliverable: L(
            '等双 P0 稳定后评估启动，不额外增加总学习时长。',
            '2つのP0安定後に開始判断し、総学習時間は増やさない。',
            'Reassess after both P0 tracks stabilize without increasing total study hours.',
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
        '探索原创产品，暂不安排课程，不启动新项目。',
        'オリジナルプロダクトの探究。現時点で講座は組まず、新規プロジェクトも開始しない。',
        'Explore original products later; no courses scheduled and no new project started now.',
      ),
      items: [
        {
          id: 'off-indie-1',
          title: L('探索原创产品', 'オリジナルプロダクト探究', 'Original Product Exploration'),
          focus: L(
            '长期探索方向，暂不安排课程，不启动新项目。',
            '長期目標として保持し、現時点では着手しない。',
            'Long-term direction; no active courses or project kickoff at this stage.',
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
        '继续职场会议表达、技术决策与跨国协作训练。',
        '会議での発言、技術判断、国際協業のトレーニングを継続。',
        'Continue training for workplace meetings, technical decision-making, and cross-border collaboration.',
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
        '保持系统学习，服务日本同事及 TPC 对接；不因为学习专业而新增语言时间或改变既有计划。',
        '体系学習を維持し日本の同僚やTPC連携に活かす。専門学習のために語学時間を増やしたり既存計画を変えない。',
        'Keep systematic study to collaborate with Japanese colleagues and TPC without adding language hours or altering the existing plan.',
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
    '语言学习沿用独立计划，不计入额外 1 小时专业学习预算。',
    '語学学習は独立した既存計画を継続し、業務外1時間の専門学習枠に含みません。',
    'Language study stays on its own schedule and is not counted in the extra 1-hour daily art budget.',
  ),
};

export const STARTUP_CHECKLIST: ChecklistItem[] = [
  {
    id: 'start-p0-csharp',
    prefix: L('工作内：', '業務内：', 'Work: '),
    text: L(
      '打开 Code Monkey Intermediate 独立入口，从中级语法开始，已掌握章节跳过。',
      'Code Monkey Intermediate 単独入口を開き、中級文法から開始（習得済み章はスキップ）。',
      'Open Code Monkey Intermediate directly, start with intermediate syntax, and skip mastered chapters.',
    ),
  },
  {
    id: 'start-p0-blender',
    prefix: L('工作内：', '業務内：', 'Work: '),
    text: L(
      '启动 Maya 核心三维流程，先学习建模，确定一个贯穿流程的简单资产。',
      'Mayaによる3D制作フローを開始し、モデリングから始めて全工程を通すシンプルなアセットを1つ決める。',
      'Start the Maya 3D pipeline with modeling first and pick one simple asset to carry end-to-end.',
    ),
  },
  {
    id: 'start-p0-review',
    prefix: L('工作内：', '業務内：', 'Work: '),
    text: L(
      '完成第一次独立 Review 练习，记录一项薄弱点并验证。',
      '初回自力コードレビュー演習を行い、弱点を1つ記録して検証する。',
      'Complete your first independent code-review drill, log one weak spot, and verify it.',
    ),
  },
  {
    id: 'start-p1-games101',
    prefix: L('工作内（有余力）：', '業務内（余力があれば）：', 'Work (if time allows): '),
    text: L(
      '推进 GAMES101，不抢占双 P0 的学习预算。',
      'GAMES101 を進め、2つのP0の学習枠を圧迫しない。',
      'Advance GAMES101 without taking budget away from the two P0 tracks.',
    ),
  },
  {
    id: 'start-offwork-draw',
    prefix: L('工作外：', '業務外：', 'Off-work: '),
    text: L(
      'Krenz 透视与结构，按每天约 1 小时执行。',
      'Krenz パースと構造を毎日約1時間で継続する。',
      'Follow Krenz Perspective & Structure at roughly 1 hour per day.',
    ),
  },
];

export const REVIEW_PRINCIPLE = {
  title: L('最终原则：', '最終原則：', 'Core Principle: '),
  body: L(
    '系统学习不是为了囤积知识，而是形成对 AI 代码、美术资源与技术方案的独立判断力。能力可以分阶段建立，不要求同时学完。',
    '体系学習は知識の蓄積ではなく、AIコード・美術アセット・技術方針に対する独立した判断力を養うためのもの。能力は段階的に築き、同時完了を求めない。',
    'Structured study is not about hoarding knowledge—it is about building independent judgment over AI code, art assets, and technical direction. Build capabilities in stages rather than all at once.',
  ),
  sub: L(
    '每四周复盘一次：C# 是否能独立定位更多风险？美术是否完成了一个可展示、可验收的流程环节？如果外包交付临近，临时增加美术比例；如果高风险代码增多，优先保障 Review。不设固定完课日期。',
    '4週間ごとに振り返る：C#で自力のリスク特定が増えたか、アートで検証可能な工程が1つ完了したか。外注納期が近ければアート比率を一時増やし、高リスクコードが増えればレビューを優先。固定の完了日は設けない。',
    'Review every 4 weeks: Are you catching more C# risks independently? Did you complete one demonstrable art pipeline stage? Shift temporarily toward art near outsourcing milestones, or prioritize review when high-risk code rises. No fixed completion dates.',
  ),
};

export const ALL_TRACKS: RoadmapTrack[] = [WORK_TRACK, OFF_WORK_TRACK];
