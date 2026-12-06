const INDENT_KEY = 'essaybook.indent';

/** 自动首行缩进：默认开启，关闭后回车不插入全角空格。 */
export function getIndentPreference(): boolean {
  try {
    return localStorage.getItem(INDENT_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setIndentPreference(value: boolean): void {
  try {
    localStorage.setItem(INDENT_KEY, String(value));
  } catch {
    // 隐私模式下 localStorage 可能不可用，忽略即可。
  }
}
