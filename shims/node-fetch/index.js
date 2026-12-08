// See package.json: the platform's own fetch in place of node-fetch 3
const root = globalThis;
const fetch = (...args) => root.fetch(...args);
module.exports = fetch;
module.exports.default = fetch;
module.exports.fetch = fetch;
module.exports.Headers = root.Headers;
module.exports.Request = root.Request;
module.exports.Response = root.Response;
