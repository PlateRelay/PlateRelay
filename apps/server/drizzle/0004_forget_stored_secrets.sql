-- Answers that hold a credential are no longer stored; the ones already there are removed.
DELETE FROM "idempotency_keys" WHERE "route" IN ('createEnrollment', 'rekeyDaemon', 'issuePickupCode');
