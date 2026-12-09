import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { server } from "./app.mjs";

before(async () => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
});
after(() => server.close());

async function post(body) {
  const url = "http://127.0.0.1:" + server.address().port + "/api/triage";
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
  return [response.status, await response.json()];
}

for (const body of ["", "{", "null", "{}", '{"text":42}', '{"text":""}', '{"text":"   "}']) {
  test("invalid_input " + body, async () => {
    assert.deepEqual(await post(body), [400, { status: "invalid_input" }]);
  });
}

for (const marker of ["[timeout]", "[error]", "[bad-json]", "[bad-topic]", "[empty-draft]"]) {
  test("manual_review " + marker, async () => {
    const response = await post(JSON.stringify({ text: marker }));
    assert.deepEqual(response, [200, { status: "manual_review", topic: null, draft: null }]);
  });
}

for (const [text, topic] of [["Когда доставка?", "delivery"], ["Какая цена?", "pricing"], ["Привет", "other"]]) {
  test("ready " + topic, async () => {
    const [status, data] = await post(JSON.stringify({ text }));
    assert.equal(status, 200);
    assert.equal(data.status, "ready");
    assert.equal(data.topic, topic);
    assert.ok(data.draft.trim());
  });
}
