-- Les pièces rangées par téléphone (03/12) : la table de liaison seule, les pièces, leurs stocks et leur journal ne
-- changent pas.
-- CreateTable
CREATE TABLE "_PartModels" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_PartModels_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_PartModels_B_index" ON "_PartModels"("B");

-- AddForeignKey
ALTER TABLE "_PartModels" ADD CONSTRAINT "_PartModels_A_fkey" FOREIGN KEY ("A") REFERENCES "device_models"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PartModels" ADD CONSTRAINT "_PartModels_B_fkey" FOREIGN KEY ("B") REFERENCES "parts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
