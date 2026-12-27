-- CreateTable
CREATE TABLE "Role" (
    "id" SERIAL NOT NULL,
    "organisation" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startMonth" TEXT NOT NULL,
    "endMonth" TEXT,
    "url" TEXT,
    "logo" TEXT,
    "summary" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "hidden" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);
