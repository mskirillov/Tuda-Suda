CREATE TABLE "Trip" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "city" TEXT,
    "startDate" DATE,
    "endDate" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Trip_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Trip_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "TripPlace" (
    "tripId" TEXT NOT NULL,
    "placeId" TEXT NOT NULL,
    "order" SERIAL NOT NULL,
    "plannedAt" TIMESTAMP(3),
    "note" TEXT,

    CONSTRAINT "TripPlace_pkey" PRIMARY KEY ("tripId", "placeId"),
    CONSTRAINT "TripPlace_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TripPlace_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "Place"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "Trip_userId_createdAt_idx" ON "Trip"("userId", "createdAt");
CREATE INDEX "TripPlace_placeId_idx" ON "TripPlace"("placeId");
