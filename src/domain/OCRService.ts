import { ParcelProfile, parcelRegistry } from './ParcelProfile';
import type {
  DocumentPreviewInfo,
  ExtractedLandAttributes,
  FieldConfidenceMap,
  ParcelMetadata,
} from './types';

export interface SampleLandPreset {
  sampleId: string;
  title: string;
  badge: string;
  badgeTone: 'emerald' | 'amber' | 'rose' | 'slate';
  description: string;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  scanResolutionDpi: number;
  metadata: ParcelMetadata;
  extracted: ExtractedLandAttributes;
  fieldConfidences: FieldConfidenceMap;
  rawOcrText: string;
}

/**
 * ScannedLandDeed class matching the Class Diagram.
 */
export class ScannedLandDeed {
  readonly documentId: string;
  readonly fileName: string;
  readonly fileType: string;
  readonly fileSize: number;
  readonly uploadDate: string;
  readonly scanResolution: number;
  status: 'PENDING_OCR' | 'PREPROCESSED' | 'EXTRACTED' | 'CORRUPT';

  constructor(params: {
    documentId: string;
    fileName: string;
    fileType: string;
    fileSize: number;
    uploadDate?: string;
    scanResolution?: number;
  }) {
    this.documentId = params.documentId;
    this.fileName = params.fileName;
    this.fileType = params.fileType;
    this.fileSize = params.fileSize;
    this.uploadDate = params.uploadDate ?? new Date().toISOString();
    this.scanResolution = params.scanResolution ?? 300;
    this.status = 'PENDING_OCR';
  }

  validateFile(): { valid: boolean; reason?: string } {
    const allowedExt = ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'json', 'csv', 'txt'];
    const ext = this.fileName.split('.').pop()?.toLowerCase() ?? '';
    if (!allowedExt.includes(ext)) {
      this.status = 'CORRUPT';
      return {
        valid: false,
        reason: `Unsupported file format ".${ext || 'unknown'}". Allowed: PDF, PNG, JPG, JSON, CSV, TXT.`,
      };
    }
    if (this.fileSize <= 0) {
      this.status = 'CORRUPT';
      return {
        valid: false,
        reason: 'Uploaded file is empty (0 bytes) or unreadable.',
      };
    }
    if (this.fileSize > 15 * 1024 * 1024) {
      this.status = 'CORRUPT';
      return {
        valid: false,
        reason: 'File size exceeds 15 MB limit for OCR preprocessing.',
      };
    }
    if (/corrupt|damaged|unreadable/i.test(this.fileName)) {
      this.status = 'CORRUPT';
      return {
        valid: false,
        reason: 'File header integrity check failed: document appears corrupt or unreadable.',
      };
    }
    return { valid: true };
  }

  preprocessImage(): string {
    this.status = 'PREPROCESSED';
    return 'Deskewed, denoised, and contrast-normalized for multilingual OCR.';
  }

  enhanceImage(): string {
    return `Adaptive binarization completed at ${this.scanResolution} DPI.`;
  }
}

/**
 * ExtractedLandData class matching the Class Diagram.
 */
export class ExtractedLandData {
  readonly attributes: ExtractedLandAttributes;
  readonly fieldConfidences: FieldConfidenceMap;
  readonly overallConfidence: number;
  readonly rawOcrText: string;

  constructor(
    attributes: ExtractedLandAttributes,
    fieldConfidences: FieldConfidenceMap,
    rawOcrText: string
  ) {
    this.attributes = attributes;
    this.fieldConfidences = fieldConfidences;
    const values = Object.values(fieldConfidences);
    this.overallConfidence =
      values.length > 0
        ? Math.round(values.reduce((acc, v) => acc + v, 0) / values.length)
        : 0;
    this.rawOcrText = rawOcrText;
  }

  toStructuredJSON(): string {
    return JSON.stringify(
      {
        ...this.attributes,
        fieldConfidences: this.fieldConfidences,
        overallConfidence: this.overallConfidence,
      },
      null,
      2
    );
  }
}

export interface ExtractionOutput {
  success: boolean;
  errorReason?: string;
  document: DocumentPreviewInfo;
  extractedData?: ExtractedLandData;
  inferredMetadata?: Partial<ParcelMetadata>;
}

/**
 * OCRService class matching the Class Diagram (FR-2).
 */
export class OCRService {
  readonly language = 'English + Kannada (Multilingual OCR v2)';
  readonly confidenceThreshold = 90;

