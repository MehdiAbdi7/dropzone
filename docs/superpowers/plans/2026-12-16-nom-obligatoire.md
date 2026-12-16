# Nom du client obligatoire : plan

**But :** nom (3 à 80 caractères) et téléphone valide exigés sur la vente au magasin, l'échange, la commande par téléphone et la réparation, dans l'API et dans les formulaires.

**Exécution :** native. Aucune migration. Les fiches sans nom déjà en base restent telles quelles.

1. API : test `tests/clientName.test.ts` (les schémas refusent un nom absent, vide ou de 2 caractères), puis `staffClientName` en `min(3)`, sans valeur de remplacement.
2. Front : tests de `ticket`, `phoneOrder` et `repairsView` inversés d'abord, puis `clientReady`, `ticketProblem`, `repairDraftProblem`, libellés « (facultatif) » retirés.
3. Suites complètes (API sur la base de test locale, front), types, lint, écran.
