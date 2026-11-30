import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

// Expected backend validation must cross the Server Action boundary as data:
// throwing here makes Next replace the useful message in production.
function action(result: Record<string, unknown>) {
  const exports: Record<string, (form: FormData) => Promise<any>> = {};
  const source = readFileSync(new URL("../src/lib/actions/public-finance-payment.ts", import.meta.url), "utf8");
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
    exports,
    require: (name: string) => {
      assert.equal(name, "@/lib/portal/account-mutation");
      return { runPortalAccountMutation: async (operation: string) => { assert.equal(operation, "payment"); return result; } };
    },
  });
  return exports.startPublicFinancialEntryPaymentAction(new FormData());
}

test("portal payment preserves expected validation without a production-redacted exception", async () => {
  const error = "Informe um e-mail no seu perfil antes de prosseguir com o pagamento.";
  const result = await action({ error });
  assert.equal(result.ok, false);
  assert.equal(result.error, error);
  assert.equal("checkoutUrl" in result, false);
});

test("portal payment returns the validated checkout URL on success", async () => {
  const result = await action({ checkoutUrl: "https://checkout.example.test/a" });
  assert.equal(result.ok, true);
  assert.equal(result.checkoutUrl, "https://checkout.example.test/a");
});