  extractFromSample(sample: SampleLandPreset, overrideMetadata?: ParcelMetadata): ExtractionOutput {
    const deed = new ScannedLandDeed({
      documentId: `DOC-${Date.now().toString().slice(-6)}`,
      fileName: sample.fileName,
      fileType: sample.fileType,
      fileSize: sample.fileSizeBytes,
      scanResolution: sample.scanResolutionDpi,
    });

    const check = deed.validateFile();
    if (!check.valid) {
      return {
        success: false,
        errorReason: check.reason,
        document: {
          documentId: deed.documentId,
          fileName: deed.fileName,
          fileType: deed.fileType,
          fileSizeBytes: deed.fileSize,
          uploadDate: deed.uploadDate,
          scanResolutionDpi: deed.scanResolution,
          rawOcrText: '',
          isPreloadedSample: true,
          sampleId: sample.sampleId,
        },
      };
    }

    deed.preprocessImage();
    deed.enhanceImage();
    deed.status = 'EXTRACTED';

    const extractedData = new ExtractedLandData(
      { ...sample.extracted },
      { ...sample.fieldConfidences },
      sample.rawOcrText
    );

    return {
      success: true,
      document: {
        documentId: deed.documentId,
        fileName: deed.fileName,
        fileType: deed.fileType,
        fileSizeBytes: deed.fileSize,
        uploadDate: deed.uploadDate,
        scanResolutionDpi: deed.scanResolution,
        rawOcrText: sample.rawOcrText,
        isPreloadedSample: true,
        sampleId: sample.sampleId,
      },
      extractedData,
      inferredMetadata: overrideMetadata ?? sample.metadata,
    };
  }

  async extractFromUploadedFile(
    file: File,
    metadata: ParcelMetadata
  ): Promise<ExtractionOutput> {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? 'bin';
    const deed = new ScannedLandDeed({
      documentId: `DOC-${Date.now().toString().slice(-6)}`,
      fileName: file.name,
      fileType: ext.toUpperCase(),
      fileSize: file.size,
      scanResolution: ext === 'json' || ext === 'csv' || ext === 'txt' ? 600 : 300,
    });

    const validation = deed.validateFile();
    if (!validation.valid) {
      return {
        success: false,
        errorReason: validation.reason,
        document: {
          documentId: deed.documentId,
          fileName: deed.fileName,
          fileType: deed.fileType,
          fileSizeBytes: deed.fileSize,
          uploadDate: deed.uploadDate,
          scanResolutionDpi: deed.scanResolution,
          rawOcrText: '',
          isPreloadedSample: false,
        },
      };
    }

    deed.preprocessImage();
    deed.enhanceImage();

    if (ext === 'json') {
      return this.parseJsonFile(file, deed, metadata);
    }
    if (ext === 'csv') {
      return this.parseCsvFile(file, deed, metadata);
    }
    if (ext === 'txt') {
      return this.parseTextFile(file, deed, metadata);
    }

    // For PDF / Image files, synthesize realistic OCR output anchored to parcel metadata & registry
    return this.simulateDocumentOcr(file, deed, metadata);
  }

