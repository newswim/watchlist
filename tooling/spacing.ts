import { definePlugin, type ESTree as AST } from "@oxlint/plugins";

type Statement = AST.Program["body"][number];

const declarations = new Set([
  "ClassDeclaration",
  "FunctionDeclaration",
  "TSInterfaceDeclaration",
  "TSTypeAliasDeclaration",
  "TSEnumDeclaration",
  "ExportNamedDeclaration",
  "ExportDefaultDeclaration",
  "ExportAllDeclaration",
]);

function isDeclaration(node: Statement) {
  if (declarations.has(node.type)) return true;
  return (
    node.type === "VariableDeclaration" &&
    node.parent.type === "Program" &&
    node.declarations.some(
      ({ init }) => init?.type === "ArrowFunctionExpression" || init?.type === "FunctionExpression",
    )
  );
}

function separate(previous: Statement, current: Statement) {
  if (previous.type === "ImportDeclaration") return current.type !== "ImportDeclaration";
  return isDeclaration(previous) || isDeclaration(current);
}

export default definePlugin({
  meta: { name: "spacing" },
  rules: {
    declarations: {
      meta: { type: "layout", fixable: "whitespace" },
      create(context) {
        const source = context.sourceCode;

        function check({ body }: AST.Program | AST.BlockStatement | AST.TSModuleBlock) {
          for (let i = 1; i < body.length; i++) {
            const previous = body[i - 1];
            const statement = body[i];
            if (!separate(previous, statement)) continue;
            // Keep documentation with its declaration and trailing comments with their line.
            const first =
              source
                .getCommentsBefore(statement)
                .find((comment) => comment.loc.start.line > previous.loc.end.line) ?? statement;
            const gap = first.loc.start.line - previous.loc.end.line;
            if (gap > 1) continue;
            const start = first.range[0] - (gap ? first.loc.start.column : 0);
            context.report({
              node: statement,
              message: "Separate declarations with a blank line.",
              fix: (fixer) => fixer.insertTextBeforeRange([start, start], gap ? "\n" : "\n\n"),
            });
          }
        }

        return { Program: check, BlockStatement: check, TSModuleBlock: check };
      },
    },
  },
});
