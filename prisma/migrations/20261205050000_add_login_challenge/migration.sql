CREATE TABLE "LoginChallenge" (
    "email" TEXT NOT NULL,
    "digest" TEXT NOT NULL,
    "used" BOOLEAN NOT NULL DEFAULT false,
    "issuedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "LoginChallenge_pkey" PRIMARY KEY ("email")
);