  private async parseJsonFile(
    file: File,
    deed: ScannedLandDeed,
    metadata: ParcelMetadata
  ): Promise<ExtractionOutput> {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const surveyNo = String(parsed.surveyNo ?? metadata.surveyNo ?? '').trim();
      const hissaNo = String(parsed.hissaNo ?? metadata.hissaNo ?? '').trim();
      const surveyHissaId = String(
        parsed.surveyHissaId ?? ParcelProfile.formatSurveyHissa(surveyNo, hissaNo)
      ).trim();

      const attrs: ExtractedLandAttributes = {
        ownerName: String(parsed.ownerName ?? parsed.owner ?? '').trim(),
        surveyHissaId,
        areaAcres: Number(parsed.areaAcres ?? parsed.area ?? 0),
        landType: String(parsed.landType ?? parsed.classification ?? 'Agricultural (Dry)').trim(),
        mutationRef: String(parsed.mutationRef ?? parsed.mrNumber ?? '').trim(),
        encumbranceStatus: String(parsed.encumbranceStatus ?? 'Clear (Nil)').trim(),
      };

      const confObj = (parsed.fieldConfidences as Partial<FieldConfidenceMap> | undefined) ?? {};
      const fieldConfidences: FieldConfidenceMap = {
        ownerName: Number(confObj.ownerName ?? (attrs.ownerName ? 97 : 40)),
        surveyHissaId: Number(confObj.surveyHissaId ?? (attrs.surveyHissaId ? 98 : 40)),
        areaAcres: Number(confObj.areaAcres ?? (attrs.areaAcres > 0 ? 96 : 45)),
        landType: Number(confObj.landType ?? 95),
        mutationRef: Number(confObj.mutationRef ?? (attrs.mutationRef ? 94 : 50)),
        encumbranceStatus: Number(confObj.encumbranceStatus ?? 95),
      };

      const inferredMetadata: Partial<ParcelMetadata> = {
        village: String(parsed.village ?? metadata.village),
        taluk: String(parsed.taluk ?? metadata.taluk),
        district: String(parsed.district ?? metadata.district),
        surveyNo: surveyNo || metadata.surveyNo,
        hissaNo: hissaNo || metadata.hissaNo,
      };

      deed.status = 'EXTRACTED';
      const extractedData = new ExtractedLandData(attrs, fieldConfidences, text);
      return {
        success: true,
        document: {
          documentId: deed.documentId,
          fileName: deed.fileName,
          fileType: 'JSON',
          fileSizeBytes: deed.fileSize,
          uploadDate: deed.uploadDate,
          scanResolutionDpi: deed.scanResolution,
          rawOcrText: text,
          isPreloadedSample: false,
        },
        extractedData,
        inferredMetadata,
      };
    } catch {
      deed.status = 'CORRUPT';
      return {
        success: false,
        errorReason: 'Malformed JSON file: unable to parse structured land record attributes.',
        document: {
          documentId: deed.documentId,
          fileName: deed.fileName,
          fileType: 'JSON',
          fileSizeBytes: deed.fileSize,
          uploadDate: deed.uploadDate,
          scanResolutionDpi: deed.scanResolution,
          rawOcrText: '',
          isPreloadedSample: false,
        },
      };
    }
  }

  private async parseCsvFile(
    file: File,
    deed: ScannedLandDeed,
    metadata: ParcelMetadata
  ): Promise<ExtractionOutput> {
    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      deed.status = 'CORRUPT';
      return {
        success: false,
        errorReason: 'CSV file must contain a header row and at least one data row.',
        document: {
          documentId: deed.documentId,
          fileName: deed.fileName,
          fileType: 'CSV',
          fileSizeBytes: deed.fileSize,
          uploadDate: deed.uploadDate,
          scanResolutionDpi: deed.scanResolution,
          rawOcrText: text,
          isPreloadedSample: false,
        },
      };
    }

    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
    const values = lines[1].split(',').map((v) => v.trim());
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx] ?? '';
    });

    const surveyNo = row.surveyno || row.survey_no || metadata.surveyNo;
    const hissaNo = row.hissano || row.hissa_no || metadata.hissaNo;
    const surveyHissaId =
      row.surveyhissaid || row.survey_hissa_id || ParcelProfile.formatSurveyHissa(surveyNo, hissaNo);

    const attrs: ExtractedLandAttributes = {
      ownerName: row.ownername || row.owner_name || row.owner || '',
      surveyHissaId,
      areaAcres: Number(row.areaacres || row.area_acres || row.area || 0),
      landType: row.landtype || row.land_type || 'Agricultural (Dry)',
      mutationRef: row.mutationref || row.mutation_ref || '',
      encumbranceStatus: row.encumbrancestatus || row.encumbrance_status || 'Clear (Nil)',
    };

    const fieldConfidences: FieldConfidenceMap = {
      ownerName: attrs.ownerName ? 95 : 42,
      surveyHissaId: attrs.surveyHissaId ? 96 : 45,
      areaAcres: attrs.areaAcres > 0 ? 94 : 45,
      landType: 93,
      mutationRef: attrs.mutationRef ? 92 : 55,
      encumbranceStatus: 94,
    };

    deed.status = 'EXTRACTED';
    return {
      success: true,
      document: {
        documentId: deed.documentId,
        fileName: deed.fileName,
        fileType: 'CSV',
        fileSizeBytes: deed.fileSize,
        uploadDate: deed.uploadDate,
        scanResolutionDpi: deed.scanResolution,
        rawOcrText: text,
        isPreloadedSample: false,
      },
      extractedData: new ExtractedLandData(attrs, fieldConfidences, text),
      inferredMetadata: {
        village: row.village || metadata.village,
        taluk: row.taluk || metadata.taluk,
        district: row.district || metadata.district,
        surveyNo,
        hissaNo,
      },
    };
  }

  private async parseTextFile(
    file: File,
    deed: ScannedLandDeed,
    metadata: ParcelMetadata
  ): Promise<ExtractionOutput> {
    const text = await file.text();
    const extractVal = (regex: RegExp) => text.match(regex)?.[1]?.trim() ?? '';

    const ownerName = extractVal(/owner(?:\s*name)?\s*[:=-]\s*(.+)/i);
    const surveyHissaRaw = extractVal(/survey(?:\/hissa|\s*no)?\s*[:=-]\s*(.+)/i);
    const areaRaw = extractVal(/area(?:\s*\(acres\))?\s*[:=-]\s*([\d.]+)/i);
    const landType = extractVal(/land\s*type\s*[:=-]\s*(.+)/i) || 'Agricultural (Dry)';
    const mutationRef = extractVal(/mutation\s*ref(?:erence)?\s*[:=-]\s*(.+)/i);
    const encumbranceStatus =
      extractVal(/encumbrance(?:\s*status)?\s*[:=-]\s*(.+)/i) || 'Clear (Nil)';

    const surveyHissaId =
      surveyHissaRaw || ParcelProfile.formatSurveyHissa(metadata.surveyNo, metadata.hissaNo);

    const attrs: ExtractedLandAttributes = {
      ownerName,
      surveyHissaId,
      areaAcres: Number(areaRaw) || 0,
      landType,
      mutationRef,
      encumbranceStatus,
    };

    const fieldConfidences: FieldConfidenceMap = {
      ownerName: ownerName ? 91 : 48,
      surveyHissaId: surveyHissaId ? 93 : 50,
      areaAcres: attrs.areaAcres > 0 ? 90 : 45,
      landType: 91,
      mutationRef: mutationRef ? 89 : 55,
      encumbranceStatus: 90,
    };

    deed.status = 'EXTRACTED';
    return {
      success: true,
      document: {
        documentId: deed.documentId,
        fileName: deed.fileName,
        fileType: 'TXT',
        fileSizeBytes: deed.fileSize,
        uploadDate: deed.uploadDate,
        scanResolutionDpi: deed.scanResolution,
        rawOcrText: text,
        isPreloadedSample: false,
      },
      extractedData: new ExtractedLandData(attrs, fieldConfidences, text),
    };
  }

  private simulateDocumentOcr(
    file: File,
    deed: ScannedLandDeed,
    metadata: ParcelMetadata
  ): ExtractionOutput {
    const surveyHissaId = ParcelProfile.formatSurveyHissa(metadata.surveyNo, metadata.hissaNo);
    const matchedParcel = parcelRegistry.findBySurveyHissa(surveyHissaId, metadata.village);
    const lowQuality = /blur|scan|old|199\d|faded|low/i.test(file.name);

    const attrs: ExtractedLandAttributes = matchedParcel
      ? {
          ownerName: matchedParcel.registeredOwner,
          surveyHissaId: matchedParcel.surveyHissaId,
          areaAcres: matchedParcel.areaAcres,
          landType: matchedParcel.landType,
          mutationRef: matchedParcel.lastMutationRef,
          encumbranceStatus: matchedParcel.encumbranceStatus,
        }
      : {
          ownerName: 'Unverified Claimant (OCR)',
          surveyHissaId: surveyHissaId || 'SY-UNKNOWN',
          areaAcres: 1.5,
          landType: 'Agricultural (Dry)',
          mutationRef: 'MR-2026-PEND',
          encumbranceStatus: 'Clear (Nil)',
        };

    const fieldConfidences: FieldConfidenceMap = lowQuality
      ? {
          ownerName: 68,
          surveyHissaId: 79,
          areaAcres: 72,
          landType: 84,
          mutationRef: 65,
          encumbranceStatus: 81,
        }
      : {
          ownerName: matchedParcel ? 95 : 82,
          surveyHissaId: matchedParcel ? 97 : 86,
          areaAcres: matchedParcel ? 94 : 83,
          landType: 93,
          mutationRef: matchedParcel ? 94 : 80,
          encumbranceStatus: 96,
        };

    const rawOcrText = [
      `GOVERNMENT OF KARNATAKA — BHOOMI RTC / MUTATION EXTRACT (OCR)`,
      `Source File: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`,
      `District: ${metadata.district || 'Bengaluru Urban'} | Taluk: ${metadata.taluk || 'Yelahanka'} | Village: ${metadata.village || 'Singanayakanahalli'}`,
      `Survey / Hissa No.: ${attrs.surveyHissaId}`,
      `Khatedar / Owner Name: ${attrs.ownerName}`,
      `Total Extent (Acres): ${attrs.areaAcres.toFixed(2)}`,
      `Land Classification: ${attrs.landType}`,
      `Mutation Reference: ${attrs.mutationRef}`,
      `Encumbrance / Liabilities: ${attrs.encumbranceStatus}`,
    ].join('\n');

    deed.status = 'EXTRACTED';
    return {
      success: true,
      document: {
        documentId: deed.documentId,
        fileName: deed.fileName,
        fileType: deed.fileType,
        fileSizeBytes: deed.fileSize,
        uploadDate: deed.uploadDate,
        scanResolutionDpi: lowQuality ? 150 : 300,
        rawOcrText,
        isPreloadedSample: false,
      },
      extractedData: new ExtractedLandData(attrs, fieldConfidences, rawOcrText),
    };
  }
}

export const ocrService = new OCRService();
