export interface ParcelProfileData {
  parcelId: string;
  surveyNo: string;
  hissaNo: string;
  surveyHissaId: string;
  village: string;
  taluk: string;
  district: string;
  registeredOwner: string;
  previousOwner: string;
  areaAcres: number;
  landType: string;
  lastMutationRef: string;
  encumbranceStatus: string;
  gisCoordinates: string;
  boundaryPolygonId: string;
  isRestricted: boolean;
}

/**
 * Reference master parcel record stored in the Bhoomi / Land Registry database.
 * Used by ValidationEngine and GISService for cross-record verification (FR-3).
 */
export class ParcelProfile implements ParcelProfileData {
  readonly parcelId: string;
  readonly surveyNo: string;
  readonly hissaNo: string;
  readonly surveyHissaId: string;
  readonly village: string;
  readonly taluk: string;
  readonly district: string;
  readonly registeredOwner: string;
  readonly previousOwner: string;
  readonly areaAcres: number;
  readonly landType: string;
  readonly lastMutationRef: string;
  readonly encumbranceStatus: string;
  readonly gisCoordinates: string;
  readonly boundaryPolygonId: string;
  readonly isRestricted: boolean;

  constructor(data: ParcelProfileData) {
    this.parcelId = data.parcelId;
    this.surveyNo = data.surveyNo;
    this.hissaNo = data.hissaNo;
    this.surveyHissaId = data.surveyHissaId;
    this.village = data.village;
    this.taluk = data.taluk;
    this.district = data.district;
    this.registeredOwner = data.registeredOwner;
    this.previousOwner = data.previousOwner;
    this.areaAcres = data.areaAcres;
    this.landType = data.landType;
    this.lastMutationRef = data.lastMutationRef;
    this.encumbranceStatus = data.encumbranceStatus;
    this.gisCoordinates = data.gisCoordinates;
    this.boundaryPolygonId = data.boundaryPolygonId;
    this.isRestricted = data.isRestricted;
  }

  static formatSurveyHissa(surveyNo: string, hissaNo: string): string {
    const cleanSurvey = surveyNo.trim().replace(/^SY[-_\s]*/i, '');
    const cleanHissa = hissaNo.trim();
    if (!cleanSurvey) return '';
    return cleanHissa ? `SY-${cleanSurvey}/${cleanHissa}` : `SY-${cleanSurvey}`;
  }
}

