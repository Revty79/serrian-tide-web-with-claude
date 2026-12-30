-- Plans, prices and allowances approved by the owner in docs/accounts-and-authority.md
-- of the visual reference (3428b1d). Everything here can be changed in Admin.
INSERT INTO "platform"."membership_plan"
  ("id","name","description","position","campaigns","worlds","storage_bytes","publishing","subscribable","monthly_cents","annual_cents") VALUES
  ('player','Player','Free access to play, build Characters and host your own Campaign.',10,1,0,2000000000,false,false,NULL,NULL),
  ('god','G.O.D.','Room for more adventures and a World of your own.',20,3,1,10000000000,false,true,499,4999),
  ('creator','Creator','More room to build, and the ability to publish your creations in the Shop.',30,7,3,25000000000,true,true,999,9999),
  ('ascendant','Ascendant','Complimentary lifetime membership awarded by the Website Owner.',40,NULL,9,50000000000,true,false,NULL,NULL)
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "platform"."hosting_product" ("resource","units","monthly_cents") VALUES
  ('campaigns',1,299),('worlds',1,499),('storage',5000000000,99)
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "platform"."product_category" ("id","name","position") VALUES
  ('worlds','Worlds',10),('adventures','Adventures',20),('series','Adventure Series',30),
  ('maps','Maps & Artwork',40),('characters','Character Expansions',50),('content','Content Packs',60),
  ('books','Books & Handouts',70)
ON CONFLICT DO NOTHING;--> statement-breakpoint
-- null means the owner has not decided yet. Admin shows these as open decisions.
INSERT INTO "platform"."setting" ("key","value") VALUES
  ('store.currency','"USD"'),
  ('store.open','true'),
  ('store.commissionBps','null'),
  ('store.refundWindowDays','null'),
  ('store.refundRemovesAccess','null'),
  ('hosting.enforceLimits','false')
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "platform"."staff_role" ("name","description","permissions") VALUES
  ('Community Moderator','Reviews reports, removes public messages and pauses posting for members who break the rules.','{admin.enter,community.moderate,community.restrict}'),
  ('Store Reviewer','Reviews creator products before they appear in the Shop.','{admin.enter,store.review}'),
  ('Customer Support','Looks up orders and handles refund requests.','{admin.enter,users.read,store.orders,store.refund}')
ON CONFLICT DO NOTHING;
