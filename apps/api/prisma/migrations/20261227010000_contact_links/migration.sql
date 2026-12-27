-- CreateTable
CREATE TABLE "ContactLink" (
    "id" SERIAL NOT NULL,
    "label" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "hidden" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ContactLink_pkey" PRIMARY KEY ("id")
);
