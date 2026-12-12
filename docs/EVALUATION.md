# Synthetic evaluation

Only artificial inputs were used. Run `node scripts/evaluate.cjs` offline. With the local service and qwen3.5:9b running, use `node scripts/evaluate.cjs --model` for raw labels and add `--resolve` to apply the evidence and vocabulary rules. These commands send only built-in test strings to the local endpoint.

The fixture combines seven emotion terms with eight templates covering direct statements, negation, sarcasm, quotations, past and present, multiple speakers, uncertainty and changes in feeling. Synonym matching is separately covered in memory.test.js. A positive label is an emotion attributed to the narrator. Exact means the complete expected emotion set matched for that sentence.

| Run | Exact | TP | FP | FN | Unsupported label spans | Failed requests |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Qwen 3.5 9B before postprocessing | 15/56 | 22 | 44 | 20 | 0 | 0 |
| Revised offline rules | 56/56 | 42 | 0 | 0 | 0 | 0 |
| Qwen plus revised rules | 54/56 | 42 | 2 | 0 | 0 | 0 |

The same templates informed rule changes, so this is a regression check with substantial overfitting risk. The offline result is not a general accuracy estimate. Zero unsupported spans means all proposed labels occurred in the input. It does not rule out inaccurate speaker attribution or hallucinated interpretations. An initial live run classified walking as a person. A known-label override and a regression test now cover that example.

21 additional synthetic trigger, relief and ordering phrases produced 21 rule proposals with matching spans and valid endpoints. They check syntax and attribution to text, not causality. The app requires explicit review. The suite does not establish performance on personal journals, clinical suitability or cloud-provider parity.

## RC2 补充样例

使用 `node scripts/evaluate.cjs --holdout` 对另一组 12 条手写虚构句子做离线词表测试，未用这些句子调整抽取规则。逐句情绪集合完全一致 8/12，命中 7 个，误报 4 个，漏报 0 个。样例包含转述、标题、假设和不确定表达。标注来自项目内部，仍需要独立标注者复核。

`npm run models` 在独立的 5195 端口启动测试进程，固定访问本机 Ollama。需要 qwen3.5:9b 和 nomic-embed-text 两个模型。使用 6 个问题检索同一组 6 段中文虚构文本，原词唯一匹配正确 2/6，向量首位正确 2/6。原词命中「加班」「跑步」，向量命中「加班」「好消息」。这是小样本的两种单独信号对照，不能据此推断完整图检索系统的准确率。

据此将向量贡献限制在最多 1 分，且只对词项、标签或图路径已经命中的文章生效。不能单凭向量相似度添加引用。测试也验证了本机兼容端点的结构化标签与流式文本。尚未调用第三方云服务。
