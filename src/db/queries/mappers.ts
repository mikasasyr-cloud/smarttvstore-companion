import { isBlankOrPlaceholder, parseDecimal } from '../decimal';
import type { PanelInfo, ProductModel, TvModel } from '../types';

export function mapProductRow(r: Record<string, unknown>): ProductModel {
  return {
    productId1: String(r.ProductId1 ?? ''),
    sortId: r.SortId ? String(r.SortId) : null,
    location: r.Location ? String(r.Location) : null,
    productId2: r.ProductId2 ? String(r.ProductId2) : null,
    type: r.Type ? String(r.Type) : null,
    quantity: Number(r.Quantity ?? 0),
    unit: r.Unit ? String(r.Unit) : null,
    picture: r.Picture ? String(r.Picture) : null,
    specifications: r.Specifications ? String(r.Specifications) : null,
    portLayout: r.PortLayout ? String(r.PortLayout) : null,
    ledLayout: r.LedLayout ? String(r.LedLayout) : null,
    cost: parseDecimal(r.Cost, 0),
    price: parseDecimal(r.Price, 0),
    note: r.Note ? String(r.Note) : null,
    backstockQty: Number(r.BackstockQty ?? 0),
    backstockNote: r.BackstockNote ? String(r.BackstockNote) : null,
    forSearch: r.ForSearch ? String(r.ForSearch) : null,
  };
}

export function resolvePrimaryTvModel(tvModelName: string | null, model: string | null): string {
  if (!isBlankOrPlaceholder(tvModelName)) return tvModelName!.trim();
  if (!isBlankOrPlaceholder(model)) return model!.trim();
  return '';
}

export function mapTvRow(r: Record<string, unknown>): TvModel {
  const tvModelName = r.TvModelName ? String(r.TvModelName) : null;
  const model = r.Model ? String(r.Model) : null;
  return {
    tvId: String(r.TvId ?? ''),
    tvBrand: r.TvBrand ? String(r.TvBrand) : null,
    displayType: r.DisplayType ? String(r.DisplayType) : null,
    tvModelName,
    size: r.Size ? String(r.Size) : null,
    model,
    primaryModel: resolvePrimaryTvModel(tvModelName, model),
    chassisModel: r.ChassisModel ? String(r.ChassisModel) : null,
    versionNo: r.VersionNo ? String(r.VersionNo) : null,
    panel: r.Panel ? String(r.Panel) : null,
    mainboard: r.Mainboard ? String(r.Mainboard) : null,
    power: r.Power ? String(r.Power) : null,
    tCon: r.TCon ? String(r.TCon) : null,
  };
}

export function mapPanelRow(r: Record<string, unknown>): PanelInfo {
  return {
    panelId1: String(r.PanelId1 ?? ''),
    brand: r.Brand ? String(r.Brand) : null,
    size: r.Size ? String(r.Size) : null,
    panelId2: r.PanelId2 ? String(r.PanelId2) : null,
    stickerId: r.StickerId ? String(r.StickerId) : null,
    resolution: r.Resolution ? String(r.Resolution) : null,
    connectorType: r.ConnectorType ? String(r.ConnectorType) : null,
    signalInterface: r.SignalInterface ? String(r.SignalInterface) : null,
    mainCof: r.MainCof ? String(r.MainCof) : null,
    numOfMc: r.NumOfMc !== null && r.NumOfMc !== undefined ? Number(r.NumOfMc) : null,
    secondCof: r.SecondCof ? String(r.SecondCof) : null,
  };
}
