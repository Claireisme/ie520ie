import { spawnSync } from "node:child_process";

const checks = [
  ["Expand Dublin coverage seed", "npm", ["run", "coverage:dublin"]],
  ["Plan Greater Dublin Area expansion", "npm", ["run", "coverage:gda:plan"]],
  ["Select GDA display boundary source", "npm", ["run", "coverage:gda:boundaries"]],
  ["Prepare GDA fallback display boundaries", "npm", ["run", "coverage:gda:fallback-boundaries"]],
  ["Prepare GDA boundary bbox caches", "npm", ["run", "coverage:gda:bbox"]],
  ["Build GDA denominator and overlap prep", "npm", ["run", "coverage:gda:overlaps"]],
  ["Review GDA Garda mapping", "npm", ["run", "coverage:gda:mapping-review"]],
  ["Build GDA CJQ06 score prep", "npm", ["run", "coverage:gda:score-prep"]],
  ["Import CSO crime candidate table registry", "npm", ["run", "data:cso:import"]],
  ["Import area denominator contract", "npm", ["run", "data:denominators:import"]],
  ["Import boundary resource contract", "npm", ["run", "data:boundaries:import"]],
  ["Build Small Area display overlaps", "npm", ["run", "data:small-area:overlap"]],
  ["Build geography crosswalk contract", "npm", ["run", "data:geo:crosswalk"]],
  ["Build Garda Division display overlaps", "npm", ["run", "data:garda:overlap"]],
  ["Audit map coverage geometry", "npm", ["run", "qa:coverage"]],
  ["Review Garda Division code-system mapping", "npm", ["run", "data:garda:mapping-review"]],
  ["Process CJQ06 cached crime signals", "npm", ["run", "data:cso:cjq06:process"]],
  ["Build scoring readiness", "npm", ["run", "scoring:readiness"]],
  ["Generate baseline areas", "npm", ["run", "baseline:generate"]],
  ["Generate baseline v1 scaffold", "npm", ["run", "baseline:v1:generate"]],
  ["Recalculate scores", "npm", ["run", "scores:recalculate"]],
  ["Build score explanations", "npm", ["run", "scores:explain"]],
  ["Publish GDA prototype map layer", "npm", ["run", "coverage:gda:publish"]],
  ["Audit GDA blockers", "npm", ["run", "coverage:gda:blockers"]],
  ["Verify seed/runtime data", "npm", ["run", "seed:verify"]],
  ["TypeScript typecheck", "npm", ["run", "typecheck"]],
  ["Production build", "npm", ["run", "build"]]
];

console.log(
  "Tip: stop `npm run dev` before running validation, because Next dev and build share the .next cache."
);

for (const [label, command, args] of checks) {
  console.log(`\n> ${label}`);
  const result = spawnSync(command, args, {
    stdio: "inherit",
    shell: false
  });

  if (result.status !== 0) {
    console.error(`\nValidation failed: ${label}`);
    process.exit(result.status ?? 1);
  }
}

console.log("\nAll validation checks passed.");
