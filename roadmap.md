# PostgreSQL Object Lifecycle Pipeline
- [x] Recheck all 20 pipeline tabs and available controls on desktop/phone in both themes; correct phone navigation, header and button contrast.
- [x] Build catalog snapshots, normalized differences, and guarded SQL generation.
- [x] Add comparison page, column matrix, filters, selection, direction, and exports.
- [x] Add encrypted comparison storage, authenticated apply, dry run, audit, and re-verification.
- [x] Test SQL round trips and regressions using PGlite and real PostgreSQL 17.
- [ ] Verify signed-in compare/history/apply through the UI — blocked by the existing sign-in server having no available bearer verifier configuration; Cloud has no auth users.
- [ ] Production verification of advanced manual-review DDL — requires connected production-like databases and usable sign-in.
- Phase 2 (not implemented): row-data sync, scheduled alerts, CI CLI, migration up/down.