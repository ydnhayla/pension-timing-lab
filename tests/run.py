#!/usr/bin/env python3
"""의존성 없는 테스트 러너: quickjs로 calc.js와 calc.test.js를 실행합니다."""
import pathlib
import sys

import quickjs

root = pathlib.Path(__file__).resolve().parent.parent
calc = (root / "assets/js/calc.js").read_text(encoding="utf-8")
test = (root / "tests/calc.test.js").read_text(encoding="utf-8")

ctx = quickjs.Context()
ctx.add_callable("__log", lambda s: print(s))

prelude = """
var console = { log: function (s) { __log(String(s)); }, warn: function (s) { __log(String(s)); } };
var module = { exports: {} };
var require = function (n) { return module.exports; };
"""

ctx.eval(prelude)
ctx.eval(calc)
try:
    ctx.eval(test)
except Exception as exc:  # noqa: BLE001
    print("\nFAILED:", exc)
    sys.exit(1)
print("\nALL PASS")
