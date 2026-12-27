-- CreateTable
CREATE TABLE "Section" (
    "key" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "hidden" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Section_pkey" PRIMARY KEY ("key")
);

-- The Sections are a fixed set, so they are part of the schema rather than the seed.
INSERT INTO "Section" ("key", "position") VALUES
    ('current-roles', 0),
    ('other-roles', 1),
    ('personal-projects', 2),
    ('skills', 3),
    ('education', 4),
    ('achievements', 5);
