(() => {
  const { normalizeBank, saveImportedBank, loadImportedBanks, removeImportedBank, purgeBankProgress, topicIdOf, topicNameOf, EXAM_TYPES } = window.BankStore;
  const LANG_KEY = "ccarf-language";
  const BANK_KEY = "ccarf-active-bank";

  const SAMPLE = {
    name: { en: "Sample practice set", ja: "サンプル問題集", zh: "示例题库" },
    domains: [
      { id: "basics", en: "Basics", ja: "基礎", zh: "基础" },
      { id: "advanced", en: "Advanced", ja: "応用", zh: "进阶" }
    ],
    questions: [
      {
        id: 1,
        domain: "basics",
        prompt: { en: "Which option is correct?", ja: "正しい選択肢はどれですか？", zh: "哪个选项是正确的？" },
        options: [{ en: "No" }, { en: "Yes", ja: "はい", zh: "是" }, { en: "Maybe" }],
        answer: "B",
        explanation: { en: "Option B is correct.", ja: "正解はBです。", zh: "正确答案是 B。" }
      },
      {
        id: 2,
        domain: "basics",
        prompt: "Plain strings are also accepted for prompts and options.",
        options: ["True", "False"],
        answer: 0,
        explanation: "Answer 0 means the first option."
      },
      {
        id: 3,
        domain: "advanced",
        prompt: { en: "Pick D for this question.", ja: "この問題の答えはDです。" },
        options: [{ en: "A" }, { en: "B" }, { en: "C" }, { en: "D" }],
        answer: "D",
        explanation: { en: "Option D is correct." }
      }
    ]
  };
  const SAMPLE_TEXT = JSON.stringify(SAMPLE, null, 2);

  const FIELDS = [
    { field: "name", req: "optional", desc: { ja: "問題集の名前。文字列、または en / ja / zh を持つオブジェクト。省略時はファイル名。", en: "Name of the bank. A string, or an object with en / ja / zh. Defaults to the file name.", zh: "题库名称。字符串，或包含 en / ja / zh 的对象。省略时使用文件名。" } },
    { field: "domains", req: "optional", desc: { ja: "領域の一覧 [{ id, en, ja?, zh? }]。省略時は各問題の category を領域名にします。", en: "List of domains [{ id, en, ja?, zh? }]. If omitted, each question's category is used as its domain name.", zh: "领域列表 [{ id, en, ja?, zh? }]。省略时使用各题的 category 作为领域名。" } },
    { field: "questions[].id", req: "required", desc: { ja: "問題番号。問題集の中で一意にしてください（進捗の管理に使います）。", en: "Question number. Must be unique within the bank (progress is tracked by it).", zh: "题号。在同一题库内必须唯一（做题进度按此记录）。" } },
    { field: "questions[].domain", req: "required", desc: { ja: "その問題が属する領域のID。", en: "ID of the domain this question belongs to.", zh: "该题所属领域的 ID。" } },
    { field: "questions[].category", req: "optional", desc: { ja: "領域名。domains を省略したときに領域の表示名として使います。", en: "Display name of the domain. Used when domains is omitted.", zh: "领域名称。省略 domains 时用作领域的显示名。" } },
    { field: "questions[].prompt", req: "required", desc: { ja: "問題文。文字列、または en / ja / zh のオブジェクト。en は必須。", en: "Question text. A string, or an object with en / ja / zh. en is required.", zh: "题干。字符串，或 en / ja / zh 对象。en 必填。" } },
    { field: "questions[].options", req: "required", desc: { ja: "選択肢の配列（2つ以上）。各要素は文字列、または en / ja / zh のオブジェクト。", en: "Array of choices (at least 2). Each item is a string, or an object with en / ja / zh.", zh: "选项数组（至少 2 个）。每项为字符串，或 en / ja / zh 对象。" } },
    { field: "questions[].answer", req: "required", desc: { ja: "正解。\"A\"、\"B\" などの文字、または 0 から始まる番号（0 は最初の選択肢）。", en: "Correct choice: a letter such as \"A\" or \"B\", or a 0-based index (0 is the first choice).", zh: "正确答案：\"A\"、\"B\" 等字母，或从 0 开始的序号（0 为第一个选项）。" } },
    { field: "questions[].explanation", req: "optional", desc: { ja: "解説。文字列、または en / ja / zh のオブジェクト。", en: "Explanation. A string, or an object with en / ja / zh.", zh: "解析。字符串，或 en / ja / zh 对象。" } },
    { field: "questions[].tags", req: "optional", desc: { ja: "知識点タグの配列（最大5個）。弱点分析と自動出題に使います。", en: "Array of knowledge-point tags (up to 5), used by the weak-point analysis.", zh: "知识点标签数组（最多 5 个），用于薄弱点分析和自动出题。" } }
  ];

  const T = {
    ja: {
      eyebrow: "問題集の管理", title: "問題集をインポート", lead: "JSONファイルから問題集を取り込みます。取り込む前に内容を確認できます。",
      pickHeading: "ファイルを選ぶ", dropText: "JSONファイルをここにドラッグするか、ボタンから選んでください。", pickButton: "ファイルを選択",
      savedHeading: "取り込み済みの問題集", savedHint: "問題集を削除すると、その問題集の進捗もすべて消去されます。", openPractice: "練習画面を開く →",
      formatHeading: "ファイルの形式", formatIntro: "ファイルは JSON 形式で、トップレベルに questions（問題の配列）が必要です。問題の配列だけのファイルも取り込めます。",
      colField: "項目", colRequired: "必須", colDesc: "内容", reqRequired: "必須", reqOptional: "任意", formatNote: "各テキスト項目は、文字列でも { \"en\": \"...\", \"ja\": \"...\", \"zh\": \"...\" } の形でも書けます。日本語・中国語が無い場合は英語を表示します。",
      sampleHeading: "サンプル", sampleIntro: "このまま保存して試せる例です。内容をコピーして書き換えると、自分の問題集を作れます。",
      copySample: "コピー", copied: "コピーしました", copyFailed: "コピーできませんでした", downloadSample: "sample-bank.json をダウンロード",
      previewName: "問題集名", previewQuestions: "問題数", previewDomains: "領域", saveBank: "この問題集を保存して選択", cancel: "キャンセル",
      saved: "保存しました。練習画面でこの問題集が選択されています。", savedToBanks: "banks/ に自動保存しました（{n}問）。練習画面でこの問題集が選択されています。", banksSkipped: "配点などの警告があるため banks/ には書き込まず、このブラウザーにだけ保存しました：", importFailed: "取り込めませんでした：", notJson: "JSONとして読み込めません：",
      deleteBank: "削除", deleteConfirm: "この問題集と、保存された進捗をすべて削除しますか？", noBanks: "取り込み済みの問題集はありません。",
      n2Heading: "JLPT N2 形式（type: jlpt-n2）", n2Intro: "N2 の過去問は、大問・文章・配点を含むこの形式で取り込みます。取り込むと、大問タブ・文章表示・3科目の採点・聴解の一括確認が使えます。", n2SampleHeading: "N2 サンプル", n2SampleIntro: "各種類の問題を1つずつ含む最小の例です。", n2DownloadSample: "n2-sample.json をダウンロード", n2PromptHeading: "AI 用の指示文", n2PromptIntro: "過去問のPDFとこの指示文をAIに渡すと、この形式のJSONを作らせることができます。", n2CopyPrompt: "指示文をコピー", previewType: "形式", previewWarnings: "確認してください", active: "選択中", questionsUnit: "問", footer: "問題集のインポート", saveFailed: "保存できませんでした。このブラウザーでは問題集を保存できない可能性があります。"
    },
    en: {
      eyebrow: "Manage question banks", title: "Import a question bank", lead: "Load a question bank from a JSON file. You can review it before saving.",
      pickHeading: "Choose a file", dropText: "Drag a JSON file here, or choose one with the button.", pickButton: "Choose file",
      savedHeading: "Imported question banks", savedHint: "Deleting a bank also removes all progress saved for it.", openPractice: "Open practice →",
      formatHeading: "File format", formatIntro: "The file is JSON and needs a top-level \"questions\" array. A file that is only an array of questions is also accepted.",
      colField: "Field", colRequired: "Required", colDesc: "Description", reqRequired: "Required", reqOptional: "Optional", formatNote: "Text fields can be a string or an object such as { \"en\": \"...\", \"ja\": \"...\", \"zh\": \"...\" }. Missing languages fall back to English.",
      sampleHeading: "Sample", sampleIntro: "An example you can save and try as it is. Copy it and edit it to make your own bank.",
      copySample: "Copy", copied: "Copied", copyFailed: "Could not copy", downloadSample: "Download sample-bank.json",
      previewName: "Bank name", previewQuestions: "Questions", previewDomains: "Domains", saveBank: "Save and select this bank", cancel: "Cancel",
      saved: "Saved. This bank is now selected in the practice screen.", savedToBanks: "Saved to banks/ automatically ({n} questions). This bank is now selected in the practice screen.", banksSkipped: "Not written to banks/ because of the warnings below; saved in this browser only:", importFailed: "Import failed:", notJson: "Not valid JSON:",
      deleteBank: "Delete", deleteConfirm: "Delete this bank and all progress saved for it?", noBanks: "No imported question banks yet.",
      n2Heading: "JLPT N2 format (type: jlpt-n2)", n2Intro: "Import N2 past papers in this format (problems, passages, points). You get problem tabs, passage display, three-section scoring and batch confirmation for listening.", n2SampleHeading: "N2 sample", n2SampleIntro: "A minimal example with one question of each kind.", n2DownloadSample: "Download n2-sample.json", n2PromptHeading: "Instructions for an AI", n2PromptIntro: "Give the past-paper PDFs and this text to an AI to have it produce JSON in this format.", n2CopyPrompt: "Copy instructions", previewType: "Format", previewWarnings: "Please check", active: "Selected", questionsUnit: "questions", footer: "Question bank import", saveFailed: "Could not save. This browser may not support storing question banks."
    },
    zh: {
      eyebrow: "题库管理", title: "导入题库", lead: "从 JSON 文件导入题库。保存前可以先检查内容。",
      pickHeading: "选择文件", dropText: "将 JSON 文件拖到这里，或使用按钮选择。", pickButton: "选择文件",
      savedHeading: "已导入的题库", savedHint: "删除题库时，该题库保存的全部做题进度也会被清除。", openPractice: "打开练习画面 →",
      formatHeading: "文件格式", formatIntro: "文件为 JSON 格式，顶层需要 questions（题目数组）。只包含题目数组的文件也可以导入。",
      colField: "字段", colRequired: "是否必填", colDesc: "说明", reqRequired: "必填", reqOptional: "可选", formatNote: "文本字段可以写成字符串，也可以写成 { \"en\": \"...\", \"ja\": \"...\", \"zh\": \"...\" } 的形式。缺少的语言会显示英文。",
      sampleHeading: "示例", sampleIntro: "可直接保存试用的示例。复制后修改内容，即可制作自己的题库。",
      copySample: "复制", copied: "已复制", copyFailed: "复制失败", downloadSample: "下载 sample-bank.json",
      previewName: "题库名称", previewQuestions: "题数", previewDomains: "领域", saveBank: "保存并选择此题库", cancel: "取消",
      saved: "已保存。练习画面已选中此题库。", savedToBanks: "已自动保存到 banks/（{n} 题）。练习画面已选中此题库。", banksSkipped: "因以下警告未写入 banks/，仅保存在此浏览器：", importFailed: "导入失败：", notJson: "无法作为 JSON 读取：",
      deleteBank: "删除", deleteConfirm: "确定删除此题库及其保存的全部进度吗？", noBanks: "还没有导入的题库。",
      n2Heading: "JLPT N2 格式（type: jlpt-n2）", n2Intro: "N2 真题用这种格式导入（含大题、文章、配点）。导入后可使用大题 tab、文章显示、三科目评分和听解统一确认。", n2SampleHeading: "N2 示例", n2SampleIntro: "每种题型各一道的最小示例。", n2DownloadSample: "下载 n2-sample.json", n2PromptHeading: "给 AI 的指示文", n2PromptIntro: "把真题 PDF 和这段文字交给 AI，就能让它生成这种格式的 JSON。", n2CopyPrompt: "复制指示文", previewType: "格式", previewWarnings: "请确认", active: "当前选择", questionsUnit: "题", footer: "题库导入", saveFailed: "无法保存。此浏览器可能不支持保存题库。"
    }
  };

  const GENERIC_PROMPT = [
    "请把我提供的题目（试卷 + 答案/解析）整理成一个 JSON 文件，只输出 JSON 本身，不要任何说明文字。",
    "",
    "【格式】",
    "顶层：{ \"name\": \"题库名称\", \"topic\": \"主题名称（可省略）\", \"domains\": [ ... ], \"questions\": [ ... ] }",
    "- topic：同一主题下的题库共用错题本和收藏。省略时归入「自作の問題集」。不要用 JLPT N2、J.TEST、CCAR-F（已被占用）。",
    "- domains：领域列表 [ { \"id\": \"grammar\", \"en\": \"Grammar\", \"ja\": \"文法\", \"zh\": \"语法\" } ]，可省略（省略时用各题的 category 作为领域名）。",
    "每道题：{ \"id\": 题库内唯一的编号, \"domain\": \"领域 id\", \"category\": \"领域名（可省略）\", \"prompt\": \"题干\", \"options\": [\"选项1\",\"选项2\",...], \"answer\": \"B\", \"explanation\": \"解析\" }",
    "",
    "【规则】",
    "1. 严格照原文，不要改写、缩写或补充。选项至少 2 个。",
    "2. answer 写正确选项的字母（\"A\"、\"B\"…），或从 0 开始的序号（0 表示第一个选项）。",
    "3. prompt、options、explanation 可以是普通字符串，也可以是 { \"en\": \"...\", \"ja\": \"...\", \"zh\": \"...\" }。只有一种语言的题库直接写字符串即可；写对象时 en 必填，缺少的语言会显示英文。",
    "4. 字符串里可用 <u>下划线</u>、<ruby>漢字<rt>よみ</rt></ruby>、<sup>、<b>、表格 <table class=\"source-table\">。",
    "5. 需要看图才能答的题，在对应位置写 {img:banks/<题库文件夹>/img/<文件名>.png}（只能是站内相对路径，png/jpg/gif/webp；不要写 http:// 或 ..）。图片由我另行放入。",
    "6. 答案必须来自答案页；对不上的题，answer 填你的最佳判断，并在 explanation 里写「（要確認）」。",
    "",
    "【样例】",
    SAMPLE_TEXT
  ].join("\n");

  const TABS = [
    { id: "jlpt-n2", label: { ja: "JLPT N2", en: "JLPT N2", zh: "JLPT N2" }, format: window.N2_FORMAT, file: "n2-sample.json" },
    { id: "jtest", label: { ja: "J.TEST", en: "J.TEST", zh: "J.TEST" }, format: window.JTEST_FORMAT, file: "jtest-sample.json" },
    { id: "generic", label: { ja: "汎用（自作）", en: "Generic (custom)", zh: "通用（自制）" }, format: { fields: FIELDS, sample: SAMPLE_TEXT, prompt: GENERIC_PROMPT }, file: "sample-bank.json" }
  ];
  const TAB_KEY = "ccarf-import-tab";
  let activeTab = TABS.some((tab) => tab.id === localStorage.getItem(TAB_KEY)) ? localStorage.getItem(TAB_KEY) : TABS[0].id;
  if (TABS.some((tab) => tab.id === window.location.hash.slice(1))) activeTab = window.location.hash.slice(1);

  Object.assign(T.ja, {
    tabHeading: "試験の種類（主題）を選ぶ", tabHint: "試験の種類によって問題の形式が違うため、種類ごとに取り込み方が分かれています。選んだ種類の形式説明・サンプル・AI用指示文が下に表示されます。",
    tabTarget: { "jlpt-n2": "JLPT N2 の過去問を取り込みます（主題「JLPT N2」に入り、間違いノートは N2 の全問題集で共通になります）。", jtest: "J.TEST の過去問を取り込みます（主題「J.TEST」に入り、間違いノートは J.TEST の全問題集で共通になります）。", generic: "どの試験にも使える汎用形式です。主題名を決めると、同じ主題の問題集で間違いノートを共用できます。" },
    topicField: "主題名", topicHelp: "同じ主題名の問題集は、間違いノートとお気に入りを共用します。空欄の場合は「自作の問題集」になります。JLPT N2・J.TEST・CCAR-F は専用形式のため使えません。",
    previewTopic: "主題", wrongType: "このファイルは「{found}」形式です。上のタブを「{found}」に切り替えてから取り込んでください。",
    promptHeading: "AI 用の指示文", promptIntro: "試験問題のPDFとこの指示文をAIに渡すと、この形式のJSONを作らせることができます。", copyPrompt: "指示文をコピー", downloadFile: "{file} をダウンロード",
    jtestHeading: "J.TEST 形式（type: jtest）", jtestIntro: "J.TEST の過去問は、大問・文章・配点・画像を含むこの形式で取り込みます。読解・記述（500点）と聴解（500点）の2科目で、選択式の問題に対応しています。画像は {img:パス} と書き、画像ファイルは banks/jtest-<回>/img/ に置いてください（GitHub に一緒にコミットします）。",
    topicHeadingSaved: "主題"
  });
  Object.assign(T.en, {
    tabHeading: "Choose the exam type (topic)", tabHint: "Each exam type has its own question format, so each has its own import. The format guide, sample and AI instructions for the selected type are shown below.",
    tabTarget: { "jlpt-n2": "Import JLPT N2 past papers (stored under the topic “JLPT N2”; the wrong-answer notebook is shared by all N2 banks).", jtest: "Import J.TEST past papers (stored under the topic “J.TEST”; the wrong-answer notebook is shared by all J.TEST banks).", generic: "A generic format for any exam. Give a topic name and every bank with the same topic shares one wrong-answer notebook." },
    topicField: "Topic name", topicHelp: "Banks with the same topic name share the wrong-answer notebook and favorites. If left empty, “Custom banks” is used. JLPT N2, J.TEST and CCAR-F are reserved for their own formats.",
    previewTopic: "Topic", wrongType: "This file is in the “{found}” format. Switch to the “{found}” tab above and import it again.",
    promptHeading: "Instructions for an AI", promptIntro: "Give the exam PDFs and this text to an AI to have it produce JSON in this format.", copyPrompt: "Copy instructions", downloadFile: "Download {file}",
    jtestHeading: "J.TEST format (type: jtest)", jtestIntro: "Import J.TEST past papers in this format (problem groups, passages, points, images). It has two sections, Reading & Writing (500 points) and Listening (500 points), and supports multiple-choice questions. Write images as {img:path} and put the image files in banks/jtest-<n>/img/ (commit them to GitHub together).",
    topicHeadingSaved: "Topic"
  });
  Object.assign(T.zh, {
    tabHeading: "选择考试类型（主题）", tabHint: "不同考试的题型不一样，所以按类型分开导入。下面会显示所选类型的格式说明、样例和给 AI 的指示文。",
    tabTarget: { "jlpt-n2": "导入 JLPT N2 真题（归入主题「JLPT N2」，错题本在所有 N2 题库间共用）。", jtest: "导入 J.TEST 真题（归入主题「J.TEST」，错题本在所有 J.TEST 题库间共用）。", generic: "适用于任何考试的通用格式。填写主题名称后，同一主题下的题库共用错题本。" },
    topicField: "主题名称", topicHelp: "主题名称相同的题库共用错题本和收藏。留空则归入「自制题库」。JLPT N2、J.TEST、CCAR-F 有专用格式，不能作为主题名。",
    previewTopic: "主题", wrongType: "此文件是「{found}」格式。请先把上方的 tab 切换到「{found}」再导入。",
    promptHeading: "给 AI 的指示文", promptIntro: "把试卷 PDF 和这段指示文一起交给 AI，就能让它生成这种格式的 JSON。", copyPrompt: "复制指示文", downloadFile: "下载 {file}",
    jtestHeading: "J.TEST 格式（type: jtest）", jtestIntro: "J.TEST 真题用这种格式导入（含大题、文章、配点、图片）。分「读解・记述（500 分）」和「听解（500 分）」两个科目，支持选择题。图片写成 {img:路径}，图片文件放到 banks/jtest-<回数>/img/（和代码一起提交到 GitHub）。",
    topicHeadingSaved: "主题"
  });

  let lang = ["en", "ja", "zh"].includes(localStorage.getItem(LANG_KEY)) ? localStorage.getItem(LANG_KEY) : "ja";
  let pending = null;
  let pendingRaw = null;
  let notice = null;
  const t = (key) => (T[lang] || T.ja)[key] ?? T.en[key] ?? key;
  const pick = (value) => (value && typeof value === "object" ? value[lang] || value.en : value) || "";
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
  const preview = document.getElementById("preview");
  const savedList = document.getElementById("saved-list");

  const tabDoc = () => {
    const tab = TABS.find((item) => item.id === activeTab);
    const titles = { "jlpt-n2": t("n2Heading"), jtest: t("jtestHeading"), generic: t("formatHeading") };
    const intros = { "jlpt-n2": t("n2Intro"), jtest: t("jtestIntro"), generic: t("formatIntro") };
    return { tab, title: titles[tab.id], intro: intros[tab.id], note: tab.id === "generic" ? t("formatNote") : "" };
  };

  function renderTabs() {
    document.getElementById("import-tabs").innerHTML = TABS.map((tab) => `<button class="import-tab ${tab.id === activeTab ? "is-active" : ""}" type="button" role="tab" aria-selected="${tab.id === activeTab}" data-tab="${tab.id}">${esc(tab.label[lang] || tab.label.en)}</button>`).join("");
    document.querySelectorAll("[data-tab]").forEach((button) => button.addEventListener("click", () => {
      activeTab = button.dataset.tab;
      localStorage.setItem(TAB_KEY, activeTab);
      pending = null; pendingRaw = null; notice = null;
      applyStaticText();
      renderPreview();
    }));
  }

  function applyStaticText() {
    document.documentElement.lang = lang === "ja" ? "ja" : lang === "zh" ? "zh-CN" : "en";
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll(".language-button").forEach((button) => button.classList.toggle("is-active", button.dataset.lang === lang));
    renderTabs();
    const { tab, title, intro, note } = tabDoc();
    document.getElementById("tab-target").textContent = T[lang].tabTarget[tab.id];
    document.getElementById("topic-field").hidden = tab.id !== "generic";
    document.getElementById("topic-input").placeholder = topicNameOf("general")[lang] || "";
    document.getElementById("format-title").textContent = title;
    document.getElementById("format-intro").textContent = intro;
    document.getElementById("format-note").textContent = note;
    document.getElementById("format-note").hidden = !note;
    document.getElementById("format-rows").innerHTML = tab.format.fields.map((item) => `
      <tr>
        <td><code>${esc(item.field)}</code></td>
        <td><span class="req-pill ${item.req === "required" ? "is-required" : ""}">${item.req === "required" ? t("reqRequired") : item.req === "optional" ? t("reqOptional") : esc(item.req)}</span></td>
        <td>${esc(item.desc[lang] || item.desc.en)}</td>
      </tr>`).join("");
    document.getElementById("sample-code").textContent = tab.format.sample;
    document.getElementById("prompt-code").textContent = tab.format.prompt;
    document.getElementById("download-sample").textContent = t("downloadFile").replace("{file}", tab.file);
  }

  function renderNotice() {
    if (!notice) return "";
    return `<p class="workspace-notice ${notice.error ? "is-error" : "is-ok"}">${esc(notice.text)}</p>`;
  }

  function renderPreview() {
    if (!pending) {
      preview.innerHTML = renderNotice();
      return;
    }
    const domains = pending.domains.map((item) => `<li>${esc(pick(item))} <span class="topic-pill">${item.weight}${esc(t("questionsUnit"))}</span></li>`).join("");
    preview.innerHTML = `
      <div class="preview-box">
        <dl class="preview-facts">
          <div><dt>${esc(t("previewName"))}</dt><dd>${esc(pick(pending.name))}</dd></div>
          <div><dt>${esc(t("previewQuestions"))}</dt><dd>${pending.questions.length}</dd></div>
          ${pending.type ? `<div><dt>${esc(t("previewType"))}</dt><dd>${esc(EXAM_TYPES[pending.type]?.label || pending.type)}</dd></div>` : ""}
          <div><dt>${esc(t("previewTopic"))}</dt><dd>${esc(pick(topicNameOf(topicIdOf(pending))))}</dd></div>
        </dl>
        ${pending.warnings?.length ? `<p class="preview-label">${esc(t("previewWarnings"))}</p><ul class="preview-domains">${pending.warnings.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>` : ""}
        <p class="preview-label">${esc(t("previewDomains"))}</p>
        <ul class="preview-domains">${domains}</ul>
        <p class="preview-sample">${esc(pick(pending.questions[0].prompt).replace(/\{img:[^{}]*\}/g, "🖼").replace(/<[^>]+>/g, ""))}</p>
        <div class="workspace-row">
          <button class="btn btn-primary btn-small" id="save-bank" type="button">${esc(t("saveBank"))}</button>
          ${window.CloudSync?.enabled() ? `<button class="btn btn-secondary btn-small" id="upload-cloud" type="button">☁ 保存＋クラウドにも保存 / 同时存到云端</button>` : ""}
          <button class="btn btn-quiet btn-small" id="cancel-bank" type="button">${esc(t("cancel"))}</button>
        </div>
      </div>`;
    document.getElementById("upload-cloud")?.addEventListener("click", async () => {
      const raw = pendingRaw;
      const ok = await window.ImportCloud?.upload(raw, pending);
      if (ok) await saveBank();
    });
    document.getElementById("save-bank").addEventListener("click", saveBank);
    document.getElementById("cancel-bank").addEventListener("click", () => { pending = null; notice = null; renderPreview(); });
  }

  async function renderSaved() {
    let banks = [];
    try {
      banks = await loadImportedBanks();
    } catch {
      savedList.innerHTML = `<p class="empty-note">${esc(t("noBanks"))}</p>`;
      return;
    }
    document.getElementById("topic-list").innerHTML = [...new Set(banks.map(topicIdOf).filter((id) => id.startsWith("custom:")))]
      .map((id) => `<option value="${esc(id.slice(7))}"></option>`).join("");
    const active = localStorage.getItem(BANK_KEY);
    if (!banks.length) {
      savedList.innerHTML = `<p class="empty-note">${esc(t("noBanks"))}</p>`;
      return;
    }
    const order = [...new Set(banks.map(topicIdOf))];
    banks.sort((a, b) => order.indexOf(topicIdOf(a)) - order.indexOf(topicIdOf(b)));
    savedList.innerHTML = banks.map((bank, index) => `${index === 0 || topicIdOf(banks[index - 1]) !== topicIdOf(bank) ? `<div class="saved-topic">${esc(t("topicHeadingSaved"))}: ${esc(pick(topicNameOf(topicIdOf(bank))))}</div>` : ""}
      <div class="saved-row">
        <div class="saved-info">
          <strong>${esc(pick(bank.name))}</strong>
          <span>${bank.questions.length} ${esc(t("questionsUnit"))}${bank.id === active ? ` · <span class="saved-active">${esc(t("active"))}</span>` : ""}</span>
        </div>
        <button class="btn btn-quiet btn-small" type="button" data-delete="${esc(bank.id)}">${esc(t("deleteBank"))}</button>
      </div>`).join("");
    savedList.querySelectorAll("[data-delete]").forEach((button) => button.addEventListener("click", () => deleteBank(button.dataset.delete)));
  }

  async function handleFile(file) {
    notice = null;
    pending = null;
    pendingRaw = null;
    let raw;
    try {
      raw = JSON.parse(await file.text());
    } catch (error) {
      notice = { text: `${t("notJson")} ${error.message}`, error: true };
      return renderPreview();
    }
    const found = raw && !Array.isArray(raw) && EXAM_TYPES[raw.type] ? raw.type : "generic";
    if (found !== activeTab) {
      const foundLabel = TABS.find((tab) => tab.id === found).label[lang];
      notice = { text: t("wrongType").replace(/\{found\}/g, foundLabel), error: true };
      return renderPreview();
    }
    try {
      pending = normalizeBank(raw, file.name, { topic: activeTab === "generic" ? document.getElementById("topic-input").value || undefined : undefined });
      pendingRaw = raw;
      renderPreview();
    } catch (error) {
      notice = { text: `${t("importFailed")} ${error.message}`, error: true };
      renderPreview();
    }
  }

  // With tools/serve.js running, a JLPT N2 or J.TEST bank is written into banks/ and registered in banks/manifest.js.
  async function saveToBanksFolder(raw) {
    try {
      const status = await fetch("/api/status");
      if (!status.ok) return null;
    } catch {
      return null;
    }
    const response = await fetch("/api/save-bank", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ raw }) });
    return { ok: response.ok, ...(await response.json().catch(() => ({}))) };
  }

  async function saveBank() {
    if (!pending) return;
    try {
      let skipped = "";
      if (EXAM_TYPES[pendingRaw?.type]) {
        const result = await saveToBanksFolder(pendingRaw);
        if (result?.ok) {
          localStorage.setItem(BANK_KEY, result.id);
          pending = null;
          pendingRaw = null;
          notice = { text: t("savedToBanks").replace("{n}", result.count), error: false };
          renderPreview();
          renderSaved();
          return;
        }
        if (result) skipped = `${t("banksSkipped")} ${(result.warnings || [result.error]).join(" / ")}`;
      }
      await saveImportedBank(pending);
      localStorage.setItem(BANK_KEY, pending.id);
      pending = null;
      pendingRaw = null;
      notice = { text: skipped ? `${skipped} ${t("saved")}` : t("saved"), error: false };
    } catch {
      notice = { text: t("saveFailed"), error: true };
    }
    renderPreview();
    renderSaved();
  }

  async function deleteBank(id) {
    if (!window.confirm(t("deleteConfirm"))) return;
    let removedName = "";
    try { const found = (await loadImportedBanks()).find((item) => item.id === id); removedName = found ? (typeof found.name === "object" ? found.name.ja || found.name.en || found.name.zh : found.name) : ""; } catch {}
    try {
      await removeImportedBank(id);
    } catch {
      notice = { text: t("saveFailed"), error: true };
      return renderPreview();
    }
    purgeBankProgress(id);
    try { const skip = new Set(JSON.parse(localStorage.getItem("ccarf-cloud-skip") || "[]")); if (removedName) skip.add(removedName); localStorage.setItem("ccarf-cloud-skip", JSON.stringify([...skip])); } catch {}
    if (localStorage.getItem(BANK_KEY) === id) localStorage.removeItem(BANK_KEY);
    notice = null;
    renderSaved();
  }

  const fileInput = document.getElementById("file-input");
  const dropzone = document.getElementById("dropzone");
  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    fileInput.value = "";
    if (file) handleFile(file);
  });
  dropzone.addEventListener("dragover", (event) => { event.preventDefault(); dropzone.classList.add("is-dragover"); });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
  dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    dropzone.classList.remove("is-dragover");
    const file = event.dataTransfer.files[0];
    if (file) handleFile(file);
  });

  const copyText = async (buttonId, value, labelKey) => {
    const button = document.getElementById(buttonId);
    try {
      await navigator.clipboard.writeText(value);
      button.textContent = t("copied");
    } catch {
      button.textContent = t("copyFailed");
    }
    setTimeout(() => { button.textContent = t(labelKey); }, 1500);
  };
  const activeFormat = () => TABS.find((tab) => tab.id === activeTab);
  document.getElementById("copy-sample").addEventListener("click", () => copyText("copy-sample", activeFormat().format.sample, "copySample"));
  document.getElementById("copy-prompt").addEventListener("click", () => copyText("copy-prompt", activeFormat().format.prompt, "copyPrompt"));
  document.getElementById("download-sample").addEventListener("click", () => {
    const tab = activeFormat();
    const url = URL.createObjectURL(new Blob([tab.format.sample], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = tab.file;
    link.click();
    URL.revokeObjectURL(url);
  });

  document.querySelectorAll(".language-button").forEach((button) => button.addEventListener("click", () => {
    lang = button.dataset.lang;
    localStorage.setItem(LANG_KEY, lang);
    applyStaticText();
    renderPreview();
    renderSaved();
  }));

  // Used by import-cloud.js: load a raw bank (downloaded from the cloud or a shared invite) and save it locally like a file import.
  window.ImportApp = {
    async load(raw, fileName) {
      const found = raw && !Array.isArray(raw) && EXAM_TYPES[raw.type] ? raw.type : "generic";
      activeTab = found;
      localStorage.setItem(TAB_KEY, activeTab);
      applyStaticText();
      pending = normalizeBank(raw, fileName, {});
      pendingRaw = raw;
      try { const nm = typeof pending.name === "object" ? pending.name.ja || pending.name.en || pending.name.zh : pending.name; const skip = JSON.parse(localStorage.getItem("ccarf-cloud-skip") || "[]").filter((x) => x !== nm); localStorage.setItem("ccarf-cloud-skip", JSON.stringify(skip)); } catch {}
      await saveBank();
    },
    setNotice(text, error) { notice = { text, error: Boolean(error) }; renderPreview(); },
    refreshSaved: renderSaved
  };

  applyStaticText();
  renderPreview();
  renderSaved();
})();
