-- CreateTable
CREATE TABLE "PersonalProject" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "hidden" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "PersonalProject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonalProjectLink" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "hidden" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "PersonalProjectLink_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "PersonalProjectLink" ADD CONSTRAINT "PersonalProjectLink_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "PersonalProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
