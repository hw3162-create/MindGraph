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
