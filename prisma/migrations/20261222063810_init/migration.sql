-- CreateTable
CREATE TABLE "Agent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "skills" TEXT NOT NULL,
    "capacityPoints" INTEGER NOT NULL
);

-- CreateTable
CREATE TABLE "Request" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "priority" INTEGER NOT NULL,
    "skill" TEXT NOT NULL,
    "effortPoints" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL,
    "assignedAgentId" TEXT,
    "unassignedReason" TEXT,
    CONSTRAINT "Request_assignedAgentId_fkey" FOREIGN KEY ("assignedAgentId") REFERENCES "Agent" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