export const REFERENCE_PARCEL_DATA: ParcelProfileData[] = [
  {
    parcelId: 'PRC-BLR-142-2A',
    surveyNo: '142',
    hissaNo: '2A',
    surveyHissaId: 'SY-142/2A',
    village: 'Singanayakanahalli',
    taluk: 'Yelahanka',
    district: 'Bengaluru Urban',
    registeredOwner: 'Ramesh Gowda K',
    previousOwner: 'Kempegowda K',
    areaAcres: 2.5,
    landType: 'Agricultural (Wet / Irrigated)',
    lastMutationRef: 'MR-2026-1042',
    encumbranceStatus: 'Clear (Nil)',
    gisCoordinates: '13.1372° N, 77.5684° E',
    boundaryPolygonId: 'POLY-YEL-142-2A',
    isRestricted: false,
  },
  {
    parcelId: 'PRC-BLR-208-4B',
    surveyNo: '208',
    hissaNo: '4B',
    surveyHissaId: 'SY-208/4B',
    village: 'Byatarayanapura',
    taluk: 'Yelahanka',
    district: 'Bengaluru Urban',
    registeredOwner: 'Anitha Deshpande',
    previousOwner: 'Subba Rao V',
    areaAcres: 1.75,
    landType: 'Converted Non-Agricultural',
    lastMutationRef: 'MR-2025-8831',
    encumbranceStatus: 'Clear (Nil)',
    gisCoordinates: '13.0621° N, 77.5941° E',
    boundaryPolygonId: 'POLY-YEL-208-4B',
    isRestricted: false,
  },
  {
    parcelId: 'PRC-BLR-087-1',
    surveyNo: '87',
    hissaNo: '1',
    surveyHissaId: 'SY-87/1',
    village: 'Kengeri',
    taluk: 'Bengaluru South',
    district: 'Bengaluru Urban',
    registeredOwner: 'Lakshmi Narasimha Rao',
    previousOwner: 'Venkatesh Murthy',
    areaAcres: 3.1,
    landType: 'Agricultural (Dry)',
    lastMutationRef: 'MR-2024-4419',
    encumbranceStatus: 'Clear (Nil)',
    gisCoordinates: '12.9082° N, 77.4829° E',
    boundaryPolygonId: 'POLY-KNG-087-1',
    isRestricted: false,
  },
  {
    parcelId: 'PRC-DEV-315-3',
    surveyNo: '315',
    hissaNo: '3',
    surveyHissaId: 'SY-315/3',
    village: 'Kundana',
    taluk: 'Devanahalli',
    district: 'Bengaluru Rural',
    registeredOwner: 'Manjunath Reddy S',
    previousOwner: 'Nagaraj Reddy',
    areaAcres: 3.2,
    landType: 'Agricultural (Dry)',
    lastMutationRef: 'MR-2025-7120',
    encumbranceStatus: 'Clear (Nil)',
    gisCoordinates: '13.2419° N, 77.6382° E',
    boundaryPolygonId: 'POLY-DEV-315-3',
    isRestricted: false,
  },
  {
    parcelId: 'PRC-RAM-054-2',
    surveyNo: '54',
    hissaNo: '2',
    surveyHissaId: 'SY-54/2',
    village: 'Bidadi',
    taluk: 'Ramanagara',
    district: 'Ramanagara',
    registeredOwner: 'Sharadamma H',
    previousOwner: 'Honnegowda B',
    areaAcres: 1.85,
    landType: 'Agricultural (Wet / Irrigated)',
    lastMutationRef: 'MR-2023-1904',
    encumbranceStatus: 'Clear (Nil)',
    gisCoordinates: '12.7985° N, 77.3860° E',
    boundaryPolygonId: 'POLY-RAM-054-2',
    isRestricted: false,
  },
  {
    parcelId: 'PRC-BLR-410-1A',
    surveyNo: '410',
    hissaNo: '1A',
    surveyHissaId: 'SY-410/1A',
    village: 'Hesaraghatta',
    taluk: 'Yelahanka',
    district: 'Bengaluru Urban',
    registeredOwner: 'Prakash Kulkarni',
    previousOwner: 'Srinivas Kulkarni',
    areaAcres: 4.0,
    landType: 'Agricultural (Plantation)',
    lastMutationRef: 'MR-2026-0318',
    encumbranceStatus: 'Clear (Nil)',
    gisCoordinates: '13.1394° N, 77.4790° E',
    boundaryPolygonId: 'POLY-HES-410-1A',
    isRestricted: false,
  },
];

export class ParcelRegistry {
  private readonly parcels: ParcelProfile[];

  constructor(initialData: ParcelProfileData[] = REFERENCE_PARCEL_DATA) {
    this.parcels = initialData.map((d) => new ParcelProfile(d));
  }

  listAll(): ParcelProfile[] {
    return [...this.parcels];
  }

  findBySurveyHissa(surveyHissaId: string, village?: string): ParcelProfile | undefined {
    const target = surveyHissaId.trim().toUpperCase();
    const byId = this.parcels.filter((p) => p.surveyHissaId.toUpperCase() === target);
    if (byId.length === 0) return undefined;
    if (village) {
      const exact = byId.find((p) => p.village.toLowerCase() === village.trim().toLowerCase());
      if (exact) return exact;
    }
    return byId[0];
  }

  findBySurveyNumber(surveyNo: string): ParcelProfile[] {
    const clean = surveyNo.trim().replace(/^SY[-_\s]*/i, '').split('/')[0];
    return this.parcels.filter((p) => p.surveyNo.toLowerCase() === clean.toLowerCase());
  }
}

export const parcelRegistry = new ParcelRegistry();
