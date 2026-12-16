-- Reassign or remove rows that reference removed WhatsApp values before
-- narrowing the enum types.
UPDATE "Booking" SET "source" = 'PUBLIC' WHERE "source" = 'WHATSAPP';
DELETE FROM "AiSession" WHERE "channel" = 'WHATSAPP';

-- DropTable
DROP TABLE "Message";

-- Drop columns
ALTER TABLE "Tenant" DROP COLUMN "whatsappPhoneNumberId",
DROP COLUMN "whatsappDisplayPhone";
ALTER TABLE "Customer" DROP COLUMN "optOut";

-- Recreate BookingSource without WHATSAPP
ALTER TABLE "Booking" ALTER COLUMN "source" DROP DEFAULT;
CREATE TYPE "BookingSource_new" AS ENUM ('PUBLIC', 'AI', 'DASHBOARD');
ALTER TABLE "Booking" ALTER COLUMN "source" TYPE "BookingSource_new" USING ("source"::text::"BookingSource_new");
ALTER TYPE "BookingSource" RENAME TO "BookingSource_old";
ALTER TYPE "BookingSource_new" RENAME TO "BookingSource";
DROP TYPE "BookingSource_old";
ALTER TABLE "Booking" ALTER COLUMN "source" SET DEFAULT 'PUBLIC';

-- Recreate AiChannel without WHATSAPP
CREATE TYPE "AiChannel_new" AS ENUM ('WEB');
ALTER TABLE "AiSession" ALTER COLUMN "channel" TYPE "AiChannel_new" USING ("channel"::text::"AiChannel_new");
ALTER TYPE "AiChannel" RENAME TO "AiChannel_old";
ALTER TYPE "AiChannel_new" RENAME TO "AiChannel";
DROP TYPE "AiChannel_old";

-- DropType
DROP TYPE "MessageChannel";
DROP TYPE "MessageDirection";
DROP TYPE "MessageStatus";
DROP TYPE "MessageKind";
