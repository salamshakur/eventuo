// Prints the exact request body the app sends to Claude, for pasting into Postman.
//   npx tsx scripts/print-claude-request.ts https://example.com/events
import { buildRequest } from "../src/lib/extraction/claude";

const url = process.argv[2] ?? "https://example.com/events";
const request = buildRequest({ name: "Test source", url }, { targetZip: "32801", radiusMiles: 15 });

console.log(JSON.stringify(request, null, 2));
