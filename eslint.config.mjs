import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Next 16.5와 함께 들어온 규칙이다. 남은 자리는 '열 때 불러오기'와 '서버 값이 바뀌면
    // 따라가기'인데, 잘 돌고 있는 관리 화면을 규칙 때문에 한꺼번에 다시 쓰지 않는다.
    // 새 코드에서는 경고를 보고 피할 것(마운트 여부는 lib/useMounted.ts).
    rules: { "react-hooks/set-state-in-effect": "warn" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
