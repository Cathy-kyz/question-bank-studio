// Format documentation for the J.TEST import (used by import.js).
window.JTEST_FORMAT = {
  sample: "{\n  \"type\": \"jtest\",\n  \"name\": \"J.TEST サンプル 第000回\",\n  \"sections\": [\n    {\n      \"id\": \"reading\",\n      \"problems\": [\n        {\n          \"title\": \"文法語彙問題\",\n          \"instruction\": \"（　）に入れるのに最もよいものを、1・2・3・4から一つ選びなさい。\",\n          \"weight\": 5,\n          \"questions\": [\n            {\n              \"no\": 14,\n              \"prompt\": \"試験に合格（　）がため、不正行為を行った。\",\n              \"options\": [\n                \"せず\",\n                \"せん\",\n                \"しよう\",\n                \"する\"\n              ],\n              \"answer\": 2,\n              \"explanation\": \"「〜んがため」＝「〜するために」。\"\n            }\n          ]\n        },\n        {\n          \"title\": \"読解問題\",\n          \"instruction\": \"次の文章を読んで、後の問いに答えなさい。\",\n          \"weight\": 6,\n          \"passages\": [\n            {\n              \"label\": \"（41）\",\n              \"text\": \"新製品の売れ行きが好調で、生産量を増やすことにした。\\n{img:banks/jtest-000/img/q41.png}\",\n              \"questions\": [\n                {\n                  \"no\": 41,\n                  \"prompt\": \"この会社は何をしますか。\",\n                  \"options\": [\n                    \"生産を減らす\",\n                    \"生産を増やす\",\n                    \"販売をやめる\",\n                    \"値下げする\"\n                  ],\n                  \"answer\": 2,\n                  \"explanation\": \"\"\n                }\n              ]\n            }\n          ]\n        },\n        {\n          \"title\": \"漢字問題A\",\n          \"instruction\": \"次のひらがなの漢字をそれぞれ1・2・3・4の中から1つ選びなさい。\",\n          \"weight\": 4,\n          \"questions\": [\n            {\n              \"no\": 61,\n              \"prompt\": \"会議の資料を<u>くばって</u>おきましょう。\",\n              \"options\": [\n                \"追って\",\n                \"配って\",\n                \"散って\",\n                \"残って\"\n              ],\n              \"answer\": 2,\n              \"explanation\": \"\"\n            }\n          ]\n        }\n      ]\n    },\n    {\n      \"id\": \"listening\",\n      \"problems\": [\n        {\n          \"title\": \"写真問題\",\n          \"instruction\": \"写真を見て、最もよいものを一つ選んでください。\",\n          \"weight\": 5,\n          \"questions\": [\n            {\n              \"no\": 1,\n              \"prompt\": \"{img:banks/jtest-000/img/l01.png}\",\n              \"options\": [\n                \"\",\n                \"\",\n                \"\",\n                \"\"\n              ],\n              \"answer\": 4,\n              \"explanation\": \"\"\n            }\n          ]\n        }\n      ]\n    }\n  ]\n}",
  fields: [
  {
    "field": "type",
    "req": "required",
    "desc": {
      "ja": "必ず \"jtest\" にします。",
      "en": "Must be \"jtest\".",
      "zh": "必须写 \"jtest\"。"
    }
  },
  {
    "field": "name",
    "req": "required",
    "desc": {
      "ja": "問題集の名前。回の番号を含めてください。例：\"J.TEST 第144回\"（保存時の識別に使います）。",
      "en": "Name of the bank. Include the exam number, e.g. \"J.TEST 第144回\" (used to identify the bank when saving).",
      "zh": "题库名称，必须含回数。例：\"J.TEST 第144回\"（保存时用来识别）。"
    }
  },
  {
    "field": "sections[].id",
    "req": "required",
    "desc": {
      "ja": "reading（読解・記述 500点）か listening（聴解 500点）。各1回まで。",
      "en": "reading (読解・記述, 500 points) or listening (聴解, 500 points). Each at most once.",
      "zh": "reading（读解・记述 500分）或 listening（听解 500分），各最多一次。"
    }
  },
  {
    "field": "sections[].problems[].title",
    "req": "required",
    "desc": {
      "ja": "大問の名前。例：\"文法語彙問題\"、\"読解問題\"、\"漢字問題A\"、\"写真問題\"。画面の大問タブになります。",
      "en": "Name of a problem group, e.g. \"文法語彙問題\", \"読解問題\", \"漢字問題A\", \"写真問題\". Shown as a tab.",
      "zh": "大题名称。例：\"文法語彙問題\"、\"読解問題\"、\"漢字問題A\"、\"写真問題\"。会显示为大题 tab。"
    }
  },
  {
    "field": "problems[].instruction",
    "req": "optional",
    "desc": {
      "ja": "試験に印刷されている指示文。",
      "en": "The instruction printed on the paper.",
      "zh": "试卷上印的指示文。"
    }
  },
  {
    "field": "problems[].weight",
    "req": "recommended",
    "desc": {
      "ja": "1問あたりの配点。例：文法語彙 5、読解 6、漢字A 4、聴解（写真）5。省略すると 1点になり警告が出ます。",
      "en": "Points per question, e.g. grammar/vocabulary 5, reading 6, kanji A 4, listening (photo) 5. Defaults to 1 with a warning.",
      "zh": "每题配点。例：文法词汇 5、读解 6、汉字A 4、听解（写真）5。省略则按 1 分并给出警告。"
    }
  },
  {
    "field": "problems[].questions[]",
    "req": "required*",
    "desc": {
      "ja": "1つの文章に属さない問題の配列。文章つきの大問は代わりに passages を使います（* どちらか一方が必須）。",
      "en": "Questions that do not belong to a passage. Problems with a passage use \"passages\" instead (* one of the two is required).",
      "zh": "不属于文章的题目数组。带文章的大题改用 passages（* 二选一）。"
    }
  },
  {
    "field": "problems[].passages[]",
    "req": "required*",
    "desc": {
      "ja": "{ label?, text, questions[] } の配列。text は文章全文（図や表は {img:…}）。",
      "en": "Array of { label?, text, questions[] }. \"text\" is the full passage (use {img:…} for figures and tables).",
      "zh": "{ label?, text, questions[] } 数组。text 为文章全文（图、表用 {img:…}）。"
    }
  },
  {
    "field": "questions[].no",
    "req": "required",
    "desc": {
      "ja": "試験に印刷された問題番号（数字）。読解・記述の中で一意にします。",
      "en": "The question number printed on the paper (a number). Unique within the section.",
      "zh": "试卷上印的题号（数字），在同一科目内唯一。"
    }
  },
  {
    "field": "questions[].prompt",
    "req": "required",
    "desc": {
      "ja": "問題文。聴解で印刷された文字が無い問題は \"\" か、写真だけなら \"{img:…}\"。",
      "en": "Question text. For listening questions with nothing printed use \"\", or \"{img:…}\" for a photo.",
      "zh": "题干。听解中没有印刷文字的题写 \"\"，只有图片则写 \"{img:…}\"。"
    }
  },
  {
    "field": "questions[].options",
    "req": "required",
    "desc": {
      "ja": "選択肢の配列（2〜4個）。聴解で印刷が無い場合は \"\"。選択肢が画像のときは \"{img:…}\"。",
      "en": "Array of choices (2-4). Use \"\" when nothing is printed (listening). Use \"{img:…}\" when a choice is a picture.",
      "zh": "选项数组（2〜4 个）。听解无印刷内容写 \"\"；选项是图片时写 \"{img:…}\"。"
    }
  },
  {
    "field": "questions[].answer",
    "req": "required",
    "desc": {
      "ja": "正解の選択肢番号（1〜4）。0始まりではありません。",
      "en": "Number of the correct choice (1-4), not 0-based.",
      "zh": "正确选项号（1〜4），不是从 0 开始。"
    }
  },
  {
    "field": "questions[].explanation",
    "req": "optional",
    "desc": {
      "ja": "解説・聴解スクリプトなど。",
      "en": "Explanation, listening script, etc.",
      "zh": "解析、听力原文等。"
    }
  },
  {
    "field": "questions[].tags",
    "req": "optional",
    "desc": {
      "ja": "知識点タグの配列（最大5個）。例：[\"文法\", \"〜ざるを得ない\"]。弱点分析と自動出題に使います。",
      "en": "Array of knowledge-point tags (up to 5), e.g. [\"grammar\", \"~zaru wo enai\"]. Used for weak-point analysis and auto practice.",
      "zh": "知识点标签数组（最多 5 个），如 [\"文法\", \"〜ざるを得ない\"]。用于薄弱点分析和自动出题。"
    }
  },
  {
    "field": "{img:パス}",
    "req": "optional",
    "desc": {
      "ja": "prompt・options・text・instruction・explanation の中に書くと画像になります。パスはサイト内の相対パスだけ（例：{img:banks/jtest-144/img/q41.png}）。png/jpg/gif/webp のみ。http:// や .. は使えません。",
      "en": "Put {img:path} in prompt, options, text, instruction or explanation to show an image. Only relative paths inside this site are allowed (e.g. {img:banks/jtest-144/img/q41.png}); png/jpg/gif/webp only. http:// and .. are rejected.",
      "zh": "在 prompt、options、text、instruction、explanation 里写 {img:路径} 即显示图片。只允许站内相对路径（例：{img:banks/jtest-144/img/q41.png}），仅限 png/jpg/gif/webp；不能用 http:// 和 ..。"
    }
  },
  {
    "field": "markup",
    "req": "optional",
    "desc": {
      "ja": "文字列内で <u>下線</u>、{漢字|よみ}（ルビ）、<sup>、<b>、表 <table class=\"source-table\"> が使えます。",
      "en": "Strings may use <u>, {漢字|よみ} (ruby), <sup>, <b> and <table class=\"source-table\">.",
      "zh": "字符串里可用 <u>下划线</u>、{漢字|よみ}（注音）、<sup>、<b>、表格 <table class=\"source-table\">。"
    }
  },
  {
    "field": "対象外",
    "req": "note",
    "desc": {
      "ja": "選択式の問題のみ対応しています。漢字問題B（読みを書く）と記述問題（入力式）は今は含めないでください。",
      "en": "Only multiple-choice questions are supported. Leave out kanji B (writing readings) and the written-answer problems for now.",
      "zh": "目前只支持选择题。汉字问题B（写读音）和记述题（输入式）请暂时不要包含。"
    }
  }
],
  prompt: "请把我提供的 J.TEST 实用日语检定真题（试卷 + 答案/听力原文）整理成一个 JSON 文件，只输出 JSON 本身，不要任何说明文字。\n\n【格式】\n顶层：{ \"type\": \"jtest\", \"name\": \"J.TEST 第144回\", \"sections\": [ ... ] }\nname 里必须含回数（\"第144回\"）。\nsections 里按需包含 2 个科目，id 只能是：\n- \"reading\"：読解・記述（文法語彙問題、読解問題、漢字問題A 等）\n- \"listening\"：聴解（写真問題、聴読解問題、応答問題、会話・説明問題）\n每个科目：{ \"id\": \"...\", \"problems\": [ ... ] }\n每个大题：{ \"title\": \"文法語彙問題\", \"instruction\": \"试卷上印的指示文\", \"weight\": 每题配点, \"questions\": [ ... ] }\n有文章的大题（读解）不写 questions，改写 \"passages\": [ { \"label\": \"（41）\", \"text\": \"文章全文，含注\", \"questions\": [ ... ] } ]。只有一篇文章配多道题时，题目放在这篇文章的 questions 里。\n每道题：{ \"no\": 试卷上印的题号(数字), \"prompt\": \"题干\", \"options\": [\"选项1\",\"选项2\",...], \"answer\": 正确选项号(1〜4), \"explanation\": \"解析或听力原文\", \"tags\": [\"知识点标签（可选，最多5个）\"] }\n\n【规则】\n1. 严格照试卷原文，不要改写、不要缩写、不要补充。文章写全文。\n2. 带下划线的词写成 <u>词</u>；原卷上有注音的汉字写成 {漢字|かんじ}。\n3. 空格写 （　）。\n4. 只做选择题。汉字问题B（写读音）和记述问题（91〜100 这类输入式）一律跳过，不要写进 JSON。\n5. 配点 weight（每题，A〜C レベル）：文法語彙 5 / 読解 6 / 漢字A 4 / 聴解 写真 5 / 聴読解 10 / 応答 10 / 会話・説明 10。以试卷首页或答案页标注的配点为准。\n6. 题号 no 沿用试卷印刷的号码（读解・记述部分 1〜100，听解部分另从 1 开始），同一科目内不能重复。\n7. 图片：凡是不看图就答不了的题（图、表、写真、广告、通知等），在对应位置写 {img:banks/jtest-<回数>/img/<文件名>.png}，例如 {img:banks/jtest-144/img/q41.png}、{img:banks/jtest-144/img/l01.png}。文件名用 q<题号>.png（读解・记述）和 l<题号>.png（听解）。你不需要生成图片，只写路径，图片由我另行放入。路径只能是这种相对路径，不要写 http:// 或 ..。\n8. 听解：试卷上没有印刷文字的题 prompt 写 \"\"（只有写真时写 \"{img:…}\"），options 写 [\"\",\"\",\"\",\"\"]（实际选项数为准）；answer 来自答案页，听力原文放 explanation。\n9. answer 以试卷印刷的选项号（1〜4）为准，不是 0 起始。答案必须来自答案页；答案页缺失或对不上的题，answer 填你的最佳判断，并在 explanation 里写「（要確認）」。\n10. 原卷有明显印刷错误时，保持原样，并在 explanation 末尾另起一行写「（注）原文ママ：……」。\n\n【样例】\n{\n  \"type\": \"jtest\",\n  \"name\": \"J.TEST サンプル 第000回\",\n  \"sections\": [\n    {\n      \"id\": \"reading\",\n      \"problems\": [\n        {\n          \"title\": \"文法語彙問題\",\n          \"instruction\": \"（　）に入れるのに最もよいものを、1・2・3・4から一つ選びなさい。\",\n          \"weight\": 5,\n          \"questions\": [\n            {\n              \"no\": 14,\n              \"prompt\": \"試験に合格（　）がため、不正行為を行った。\",\n              \"options\": [\n                \"せず\",\n                \"せん\",\n                \"しよう\",\n                \"する\"\n              ],\n              \"answer\": 2,\n              \"explanation\": \"「〜んがため」＝「〜するために」。\"\n            }\n          ]\n        },\n        {\n          \"title\": \"読解問題\",\n          \"instruction\": \"次の文章を読んで、後の問いに答えなさい。\",\n          \"weight\": 6,\n          \"passages\": [\n            {\n              \"label\": \"（41）\",\n              \"text\": \"新製品の売れ行きが好調で、生産量を増やすことにした。\\n{img:banks/jtest-000/img/q41.png}\",\n              \"questions\": [\n                {\n                  \"no\": 41,\n                  \"prompt\": \"この会社は何をしますか。\",\n                  \"options\": [\n                    \"生産を減らす\",\n                    \"生産を増やす\",\n                    \"販売をやめる\",\n                    \"値下げする\"\n                  ],\n                  \"answer\": 2,\n                  \"explanation\": \"\"\n                }\n              ]\n            }\n          ]\n        },\n        {\n          \"title\": \"漢字問題A\",\n          \"instruction\": \"次のひらがなの漢字をそれぞれ1・2・3・4の中から1つ選びなさい。\",\n          \"weight\": 4,\n          \"questions\": [\n            {\n              \"no\": 61,\n              \"prompt\": \"会議の資料を<u>くばって</u>おきましょう。\",\n              \"options\": [\n                \"追って\",\n                \"配って\",\n                \"散って\",\n                \"残って\"\n              ],\n              \"answer\": 2,\n              \"explanation\": \"\"\n            }\n          ]\n        }\n      ]\n    },\n    {\n      \"id\": \"listening\",\n      \"problems\": [\n        {\n          \"title\": \"写真問題\",\n          \"instruction\": \"写真を見て、最もよいものを一つ選んでください。\",\n          \"weight\": 5,\n          \"questions\": [\n            {\n              \"no\": 1,\n              \"prompt\": \"{img:banks/jtest-000/img/l01.png}\",\n              \"options\": [\n                \"\",\n                \"\",\n                \"\",\n                \"\"\n              ],\n              \"answer\": 4,\n              \"explanation\": \"\"\n            }\n          ]\n        }\n      ]\n    }\n  ]\n}\n"
};
