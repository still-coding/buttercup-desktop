// The platform's own fetch: Electron (Node 22+) and React Native both have it.
// Replaces @buttercup/fetch, whose Node build pulls in node-fetch 3 and with it
// the deprecated node-domexception (see the "overrides" in package.json).
// CommonJS, so every bundler and test runner loads it without transforming.
const root = globalThis;
exports.fetch = (...args) => root.fetch(...args);
exports.Headers = root.Headers;
exports.Request = root.Request;
exports.Response = root.Response;
