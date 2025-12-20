import { postprocessCompletion } from "./index";

describe("postprocessCompletion - removeBackticks", () => {
  const mockLLM = { model: "test-model" } as any;

  it("should remove first line starting with ``` and last line that is ```", () => {
    const completion =
      "```typescript\nfunction hello() {\n  return 'world';\n}\n```";
    const result = postprocessCompletion({
      completion,
      llm: mockLLM,
      prefix: "",
      suffix: "",
    });
    expect(result).toBe("function hello() {\n  return 'world';\n}");
  });

  it("should remove only first line if it starts with ```", () => {
    const completion = "```javascript\nconst x = 5;\nconsole.log(x);";
    const result = postprocessCompletion({
      completion,
      llm: mockLLM,
      prefix: "",
      suffix: "",
    });
    expect(result).toBe("const x = 5;\nconsole.log(x);");
  });

  it("should remove only last line if it is ```", () => {
    const completion = "const y = 10;\nconsole.log(y);\n```";
    const result = postprocessCompletion({
      completion,
      llm: mockLLM,
      prefix: "",
      suffix: "",
    });
    expect(result).toBe("const y = 10;\nconsole.log(y);");
  });

  it("should not modify completion without backticks", () => {
    const completion = "function test() {\n  return true;\n}";
    const result = postprocessCompletion({
      completion,
      llm: mockLLM,
      prefix: "",
      suffix: "",
    });
    expect(result).toBe("function test() {\n  return true;\n}");
  });

  it("should handle completion with backticks in the middle", () => {
    const completion = "const str = `template ${literal}`;\nconsole.log(str);";
    const result = postprocessCompletion({
      completion,
      llm: mockLLM,
      prefix: "",
      suffix: "",
    });
    expect(result).toBe(
      "const str = `template ${literal}`;\nconsole.log(str);",
    );
  });

  it("should handle first line with leading whitespace before ```", () => {
    const completion = "  ```python\ndef hello():\n  pass\n```";
    const result = postprocessCompletion({
      completion,
      llm: mockLLM,
      prefix: "",
      suffix: "",
    });
    expect(result).toBe("def hello():\n  pass");
  });

  it("should handle last line with whitespace around ```", () => {
    const completion = "```\ncode here\n  ```  ";
    const result = postprocessCompletion({
      completion,
      llm: mockLLM,
      prefix: "",
      suffix: "",
    });
    expect(result).toBe("code here");
  });

  it("should handle single line completion", () => {
    const completion = "const x = 5;";
    const result = postprocessCompletion({
      completion,
      llm: mockLLM,
      prefix: "",
      suffix: "",
    });
    expect(result).toBe("const x = 5;");
  });

  it("should handle empty completion", () => {
    const completion = "";
    const result = postprocessCompletion({
      completion,
      llm: mockLLM,
      prefix: "",
      suffix: "",
    });
    expect(result).toBeUndefined();
  });

  it("should not remove ``` if it's not on its own line at the end", () => {
    const completion = "```typescript\nconst x = 5; // end```";
    const result = postprocessCompletion({
      completion,
      llm: mockLLM,
      prefix: "",
      suffix: "",
    });
    expect(result).toBe("const x = 5; // end```");
  });
});

describe("postprocessCompletion - disableCompletionFiltering", () => {
  const mockLLM = { model: "test-model" } as any;
  const mockLLMWithFilteringDisabled = {
    model: "test-model",
    autocompleteOptions: { disableCompletionFiltering: true },
  } as any;

  describe("rewritesLineAbove check", () => {
    it("should filter out completion that rewrites line above by default", () => {
      const prefix = "function hello() {\n  return 'world';\n";
      const completion = "  return 'world';"; // Very similar to line above
      const result = postprocessCompletion({
        completion,
        llm: mockLLM,
        prefix,
        suffix: "",
      });
      expect(result).toBeUndefined();
    });

    it("should NOT filter out completion that rewrites line above when disableCompletionFiltering is true", () => {
      const prefix = "function hello() {\n  return 'world';\n";
      const completion = "  return 'world';"; // Very similar to line above
      const result = postprocessCompletion({
        completion,
        llm: mockLLMWithFilteringDisabled,
        prefix,
        suffix: "",
      });
      expect(result).toBe("  return 'world';");
    });

    it("should allow diff-style completions with context line when filtering is disabled", () => {
      // This simulates Instinct-style diff completions where the first line is context
      const prefix = "function greet(name) {\n  console.log('Hello');\n";
      const completion = "  console.log('Hello');\n  console.log('Goodbye');";
      // By default this gets filtered because first line matches
      const defaultResult = postprocessCompletion({
        completion,
        llm: mockLLM,
        prefix,
        suffix: "",
      });
      // With filtering disabled, it should pass through
      const filteredResult = postprocessCompletion({
        completion,
        llm: mockLLMWithFilteringDisabled,
        prefix,
        suffix: "",
      });
      expect(defaultResult).toBeUndefined();
      expect(filteredResult).toBe(completion);
    });
  });

  describe("isExtremeRepetition check", () => {
    it("should filter out extremely repetitive completions by default", () => {
      // Create a completion with extreme repetition (same pattern repeated many times)
      const repeatedLine = "  console.log('test');";
      const completion = Array(10).fill(repeatedLine).join("\n");
      const result = postprocessCompletion({
        completion,
        llm: mockLLM,
        prefix: "",
        suffix: "",
      });
      expect(result).toBeUndefined();
    });

    it("should NOT filter out extremely repetitive completions when disableCompletionFiltering is true", () => {
      const repeatedLine = "  console.log('test');";
      const completion = Array(10).fill(repeatedLine).join("\n");
      const result = postprocessCompletion({
        completion,
        llm: mockLLMWithFilteringDisabled,
        prefix: "",
        suffix: "",
      });
      expect(result).toBe(completion);
    });

    it("should allow completions with similar indentation when filtering is disabled", () => {
      // This simulates a case where whitespace matching causes false positives
      const completion = [
        "    ",
        "    const a = 1;",
        "    const b = 2;",
        "    const c = 3;",
        "    const d = 4;",
        "    const e = 5;",
        "    const f = 6;",
      ].join("\n");
      // With filtering disabled, indentation patterns should not cause rejection
      const result = postprocessCompletion({
        completion,
        llm: mockLLMWithFilteringDisabled,
        prefix: "",
        suffix: "",
      });
      expect(result).toBe(completion);
    });
  });
});
