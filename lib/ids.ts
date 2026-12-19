import crypto from "node:crypto";

/** A new random id (UUID v4), used as the primary key of every record. */
export const newId = () => crypto.randomUUID();
