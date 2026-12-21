const ENV_PATTERNS = {
  // Preserve the template's comments and spacing when replacing values.
  assignment:
    /^(?<prefix>[\uFEFF \t]*(?:export[ \t]+)?(?<name>[\w.-]+)[ \t]*(?:=|:[ \t]+)(?:[ \t]+(?=[^# \t\r\n]))?)(?<literal>"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`|[^#\r\n]*?)(?=[ \t]*(?:#|$))/gmu,
  escapedLineBreak: /\\[nr]/u,
  valueRequiringQuotes: /^["'`]|[#\r\n]/u,
};

function buildEnvText(templateText: string, literalsByName: ReadonlyMap<string, string>) {
  return templateText.replaceAll(ENV_PATTERNS.assignment, (assignment, prefix: string, name: string) => {
    const literal = literalsByName.get(name);
    return literal === undefined ? assignment : `${prefix}${literal}`;
  });
}

function formatEnvValue(name: string, answer: string) {
  if (!ENV_PATTERNS.valueRequiringQuotes.test(answer) && answer === answer.trim()) return answer;

  const quote = ["'", '`', '"'].find(
    (delimiter) => !answer.includes(delimiter) && (delimiter !== '"' || !ENV_PATTERNS.escapedLineBreak.test(answer)),
  );
  if (!quote) throw new Error(`Cannot write ${name} as a dotenv value.`);
  return `${quote}${answer}${quote}`;
}

function getEnvLiterals(envText: string) {
  const literalsByName = new Map<string, string>();
  for (const { groups } of envText.matchAll(ENV_PATTERNS.assignment)) {
    const { literal, name } = groups ?? {};
    if (name !== undefined && literal !== undefined) literalsByName.set(name, literal);
  }
  return literalsByName;
}

export { buildEnvText, formatEnvValue, getEnvLiterals };
