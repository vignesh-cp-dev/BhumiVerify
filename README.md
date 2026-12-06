# BhumiVerify — Intelligent Land Record Digitization & Validation System

OOM / AAT Mini-Project Prototype (Dept. of CSE, B.M.S. College of Engineering, Bengaluru).

## Key Features (SRS FR-1 to FR-6)
- **FR-1 Record Upload & Input**: Upload `.pdf`, `.png`, `.jpg`, `.json`, `.csv`, or `.txt` land documents (plus corrupt-file rejection testing) or pick from 5 realistic preloaded Karnataka RTC/Mutation scenarios with editable parcel metadata (`District`, `Taluk`, `Village`, `Survey No.`, `Hissa No.`).
- **FR-2 Attribute Extraction & Structuring**: Extracts `Owner Name`, `Survey/Hissa ID`, `Area (Acres)`, `Land Type`, `Mutation Ref`, and `Encumbrance Status` with per-field confidence scores and editable fields while preserving original raw OCR values.
- **FR-3 & FR-4 Validation Engine & GIS Routing**: Evaluates schema completeness, survey/hissa metadata alignment, cross-record `ParcelProfile` lookup, owner continuity, area variance, encumbrance flags, duplicate survey detection, GIS boundary/overlap checks (`GISService`), and `>= 90%` confidence threshold routing (`Verified` vs. `PendingManualReview`).
- **FR-5 Human-in-the-Loop Review Queue**: Side-by-side comparison (`Extracted` vs. `Reference ParcelProfile`), raw OCR document inspection, inline field editing, mandatory review remarks, **Approve & Verify RoR**, and **Reject** (with optional `RESCAN_REQUIRED` tag).
- **FR-6 Records Registry & Chronological Audit Log**: Searchable/filterable records table and immutable audit trail (`Uploaded`, `Extracted`, `Validated`, `Edited`, `Approved`, `Rejected`) persisted in `localStorage`.

## Domain Architecture (`src/domain/`)
- `LandRecord.ts` — Record lifecycle & state machine (`Uploaded -> Validating -> PendingManualReview / Verified / Rejected`)
- `ParcelProfile.ts` — Master cadastral reference registry
- `OCRService.ts` — `ScannedLandDeed`, `ExtractedLandData`, and `OCRService`
- `GISService.ts` — `checkBoundary` & `detectOverlap`
- `ValidationEngine.ts` — Rule evaluation & confidence routing
- `ReviewTask.ts` — `ReviewTask` & `ReviewQueue` prioritization
- `AuditLog.ts` — Append-only `AuditEntry` & `AuditLog`

## Running Locally
```bash
npm install
npm run dev
```
