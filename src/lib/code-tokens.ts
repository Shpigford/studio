// The docs and live playground share the same small set of examples. Keep
// punctuation and whitespace verbatim so selecting a snippet also copies it.
type Kind = "keyword" | "key" | "string" | "number" | "call" | "comment"
type Token = { text: string; kind?: Kind }
export type Language = "js" | "json" | "sh" | "url"

function tokens(source: string, pattern: RegExp, classify: (word: string, after: string) => Kind | undefined) {
  const result: Token[] = []
  let cursor = 0
  for (const match of source.matchAll(pattern)) {
    const start = match.index!
    if (start > cursor) result.push({ text: source.slice(cursor, start) })
    cursor = start + match[0].length
    result.push({ text: match[0], kind: classify(match[0], source.slice(cursor)) })
  }
  if (cursor < source.length) result.push({ text: source.slice(cursor) })
  return result
}

function urlTokens(source: string) {
  return tokens(source, /https?:\/\/[^/\s]+|\{\w+\}|[^/?&=.\s]+/g, (word, after) => {
    if (word.startsWith("http") || word === "v1") return
    if (word === "GET") return "keyword"
    if (after.startsWith("=") || word.startsWith("{")) return "key"
    if (/^\d+$/.test(word)) return "number"
    if (after.startsWith("/") || /^(png|webp|svg|json)$/.test(word)) return "call"
    return "string"
  })
}

function scriptTokens(source: string) {
  return tokens(source, /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/[^\n]*|-?\b\d+(?:\.\d+)?\b|[\w$]+/g, (word, after) => {
    if (word.startsWith("//")) return "comment"
    if (/^\s*:/.test(after)) return "key"
    if (/^["']/.test(word)) return "string"
    if (/^-?\d/.test(word)) return "number"
    if (/^(true|false|null|const|let|await|if|throw|new|return)$/.test(word)) return "keyword"
    if (after.startsWith("(")) return "call"
  })
}

export function codeTokens(source: string, language: Language): Token[] {
  if (language === "url") return urlTokens(source)
  if (language !== "sh") return scriptTokens(source)
  return source.split(/('[^']*'|\s+)/).flatMap((word): Token[] => {
    if (!word) return []
    if (/^'\{/.test(word)) return [{ text: "'" }, ...scriptTokens(word.slice(1, -1)), { text: "'" }]
    if (/^'https?:/.test(word)) return [{ text: "'" }, ...urlTokens(word.slice(1, -1)), { text: "'" }]
    if (word.startsWith("http")) return urlTokens(word)
    if (/^(curl|node|claude)$/.test(word)) return [{ text: word, kind: "keyword" }]
    if (word.startsWith("-")) return [{ text: word, kind: "key" }]
    if (/^\d+$/.test(word)) return [{ text: word, kind: "number" }]
    if (word.endsWith(".mjs")) return [{ text: word, kind: "call" }]
    return [{ text: word, kind: word.trim() ? "string" : undefined }]
  })
}
