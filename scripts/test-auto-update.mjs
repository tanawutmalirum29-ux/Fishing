import assert from "node:assert/strict";
import { createUpdateChecker, RETRY_DELAY } from "../js/auto-update.js";
const a = "a".repeat(64), b = "b".repeat(64), c = "c".repeat(64);
let remote = a, safe = true, clock = 100000, attempt = null, requests = 0;
const reloads = [], notices = [];
const config = {
  current:a, now:() => clock, canReload:() => safe,
  fetchVersion:async () => { requests++; if (remote instanceof Error) throw remote; return remote; },
  notify:message => notices.push(message), reload:version => reloads.push(version),
  lastAttempt:(from,to) => attempt?.from === from && attempt?.to === to ? attempt.at : 0,
  recordAttempt:(from,to,at) => { attempt = {from,to,at}; }
};
const checker = createUpdateChecker(config);
await checker.check();
assert.equal(checker.apply(),false);
remote = new Error("offline"); await checker.check();
assert.equal(checker.pending,null);
remote = "invalid"; await checker.check(); assert.equal(checker.pending,null);
safe = false; remote = b; await checker.check();
assert.equal(checker.pending,b);
assert.equal(checker.apply(),false);
await checker.check(); assert.equal(notices.length,1);
remote = c; await checker.check();
assert.equal(checker.pending,c);
assert.equal(checker.apply(),false);
safe = true;
assert.equal(checker.apply(),true);
assert.deepEqual(reloads,[c]);
assert.equal(checker.apply(),false);
// A stale HTML response cannot repeatedly reload within one minute.
const stale = createUpdateChecker(config);
await stale.check(); assert.equal(stale.apply(),false);
clock += RETRY_DELAY;
assert.equal(stale.apply(),true);
assert.deepEqual(reloads,[c,c]);
// If the deploy rolls back to the running release before it's safe, cancel.
safe = false;
const rollback = createUpdateChecker(config);
await rollback.check(); remote = a; await rollback.check();
safe = true; assert.equal(rollback.apply(),false);
// A development document never starts requesting a deployed version.
const before = requests;
await createUpdateChecker({...config,current:"dev"}).check();
assert.equal(requests,before);
console.log("PASS version polling, offline, defer, dedupe, latest build, rollback and stale-reload cooldown");
