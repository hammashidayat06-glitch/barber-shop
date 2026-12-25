-- CreateTable
CREATE TABLE "BookingItem" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "serviceName" TEXT NOT NULL,
    "unitPrice" INTEGER NOT NULL,
    "unitMins" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "BookingItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BookingItem_bookingId_idx" ON "BookingItem"("bookingId");

-- CreateIndex
CREATE INDEX "BookingItem_serviceId_idx" ON "BookingItem"("serviceId");

-- AddForeignKey
ALTER TABLE "BookingItem" ADD CONSTRAINT "BookingItem_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingItem" ADD CONSTRAINT "BookingItem_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill existing bookings into BookingItem (idempotent)
INSERT INTO "BookingItem" ("id", "bookingId", "serviceId", "serviceName", "unitPrice", "unitMins", "quantity")
SELECT
    'legacy_' || b."id",
    b."id",
    b."serviceId",
    b."serviceName",
    b."priceAtBooking",
    b."minsAtBooking",
    1
FROM "Booking" b
WHERE NOT EXISTS (
    SELECT 1 FROM "BookingItem" bi WHERE bi."bookingId" = b."id"
);
