/** Phase 0: confirm our book format in Lulu's sandbox. Creates no print job. */
import { BOOK_FORMAT, COVER } from "@/lib/print/format";
import { LULU_SANDBOX, LuluClient } from "@/lib/print/lulu";

const { LULU_CLIENT_KEY: clientKey, LULU_CLIENT_SECRET: clientSecret } = process.env;
if (!clientKey || !clientSecret) {
  console.error("Set LULU_CLIENT_KEY and LULU_CLIENT_SECRET in .env.local, from developers.sandbox.lulu.com");
  process.exit(1);
}

const lulu = new LuluClient({ baseUrl: LULU_SANDBOX, clientKey, clientSecret });
const { podPackageId, pageCount } = BOOK_FORMAT;
const size = await lulu.coverDimensions(podPackageId, pageCount);
const matches = Math.abs(size.width - COVER.width) < 1 && Math.abs(size.height - COVER.height) < 1;
console.log("Cover size (pt):", size, matches ? "matches ours" : `DOES NOT MATCH ours: ${COVER.width} x ${COVER.height}`);
console.log("Quote:", JSON.stringify(await lulu.quote({
  podPackageId, pageCount, shippingOption: "MAIL",
  address: {
    name: "Test Reader", street1: "1600 Pennsylvania Ave NW", city: "Washington", state_code: "DC",
    postcode: "20500", country_code: "US", phone_number: "202-555-0100",
  },
}), null, 2));
