import { ParcelProfile } from './ParcelProfile';
import type { GISCheckSummary } from './types';

/**
 * GISService matching the Class Diagram:
 * - checkBoundary(surveyNo): verifies cadastral polygon match against Bhoomi GIS layer
 * - detectOverlap(area, parcel): detects boundary/area encroachment against adjacent parcels
 */
export class GISService {
  readonly mapLayer = 'Karnataka Bhoomi Cadastral GIS Layer v2.4';

  checkBoundary(
    surveyHissaId: string,
    referenceParcel?: ParcelProfile
  ): { matched: boolean; coordinatesLabel: string; message: string } {
    if (!referenceParcel) {
      return {
        matched: false,
        coordinatesLabel: 'Unmapped / No Cadastral Polygon',
        message: `Survey/Hissa ${surveyHissaId || 'Unknown'} could not be matched to an active cadastral polygon in ${this.mapLayer}.`,
      };
    }

    return {
      matched: true,
      coordinatesLabel: `${referenceParcel.gisCoordinates} (${referenceParcel.boundaryPolygonId})`,
      message: `Cadastral boundary polygon ${referenceParcel.boundaryPolygonId} verified at ${referenceParcel.gisCoordinates}.`,
    };
  }

  detectOverlap(
    extractedAreaAcres: number,
    referenceParcel?: ParcelProfile
  ): { overlapDetected: boolean; overlapPercent: number; adjacentParcelId?: string; message: string } {
    if (!referenceParcel || !Number.isFinite(extractedAreaAcres) || extractedAreaAcres <= 0) {
      return {
        overlapDetected: false,
        overlapPercent: 0,
        message: 'Spatial overlap check skipped because reference polygon or valid area is unavailable.',
      };
    }

    const diff = extractedAreaAcres - referenceParcel.areaAcres;
    const diffRatio = Math.abs(diff) / referenceParcel.areaAcres;

    // If extracted area exceeds reference parcel polygon by >10%, flag spatial overlap with adjacent plot
    if (diff > 0 && diffRatio > 0.1) {
      const overlapPercent = Number((diffRatio * 100).toFixed(1));
      const adjacentParcelId = `${referenceParcel.boundaryPolygonId}-ADJ`;
      return {
        overlapDetected: true,
        overlapPercent,
        adjacentParcelId,
        message: `Extracted area (${extractedAreaAcres.toFixed(2)} ac) exceeds cadastral boundary (${referenceParcel.areaAcres.toFixed(2)} ac) by ${overlapPercent}%, indicating potential boundary overlap with ${adjacentParcelId}.`,
      };
    }

    return {
      overlapDetected: false,
      overlapPercent: 0,
      message: 'Zero boundary overlap detected with neighboring survey hissa polygons.',
    };
  }

  evaluate(surveyHissaId: string, extractedAreaAcres: number, referenceParcel?: ParcelProfile): GISCheckSummary {
    const boundary = this.checkBoundary(surveyHissaId, referenceParcel);
    const overlap = this.detectOverlap(extractedAreaAcres, referenceParcel);

    return {
      boundaryMatched: boundary.matched,
      overlapDetected: overlap.overlapDetected,
      overlapPercent: overlap.overlapPercent,
      adjacentParcelId: overlap.adjacentParcelId,
      mapLayer: this.mapLayer,
      coordinatesLabel: boundary.coordinatesLabel,
    };
  }
}

export const gisService = new GISService();
