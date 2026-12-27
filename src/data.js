import source from "./generated/catalog.json";
import { prepareCatalogRows } from "./utils/catalog";
const records = prepareCatalogRows(source);
export default records;
export const eventById = (id) =>
  records.find((r) => r.id === id || String(r.id_num) === String(id));
