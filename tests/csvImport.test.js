import test from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryD1 } from './helpers/d1SqliteAdapter.js';
import {
  previewCsvImport,
  commitCsvImport,
  rollbackCsvImport,
} from '../worker/src/services/csvImportService.js';

test('CSV Import validates malformed prices & foreign keys, preserves non-blank fields, and rolls back cleanly', async () => {
  const db = createInMemoryD1(true);

  // Set existing phone & website on PTP-067 (The Checkpoint) to verify blank CSV cells NEVER overwrite them
  await db
    .prepare("UPDATE venues SET phone = '+8801700000000', website = 'https://www.checkpoint.place/' WHERE venue_id = 'PTP-067'")
    .run();

  const venuesCsv = [
    'venue_id,name,category,subcategory,area,address,latitude,longitude,google_place_id,phone,website,opening_hours,description,price_status,source,last_verified',
    // Row 2: Update PTP-067 description ONLY while leaving phone and website BLANK -> must preserve phone & website!
    'PTP-067,The Checkpoint,gaming,PS5;VR;Swimming,Bashundhara R/A,"House 1/F, Road 2, Block C",,,,,,"Daily 10:00-23:00",Updated gaming & pool lounge,UNKNOWN,https://www.checkpoint.place/,2026-11-26',
    // Row 3: Brand new valid venue insert
    'PTP-900,Test Campus Tea Lounge,food,tea;snacks,Merul Badda,"Pragati Sarani, Merul Badda",23.7721,90.4259,,+8801811111111,,10:00-22:00,Affordable student tea & snacks,VERIFIED,Direct menu check,2026-11-26',
    // Row 4: Invalid latitude (999) -> must be rejected and reported in errorCsv
    'PTP-901,Bad Coord Cafe,food,cafe,Banani,Road 11,999.99,90.40,,,,,Bad row,UNKNOWN,,',
  ].join('\n');

  const preview = await previewCsvImport(db, 'venues', venuesCsv);
  assert.equal(preview.insertCount, 1);
  assert.equal(preview.updateCount, 1);
  assert.equal(preview.rejectedCount, 1);
  assert.match(preview.errorCsv, /PTP-901/);

  const updateAction = preview.previewActions.find((a) => a.recordId === 'PTP-067');
  assert.ok(updateAction.preservedFields.includes('phone'));
  assert.ok(updateAction.preservedFields.includes('website'));

  // Commit batch
  const committed = await commitCsvImport(db, 'venues', venuesCsv, 'venues_batch.csv', 'qa@sajiid.me');
  assert.ok(committed.batchId.startsWith('IMP-'));

  const checkpointAfter = await db.prepare("SELECT * FROM venues WHERE venue_id = 'PTP-067'").first();
  assert.equal(checkpointAfter.phone, '+8801700000000'); // Preserved!
  assert.equal(checkpointAfter.website, 'https://www.checkpoint.place/'); // Preserved!
  assert.equal(checkpointAfter.opening_hours, 'Daily 10:00-23:00'); // Updated!

  const insertedVenue = await db.prepare("SELECT * FROM venues WHERE venue_id = 'PTP-900'").first();
  assert.equal(insertedVenue.name, 'Test Campus Tea Lounge');

  // Foreign key & malformed price check on menu_items
  const badMenuCsv = [
    'item_id,venue_id,item_name,category,price,currency,serving_size,description,price_status,source,last_verified',
    'M-BAD-FK,NON-EXISTENT-VENUE,Ghost Burger,Burger,250,BDT,1 person,,VERIFIED,,2026-11-26',
    'M-BAD-PRICE,PTP-900,Broken Price Tea,Tea,NOT_A_NUMBER,BDT,1 cup,,VERIFIED,,2026-11-26',
    'M-GOOD-1,PTP-900,Masala Milk Tea,Tea,40,BDT,1 cup,Fresh milk tea,VERIFIED,Menu card,2026-11-26',
  ].join('\n');

  const menuCommit = await commitCsvImport(db, 'menu_items', badMenuCsv, 'menus.csv', 'qa@sajiid.me');
  assert.equal(menuCommit.insertCount, 1);
  assert.equal(menuCommit.rejectedCount, 2);

  // Verify venue minimum spend automatically recomputed to ৳40!
  const recomputedVenue = await db.prepare("SELECT computed_min_spend_bdt, price_status FROM venues WHERE venue_id = 'PTP-900'").first();
  assert.equal(recomputedVenue.computed_min_spend_bdt, 40);
  assert.equal(recomputedVenue.price_status, 'VERIFIED');

  // Roll back menu batch first, then venue batch -> verify exact restoration!
  await rollbackCsvImport(db, menuCommit.batchId);
  await rollbackCsvImport(db, committed.batchId);

  const rolledBackNew = await db.prepare("SELECT * FROM venues WHERE venue_id = 'PTP-900'").first();
  assert.equal(rolledBackNew, null);

  const checkpointRestored = await db.prepare("SELECT * FROM venues WHERE venue_id = 'PTP-067'").first();
  assert.equal(checkpointRestored.opening_hours, null);
  assert.equal(checkpointRestored.phone, '+8801700000000');
});
