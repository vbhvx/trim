import next from "eslint-config-next/core-web-vitals";

const config = [
  { ignores: [".next/**", "public/**", "next-env.d.ts"] },
  ...next,
  {
    rules: {
      // Pages load data and copy it into form state inside effects. Kept visible, not blocking.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
];

export default config;
