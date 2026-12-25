import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import theme from "../theme";
import PrivacyPage from "./PrivacyPage";
import TermsPage from "./TermsPage";

const pages: Record<string, ReactNode> = {
  "/privacy.html": <PrivacyPage />,
  "/terms.html": <TermsPage />,
};

/**
 * JavaScriptを実行しないクローラーも読めるよう、規約などの本文をHTMLに埋め込む。
 * Googleは、OAuthの同意画面の審査でこれらのページを確認する。
 */
export function prerenderLegalPage(path: string, html: string): string {
  const page = pages[path];
  if (!page) return html;
  const content = renderToString(
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {page}
    </ThemeProvider>
  );
  return html.replace('<div id="root"></div>', () => `<div id="root">${content}</div>`);
}
