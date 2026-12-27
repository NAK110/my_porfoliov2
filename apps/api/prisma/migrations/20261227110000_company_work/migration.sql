-- CreateTable
CREATE TABLE "CompanyWork" (
    "id" SERIAL NOT NULL,
    "roleId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "points" JSONB NOT NULL,
    "links" JSONB NOT NULL,
    "position" INTEGER NOT NULL,
    "hidden" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "CompanyWork_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanyWorkTechnology" (
    "companyWorkId" INTEGER NOT NULL,
    "technologyId" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "CompanyWorkTechnology_pkey" PRIMARY KEY ("companyWorkId","technologyId")
);

-- AddForeignKey
ALTER TABLE "CompanyWork" ADD CONSTRAINT "CompanyWork_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyWorkTechnology" ADD CONSTRAINT "CompanyWorkTechnology_companyWorkId_fkey" FOREIGN KEY ("companyWorkId") REFERENCES "CompanyWork"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyWorkTechnology" ADD CONSTRAINT "CompanyWorkTechnology_technologyId_fkey" FOREIGN KEY ("technologyId") REFERENCES "Technology"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
