// @buttercup/importer loads "csv-parse/lib/sync" (csv-parse 4). csv-parse
// before 7.0.2 lets a crafted CSV header replace object prototypes through
// `columns` (GHSA, node-csv). Version 7 is forced in package.json overrides
// and this maps the old path to its sync parser (same call, same options).
module.exports = require("csv-parse/sync").parse;
